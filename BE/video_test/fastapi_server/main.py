from numpy.random import rand
from fastapi import FastAPI, WebSocket
from fastapi.responses import HTMLResponse
from aiortc import RTCPeerConnection, RTCSessionDescription, VideoStreamTrack
from aiortc.contrib.media import MediaBlackhole, MediaRelay
import cv2
import numpy as np
import asyncio
from concurrent.futures import ThreadPoolExecutor
import time
from collections import deque
import threading
from queue import Queue, PriorityQueue
import heapq
import random
from av import VideoFrame

app = FastAPI()
relay = MediaRelay()
executor = ThreadPoolExecutor(max_workers=4)  # 스레드 풀 확장

# 영상 처리 함수(확장성 고려, 모듈화)
def process_frame_gray(frame):
    start_time = time.perf_counter()  # 더 정밀한 시간 측정
    img = frame.to_ndarray(format="bgr24")
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray_bgr = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)
    
    # pts와 time_base 복사하여 WebRTC 타이밍 보존
    new_frame = VideoFrame.from_ndarray(gray_bgr, format="bgr24")
    new_frame.pts = frame.pts
    new_frame.time_base = frame.time_base

    time.sleep(0.5)
    
    end_time = time.perf_counter()
    processing_time = (end_time - start_time) * 1000  # 밀리초 단위로 변환
    print(f"영상 처리 시간: {processing_time:.6f}ms")
    return new_frame


# 다양한 처리 함수 등록 가능
PROCESSORS = [process_frame_gray]

class ThreadedFrameProcessor:
    """별도 스레드에서 영상 처리만 담당하는 클래스"""
    
    def __init__(self, processors):
        self.processors = processors
        self.input_queue = Queue(maxsize=32)  # 입력 프레임 큐
        self.output_queue = Queue(maxsize=64)  # 출력 프레임 큐
        self.processing_thread = None
        self.running = False
        self.frame_counter = 0
        self.thread_started = False
        self.last_processed_frame = None  # 마지막 처리된 프레임 캐시
        
    def start(self):
        """처리 스레드 시작"""
        if not self.running and not self.thread_started:
            self.running = True
            self.thread_started = True
            self.processing_thread = threading.Thread(target=self._processing_loop, daemon=True)
            self.processing_thread.start()
            print("영상 처리 스레드 시작됨")
    
    def stop(self):
        """처리 스레드 중지"""
        if self.running:
            self.running = False
            if self.processing_thread and self.processing_thread.is_alive():
                self.processing_thread.join(timeout=2.0)
                print("영상 처리 스레드 중지됨")
    
    def is_running(self):
        """스레드가 실행 중인지 확인"""
        return self.running and self.processing_thread and self.processing_thread.is_alive()
    
    def add_frame(self, frame):
        """새로운 프레임을 처리 큐에 추가 (비동기)"""
        # 스레드가 실행 중이 아니면 시작
        if not self.is_running():
            self.start()
        
        self.frame_counter += 1
        frame_id = self.frame_counter
        
        # 큐가 가득 찬 경우 가장 오래된 프레임 제거 (드롭 정책)
        if self.input_queue.full():
            try:
                old_frame = self.input_queue.get_nowait()
                print(f"프레임 {frame_id}: 입력 큐가 가득 차서 이전 프레임 제거")
            except:
                pass
        
        # 새 프레임을 입력 큐에 추가
        self.input_queue.put((frame_id, frame))
        print(f"프레임 {frame_id}: 입력 큐에 추가됨")
        return frame_id
    
    def get_latest_frame(self):
        """가장 최신의 처리된 프레임 반환 (논블로킹)]"""
        
        if self.output_queue.empty():
            return self.last_processed_frame  # 캐시된 프레임 반환
        
        # 출력 큐에서 가장 최신 프레임 가져오기
        latest_frame = None
        latest_frame_id = None
        
        # 큐의 모든 프레임을 확인하여 가장 최신 것 선택
        temp_frames = []
        while not self.output_queue.empty():
            try:
                frame_id, frame = self.output_queue.get_nowait()
                temp_frames.append((frame_id, frame))
            except:
                break
        
        if temp_frames:
            # 가장 높은 ID(최신) 프레임 선택
            temp_frames.sort(key=lambda x: x[0])
            latest_frame_id, latest_frame = temp_frames[-1]
            
            # 나머지 프레임들은 다시 출력 큐에 넣기 (최대 10개만 - 드롭 정책 강화)
            for frame_id, frame in temp_frames[-10:]:
                if not self.output_queue.full():
                    self.output_queue.put((frame_id, frame))
            
            # 캐시 업데이트
            self.last_processed_frame = latest_frame
        
        if latest_frame:
            print(f"프레임 {latest_frame_id}: 출력 큐에서 최신 프레임 추출")
        
        return latest_frame
    
    def _processing_loop(self):
        """영상 처리 메인 루프 (별도 스레드에서 실행)"""
        print("영상 처리 루프 시작")
        
        while self.running:
            try:
                # 입력 큐에서 프레임 가져오기 (논블로킹)
                if not self.input_queue.empty():
                    frame_id, frame = self.input_queue.get(timeout=0.01)  # 10ms 타임아웃
                    
                    # 영상 처리 실행
                    start_time = time.time()
                    processed_frame = self._process_frame(frame)
                    processing_time = (time.time() - start_time) * 1000
                    
                    print(f"프레임 {frame_id}: 처리 완료 ({processing_time:.3f}ms)")
                    
                    # 처리된 프레임을 출력 큐에 추가
                    if self.output_queue.full():
                        try:
                            old_frame = self.output_queue.get_nowait()
                            print(f"프레임 {frame_id}: 출력 큐가 가득 차서 이전 처리된 프레임 제거")
                        except:
                            pass
                    
                    self.output_queue.put((frame_id, processed_frame))
                    print(f"프레임 {frame_id}: 출력 큐에 저장됨")
                
                else:
                    # 입력 큐가 비어있으면 잠시 대기
                    time.sleep(0.001)  # 1ms 대기
                    
            except Exception as e:
                print(f"영상 처리 오류: {e}")
                time.sleep(0.01)  # 오류 시 10ms 대기
        
        print("영상 처리 루프 종료")
    
    def _process_frame(self, frame):
        """개별 프레임 처리"""
        for processor in self.processors:
            frame = processor(frame)
        return frame

