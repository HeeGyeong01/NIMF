# sync_box.py
import asyncio, time, heapq
from typing import Optional
from aiortc import MediaStreamTrack
from av.audio.frame import AudioFrame
from av.video.frame import VideoFrame


def _to_ms(pts: Optional[int], time_base) -> Optional[float]:
    """
    PTS(프레임 표시 시각, Presentation Timestamp)를 ms 단위로 변환.
    pts: 프레임의 시간 위치 (정수)
    time_base: 초 단위로 환산하는 배율 (Fraction)
    """
    if pts is None or time_base is None:
        return None
    return float(pts * time_base * 1000.0)


class SyncBox:
    """
    오디오/비디오 프레임의 '재생 시각'을 맞춰주는 동기화 버퍼.

    동작 개념:
    1. push_audio / push_video 로 프레임이 들어옴
    2. 내부에서 각 프레임의 상대 시각을 계산해 두 개의 큐(오디오, 비디오)에 저장
    3. pop_next(kind)로 프레임을 꺼낼 때,
       - 다른 종류(오디오/비디오)와 시각 차이가 window_ms 이내면 동시에 방출
       - 한쪽이 너무 늦으면(max_wait_ms) 기다리지 않고 방출
       - 시작 직후 warmup_ms 만큼은 두 큐가 조금 쌓이길 기다림
    """

    # window_ms: 오디오/비디오를 “같다”고 간주하는 시간 오차(기본 25ms).
    # max_wait_ms: 한쪽이 너무 늦으면 더 못 기다리고 내보내는 상한(기본 180ms).
    # warmup_ms: 시작 직후 살짝 모아서 안정적으로 출발(기본 100ms).
    def __init__(self, window_ms=25, max_wait_ms=180, warmup_ms=100):
        """
        window_ms: 오디오/비디오 시각 차이가 이 값(ms) 이하이면 '동시에' 방출
        max_wait_ms: 반대편이 이 시간(ms) 이상 늦으면 기다리지 않고 방출
        warmup_ms: 시작 직후 잠시 기다려서 두 큐가 안정적으로 쌓이게 함
        """
        self.window_ms = window_ms
        self.max_wait_ms = max_wait_ms
        self.warmup_ms = warmup_ms

        self._t0: Optional[float] = None       # 첫 프레임 기준 시각 (상대 ms 계산용)
        self._audio_q, self._video_q = [], []  # 각 프레임 큐 (heapq로 시간순 정렬)
        self._seq = 0                          # 동일 시각 프레임 구분용 시퀀스 번호

        self._cond = asyncio.Condition()       # push/pop 간 동기화 조건 변수
        self._started_at = time.monotonic() * 1000.0  # 시작 시각(ms)

    def _push(self, q, t_ms, frame):
        """
        주어진 큐에 프레임을 (시각, 시퀀스, 프레임) 형태로 삽입.
        heapq를 사용하므로 가장 오래된 시각 순으로 정렬됨.
        """
        self._seq += 1
        heapq.heappush(q, (t_ms, self._seq, frame))

    async def push_audio(self, frame: AudioFrame):
        """
        오디오 프레임을 오디오 큐에 넣음.
        - PTS가 없으면 float('inf')로 설정하여 '동기화 불가 → 즉시 방출' 처리.
        - 첫 프레임의 시각을 기준점(_t0)으로 삼아 상대 시각 계산.
        """
        t = _to_ms(frame.pts, frame.time_base)
        async with self._cond:
            if t is None:
                self._push(self._audio_q, float('inf'), frame)
            else:
                if self._t0 is None:
                    self._t0 = t
                self._push(self._audio_q, t - self._t0, frame)
            self._cond.notify_all()

    async def push_video(self, frame: VideoFrame):
        """
        비디오 프레임을 비디오 큐에 넣음.
        로직은 push_audio와 동일.
        """
        t = _to_ms(frame.pts, frame.time_base)
        async with self._cond:
            if t is None:
                self._push(self._video_q, float('inf'), frame)
            else:
                if self._t0 is None:
                    self._t0 = t
                self._push(self._video_q, t - self._t0, frame)
            self._cond.notify_all()

    async def pop_next(self, kind: str):
        """
        동기화된 다음 프레임을 반환.
        kind: 'audio' 또는 'video'

        동작:
        1. 두 큐에서 가장 오래된 프레임의 시각을 비교
        2. 시각 차이가 window_ms 이하면 현재 프레임 방출
        3. 한쪽이 너무 늦으면(max_wait_ms) 그냥 방출
        4. 시작 직후 warmup_ms 동안은 두 큐가 일정량 쌓일 때까지 대기
        """
        q_self = self._audio_q if kind == "audio" else self._video_q
        q_other = self._video_q if kind == "audio" else self._audio_q

        async with self._cond:
            while True:
                now = time.monotonic() * 1000.0

                # 워밍업: 시작 직후 양쪽이 조금 쌓일 때까지 기다림
                if (now - self._started_at) < self.warmup_ms and (not q_self or not q_other):
                    await self._cond.wait()
                    continue

                # 현재 큐가 비었으면 새 프레임이 들어올 때까지 대기
                if not q_self:
                    await self._cond.wait()
                    continue

                t_self, _, frame_self = q_self[0]  # 가장 오래된 프레임 확인

                # 반대편 큐가 비었을 때 처리
                if not q_other:
                    # 잠시 대기 후, 너무 오래 기다리면 방출
                    try:
                        await asyncio.wait_for(self._cond.wait(), timeout=0.02)  # 20ms 대기
                    except asyncio.TimeoutError:
                        pass
                    if t_self != float('inf') and t_self > self.max_wait_ms:
                        return heapq.heappop(q_self)[2]
                    continue

                t_other, _, _ = q_other[0]

                # PTS 없는 프레임은 즉시 방출
                if t_self == float('inf') or t_other == float('inf'):
                    return heapq.heappop(q_self)[2]

                # 시각 차이가 window_ms 이하면 방출
                if abs(t_self - t_other) <= self.window_ms:
                    return heapq.heappop(q_self)[2]

                # 두 프레임 모두 오래 지연됐으면 방출
                if min(t_self, t_other) > self.max_wait_ms:
                    return heapq.heappop(q_self)[2]

                # 그 외에는 계속 대기
                await self._cond.wait()