class VideoTransformTrack(VideoStreamTrack):
    def __init__(self, track):
        super().__init__()  # VideoStreamTrack 초기화
        self.track = track
        self.total_frames = 0
        self.processed_frames = 0
        self.sent_frames = 0
        # FPS 측정을 위한 변수들
        self.fps_start_time = time.time()
        self.fps_frame_count = 0
        self.current_fps = 0
        self.last_frame_time = 0
        
        # 별도 스레드 영상 처리기 초기화
        # 스레드는 첫 프레임이 추가될 때 시작됨
        self.frame_processor = ThreadedFrameProcessor(PROCESSORS)
        
        # 테스트용 창 초기화
        cv2.namedWindow('Processed Frame Test', cv2.WINDOW_NORMAL)
        cv2.resizeWindow('Processed Frame Test', 640, 480)

    async def recv(self):
        frame_start_time = time.time()
        
        # 원본 프레임 수신 (WebRTC 스레드)
        original_frame = await self.track.recv()
        current_time = time.time()
        self.total_frames += 1
        self.fps_frame_count += 1
        
        # FPS 계산 (1초마다 업데이트)
        if current_time - self.fps_start_time >= 1.0:
            self.current_fps = self.fps_frame_count / (current_time - self.fps_start_time)
            print(f"WebRTC 수신 FPS: {self.current_fps:.1f} (총 {self.fps_frame_count}개 수신, 처리: {self.processed_frames}, 전송: {self.sent_frames})")
            self.fps_frame_count = 0
            self.fps_start_time = current_time
        
        # 프레임 간격 계산
        frame_interval = (current_time - self.last_frame_time) * 1000 if self.last_frame_time > 0 else 0
        print(f"WebRTC 프레임 #{self.total_frames} 수신: {current_time:.3f} (간격: {frame_interval:.1f}ms)")
        
        # 별도 스레드의 영상 처리기에 프레임 추가 (비동기)
        frame_id = self.frame_processor.add_frame(original_frame)
        self.processed_frames += 1
        
        # 처리된 프레임을 즉시 가져오기 (논블로킹)
        processed_frame = self.frame_processor.get_latest_frame()
        
        if processed_frame:
            self.sent_frames += 1
            self.last_frame_time = current_time
            
            frame_end_time = time.time()
            total_time = (frame_end_time - frame_start_time) * 1000
            print(f"WebRTC 처리된 프레임 전송 완료: {total_time:.3f}ms")
            
            return processed_frame
        else:
            # 처리된 프레임이 없으면 원본 프레임 반환 (pts/time_base 보존)
            print(f"WebRTC 프레임 #{self.total_frames}: 처리된 프레임이 없어 원본 프레임 반환")
            
            # 원본 프레임의 pts와 time_base를 보존하여 반환
            fallback_frame = VideoFrame.from_ndarray(original_frame.to_ndarray(format="bgr24"), format="bgr24")
            fallback_frame.pts = original_frame.pts
            fallback_frame.time_base = original_frame.time_base
            
            return fallback_frame
    
    def __del__(self):
        """소멸자에서 처리 스레드 정리"""
        try:
            if hasattr(self, 'frame_processor') and self.frame_processor:
                self.frame_processor.stop()
            # 테스트 창 정리
            cv2.destroyAllWindows()
        except:
            pass