class SyncedAudioTrack(MediaStreamTrack):
    """
    SyncBox를 통해 동기화된 오디오 트랙.
    원본 트랙(src)에서 프레임을 읽어 SyncBox에 넣고,
    recv() 호출 시 SyncBox에서 꺼내 반환.
    """
    kind = "audio"

    def __init__(self, src: MediaStreamTrack, box: SyncBox):
        super().__init__()
        self._src = src
        self._box = box
        # 원본 트랙에서 계속 프레임을 읽어 push_audio에 전달하는 루프
        self._reader = asyncio.create_task(self._loop())

    async def _loop(self):
        try:
            while True:
                f: AudioFrame = await self._src.recv()
                await self._box.push_audio(f)
        except Exception:
            # 원본 종료 시 루프 종료
            pass

    async def recv(self) -> AudioFrame:
        """
        WebRTC에서 호출됨. SyncBox에서 동기화된 다음 오디오 프레임을 반환.
        """
        return await self._box.pop_next("audio")


class SyncedVideoTrack(MediaStreamTrack):
    """
    SyncBox를 통해 동기화된 비디오 트랙.
    """
    kind = "video"

    def __init__(self, src: MediaStreamTrack, box: SyncBox):
        super().__init__()
        self._src = src
        self._box = box
        self._reader = asyncio.create_task(self._loop())

    async def _loop(self):
        try:
            while True:
                f: VideoFrame = await self._src.recv()
                await self._box.push_video(f)
        except Exception:
            pass

    async def recv(self) -> VideoFrame:
        """
        WebRTC에서 호출됨. SyncBox에서 동기화된 다음 비디오 프레임을 반환.
        """
        return await self._box.pop_next("video")