@app.get("/")
async def index():
    return HTMLResponse("<h1>FastAPI WebRTC 서버</h1>")

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    pcs = set()  # PeerConnection 객체들을 관리하는 set
    
    try:
        while True:
            # 클라이언트로부터 WebSocket 메시지 수신
            data = await websocket.receive_json()
            print(f"Received: {data}")
            
            if data["type"] == "register":
                # 1단계: 클라이언트 등록
                # 클라이언트가 처음 연결할 때 ID와 역할을 등록
                await websocket.send_json({"type": "registered", "id": data["id"], "role": data["role"]})
                
            elif data["type"] == "signal":
                # 2단계: WebRTC 시그널링 메시지 처리
                payload = data["payload"]
                
                if "sdp" in payload:
                    # 3단계: SDP (Session Description Protocol) 처리
                    # SDP는 WebRTC 연결에 필요한 미디어 정보를 담고 있음
                    
                    # 새로운 PeerConnection 생성
                    pc = RTCPeerConnection()
                    pcs.add(pc)  # 연결 관리를 위해 set에 추가
                    
                    # 4단계: 트랙 이벤트 핸들러 등록
                    @pc.on("track")
                    def on_track(track):
                        # 클라이언트로부터 비디오 트랙이 수신되면
                        if track.kind == "video":
                            # VideoTransformTrack으로 감싸서 영상 처리 후 클라이언트로 전송
                            pc.addTrack(VideoTransformTrack(relay.subscribe(track)))
                    
                    # 5단계: 원격 SDP 설정
                    # 클라이언트가 보낸 SDP를 PeerConnection에 설정
                    desc = RTCSessionDescription(sdp=payload["sdp"]["sdp"], type=payload["sdp"]["type"])
                    await pc.setRemoteDescription(desc)
                    
                    # 6단계: 응답 SDP 생성 및 전송
                    # 클라이언트의 offer에 대한 answer 생성
                    answer = await pc.createAnswer()
                    await pc.setLocalDescription(answer)
                    
                    # 생성된 answer를 클라이언트로 전송
                    await websocket.send_json({
                        "type": "signal",
                        "from": data["target"],
                        "payload": {"sdp": {"type": pc.localDescription.type, "sdp": pc.localDescription.sdp}}
                    })
                    
                elif "candidate" in payload:
                    # 7단계: ICE 후보 처리 (선택적)
                    # ICE 후보는 네트워크 연결 정보를 담고 있음
                    # 현재 구현에서는 생략 (기본 STUN 서버만 사용)
                    pass
                    
    except Exception as e:
        print("WebSocket error:", e)
    finally:
        # 8단계: 연결 정리
        # WebSocket 연결이 종료되면 모든 PeerConnection 정리
        for pc in pcs:
            await pc.close() 