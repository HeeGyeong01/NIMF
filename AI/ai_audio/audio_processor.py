
"""
오디오 프레임 처리 모듈
@module audio_processor
@author joon hyeok
@date 2025-01-08
@description 오디오 프레임을 처리하는 AudioProcessor 클래스입니다.
"""

import asyncio
import numpy as np
import sys
import os
from time import time
from aiortc import MediaStreamTrack
from av import AudioFrame
from scipy import signal
import soundfile as sf
from datetime import datetime

# AI 루트 디렉토리를 Python 경로에 추가 (한 단계 위로)
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ai_audio.stt_engine import StreamingSpeechRecognizer

class AudioProcessor(MediaStreamTrack):
    """
    오디오 프레임 처리 클래스
    
    클라이언트로부터 받은 오디오 프레임을 처리하고 다시 전송하는 역할을 담당합니다.
    """
    kind = "audio"
    data_channel = None

    def __init__(self, track):
        """
        AudioProcessor 초기화
        
        @param {MediaStreamTrack} track - 원본 오디오 트랙
        """
        super().__init__()
        self.track = track
        
        # 오디오 버퍼링 관련
        self.audio_buffer = []
        self.buffer_start_time = None
        self.buffer_sample_rate = None
        self.buffer_channels = 1
        self.buffer_sample_width = 2
        self.buffer_duration = 5.0
        self.target_sample_rate = 16000  # STT 엔진 요구사항
        
        # 프레임 분석 관련
        self.last_pts = None
        self.expected_pts_increment = None
        self.is_first_frame = True
        self.frame_count = 0
        self.total_frames_received = 0
        self.last_frame_time = None
        self.frame_intervals = []
        self.expected_frame_interval = None
        self.pts_gaps = []
        
        # 처리 통계
        self.processing_stats = {
            'total_frames': 0,
            'processed_frames': 0,
            'processing_time': 0.0,
            'audio_level': 0.0
        }
        
        # 음성 인식기 초기화
        self.speech_recognizer = None
        self.recognition_results = []
        self._initialize_speech_recognition()
    
    def _initialize_speech_recognition(self):
        """
        음성 인식기를 초기화합니다.
        """
        def on_recognition_result(text: str):
            """음성 인식 결과 콜백"""
            if text.strip():
                self.recognition_results.append(text)
                print(f"🎯 음성 인식 결과: {text}")
        
        try:
            self.speech_recognizer = StreamingSpeechRecognizer(
                model_size="small",  # CPU에서 최적
                language="ko",
                buffer_duration=3.0,  # 3초 버퍼링
                on_result=on_recognition_result
            )
            print("✅ Whisper 음성 인식기가 초기화되었습니다.")
        except Exception as e:
            print(f"❌ 음성 인식기 초기화 실패: {e}")
            self.speech_recognizer = None
    
    def _resample_audio(self, audio_data: np.ndarray, original_rate: int, target_rate: int) -> np.ndarray:
        """
        오디오 데이터를 리샘플링합니다.
        
        @param audio_data: 원본 오디오 데이터
        @param original_rate: 원본 샘플링 레이트
        @param target_rate: 목표 샘플링 레이트
        @returns: 리샘플링된 오디오 데이터
        """
        if original_rate == target_rate:
            return audio_data
        
        target_length = int(len(audio_data) * target_rate / original_rate)
        resampled_audio = signal.resample(audio_data, target_length)
        
        return resampled_audio.astype(audio_data.dtype)

    async def recv(self):
        """
        오디오 프레임을 수신하고 처리합니다.
        
        @returns {AudioFrame} 처리된 오디오 프레임
        """
        print(f"🎧 AudioProcessor recv() 호출됨 - 프레임 대기 중...")
        frame = await self.track.recv()
        print(f"🎧 AudioProcessor recv() - 프레임 수신됨: {frame}")

        try:
            import numpy as np
            import soundfile as sf
            import time as pytime
            from scipy import signal
            
            # ========== process_frame() 기능 추가 시작 ==========
            
            # 1. 프레임 카운팅 및 시간 측정
            self.frame_count += 1
            self.total_frames_received += 1
            current_time = pytime.time()
            
            # 2. 프레임 간격 모니터링
            if self.last_frame_time is not None:
                interval = current_time - self.last_frame_time
                self.frame_intervals.append(interval)
                
                if len(self.frame_intervals) == 10:
                    self.expected_frame_interval = sum(self.frame_intervals) / len(self.frame_intervals)
                    print(f"📊 예상 프레임 간격: {self.expected_frame_interval*1000:.1f}ms")
                
                if self.total_frames_received % 100 == 0:
                    recent_intervals = self.frame_intervals[-20:]
                    avg_interval = sum(recent_intervals) / len(recent_intervals)
                    max_interval = max(recent_intervals)
                    min_interval = min(recent_intervals)
                    print(f"🕐 프레임 간격 분석 (최근 20개): 평균={avg_interval*1000:.1f}ms, 최대={max_interval*1000:.1f}ms, 최소={min_interval*1000:.1f}ms")
                    
                    if self.expected_frame_interval:
                        long_gaps = [i for i in recent_intervals if i > self.expected_frame_interval * 2]
                        if long_gaps:
                            print(f"⚠️ 긴 간격 감지: {len(long_gaps)}개, 최대 {max(long_gaps)*1000:.1f}ms")
            
            self.last_frame_time = current_time
            
            audio_data = np.frombuffer(frame.planes[0], dtype=np.int16)
            
            # 3. PTS 분석
            if hasattr(frame, 'pts') and frame.pts is not None:
                current_pts = frame.pts
                
                if self.last_pts is not None:
                    pts_diff = current_pts - self.last_pts
                    self.pts_gaps.append(pts_diff)
                    
                    if len(self.pts_gaps) == 10:
                        self.expected_pts_increment = sum(self.pts_gaps) / len(self.pts_gaps)
                        print(f"📊 예상 PTS 증가량: {self.expected_pts_increment}")
                    
                    if self.frame_count % 5000 == 0:
                        recent_gaps = self.pts_gaps[-10:] if len(self.pts_gaps) >= 10 else self.pts_gaps
                        avg_gap = sum(recent_gaps) / len(recent_gaps) if recent_gaps else 0
                        print(f"📈 PTS: {current_pts}, 평균 갭: {avg_gap:.0f}, 프레임 크기: {len(audio_data)}")
                        
                        if self.expected_pts_increment and pts_diff > self.expected_pts_increment * 1.5:
                            missing_duration = (pts_diff - self.expected_pts_increment) / self.expected_pts_increment
                            print(f"⚠️ PTS 갭 감지! 예상: {self.expected_pts_increment:.0f}, 실제: {pts_diff:.0f} (약 {missing_duration:.1f}프레임 누락)")
                
                self.last_pts = current_pts
            
            # ========== process_frame() 기능 추가 끝 ==========

            # 프레임 정보 로깅 (첫 프레임에서만)
            if self.is_first_frame:
                print(f"🔊 오디오 데이터 통계: min={audio_data.min()}, max={audio_data.max()}, mean={audio_data.mean():.1f}, rms={np.sqrt(np.mean(audio_data.astype(np.float32)**2)):.1f}")
                # min=-1859, max=1958, mean=33.3, rms=830.3
                print(f"🔍 프레임 포맷: {frame.format}") # <av.AudioFormat s16>
                print(f"🔍 프레임 샘플 레이트: {frame.sample_rate}Hz") # 48000Hz
                print(f"🔍 프레임 채널 수: {frame.layout}") #  <av.AudioLayout 'stereo'>
                print(f"🔍 프레임 데이터 크기: {len(audio_data)}") # 1920
                print(f"🔍 프레임 데이터 타입: {audio_data.dtype}") # int16
                print(f"🔍 프레임 데이터 형태: {audio_data.shape}") # (1920,)
                print(f"🔍 프레임 데이터 포맷: {frame.format}") #  <av.AudioFormat s16>
                self.is_first_frame = False
 
            # 🔥 스테레오 → 모노 변환 
            if hasattr(frame, 'layout') and 'stereo' in str(frame.layout).lower():
                if self.buffer_start_time is None:  # 첫 프레임에서만 로그
                    print("🔍 스테레오 프레임 감지됨 – 모노로 변환")
                # 스테레오를 모노로 변환
                audio_data = audio_data.reshape(-1, 2).mean(axis=1).astype(np.int16)
            
            # 4. 오디오 레벨 분석
            if len(audio_data.shape) > 1:
                audio_data_1d = audio_data.flatten()
            else:
                audio_data_1d = audio_data
                
            rms = np.sqrt(np.mean(audio_data_1d.astype(np.float32) ** 2))
            is_silence = rms < 100
            
            if self.frame_count % 10000 == 0:
                print(f"🔊 오디오 레벨: RMS={rms:.1f}, 무음={'예' if is_silence else '아니오'}")

            now = pytime.time()
            if self.buffer_start_time is None:
                self.buffer_start_time = now
                self.buffer_sample_rate = frame.sample_rate
                self.buffer_channels = 1  # 모노로 고정
                print(f"🔍 첫 프레임 정보: 샘플레이트={frame.sample_rate}Hz, 데이터 길이={len(audio_data)}")
                
            self.audio_buffer.extend(audio_data)
            
            # 버퍼링 진행 상황 로그 (매 100 프레임마다로 변경)
            if self.frame_count % 100 == 0:
                elapsed = now - self.buffer_start_time
                buffer_samples = len(self.audio_buffer)
                expected_samples = int(self.buffer_sample_rate * elapsed)
                print(f"📊 버퍼링 진행 [{self.frame_count}프레임]: {elapsed:.1f}초 경과, 버퍼 샘플={buffer_samples}, 예상 샘플={expected_samples}")

            # 5초 경과 시 저장
            if now - self.buffer_start_time >= self.buffer_duration:
                print(f"🎉 5초 버퍼 완성! 경과시간: {now - self.buffer_start_time:.2f}초, 버퍼 크기: {len(self.audio_buffer)} 샘플")
                try:
                    audio_np = np.array(self.audio_buffer[:int(self.buffer_sample_rate * self.buffer_duration)], dtype=np.int16)
                    print(f"🔢 numpy 배열 생성됨: {len(audio_np)} 샘플, dtype={audio_np.dtype}")

                    # 🔥 정규화 개선 (클리핑 방지만)
                    max_val = np.abs(audio_np).max()
                    if max_val > 32767:  # 클리핑이 발생할 경우만
                        audio_np = (audio_np / max_val * 32767 * 0.95).astype(np.int16)
                        print(f"⚠️ 클리핑 방지 정규화: {max_val} → 32767")

                    # 🔥 WAV 저장 (channels 매개변수 제거)
                    # sf.write(
                    #     f"audio_chunk_{timestamp}.wav",
                    #     audio_np,
                    #     self.buffer_sample_rate,
                    #     subtype='PCM_16',
                    #     format='WAV'
                    # )
                    # print(f"💾 5초 오디오 저장: audio_chunk_{timestamp}.wav (샘플: {len(audio_np)}, MONO)")

                    # 🔥 16kHz로 리샘플링 및 STT 처리
                    print(f"🔄 리샘플링 시작: {self.buffer_sample_rate}Hz → 16kHz")
                    resampled_audio = self._resample_audio(audio_np, self.buffer_sample_rate, 16000)
                    print(f"✅ 리샘플링 완료: {len(resampled_audio)} 샘플")
                    
                    # 16kHz 버전 저장 (디버깅용 - 주석 해제 가능)
                    # sf.write(
                    #     f"audio_chunk_{timestamp}_16k.wav",
                    #     resampled_audio,
                    #     16000,
                    #     subtype='PCM_16',
                    #     format='WAV'
                    # )
                    # print(f"💾 16kHz 오디오 저장: audio_chunk_{timestamp}_16k.wav (샘플: {len(resampled_audio)})")
                    
                    # float32로 정규화 (Whisper 요구사항: -1.0 ~ 1.0 범위)
                    audio_float = resampled_audio.astype(np.float32) / 32767.0
                    print(f"🔢 float32 변환 완료: {len(audio_float)} 샘플, 범위: [{audio_float.min():.3f}, {audio_float.max():.3f}]")
                    
                    # STT 엔진으로 전송 (5초 간격)
                    print(f"🔍 STT 엔진 상태 확인:")
                    print(f"   - speech_recognizer 존재: {self.speech_recognizer is not None}")
                    if self.speech_recognizer:
                        print(f"   - is_running: {self.speech_recognizer.is_running}")
                    
                    if self.speech_recognizer and self.speech_recognizer.is_running:
                        try:
                            print(f"📤 STT 엔진 process_audio_chunk() 호출 중...")
                            self.speech_recognizer.process_audio_chunk(audio_float)
                            print(f"🎯 STT 엔진으로 전송 완료 (5초 버퍼): {len(audio_float)} 샘플 (16kHz, {len(audio_float)/16000:.1f}초)")
                        except Exception as e:
                            print(f"❌ STT 처리 중 오류: {e}")
                            print(f"❌ 오류 타입: {type(e).__name__}")
                            import traceback
                            print(f"❌ 상세 오류: {traceback.format_exc()}")
                    else:
                        print("⚠️ STT 엔진이 실행되지 않음")
                        if not self.speech_recognizer:
                            print("   → speech_recognizer가 None입니다")
                        elif not self.speech_recognizer.is_running:
                            print("   → speech_recognizer.is_running이 False입니다")

                    # 5초 간격으로 자르기 (겹치는 부분 없이)
                    self.audio_buffer = []  # 버퍼 완전히 비우기
                    self.buffer_start_time = now

                except Exception as e:
                    print(f"❌ 오디오 저장 실패: {e}")

        except Exception as e:
            print(f"❌ 오디오 버퍼링/저장 처리 중 오류: {e}")

        # return processed_frame
        return frame
    
    def get_stats(self) -> dict:
        """
        처리 통계를 반환합니다.
        
        @returns {dict} 처리 통계
        """
        stats = self.processing_stats.copy()
        if stats['processed_frames'] > 0:
            stats['avg_processing_time'] = (
                stats['processing_time'] / stats['processed_frames']
            )
        return stats
    
    def reset_stats(self):
        """
        처리 통계를 초기화합니다.
        """
        self.processing_stats = {
            'total_frames': 0,
            'processed_frames': 0,
            'processing_time': 0.0,
            'audio_level': 0.0
        }
    
    def set_data_channel(self, data_channel):
        """
        Data Channel을 설정합니다.
        
        @param {RTCDataChannel} data_channel - 설정할 Data Channel
        """
        self.data_channel = data_channel
        print(f"📡 AudioProcessor에 Data Channel 설정됨: {data_channel.label}")
    
    def start_speech_recognition(self):
        """
        음성 인식을 시작합니다.
        """
        print(f"🎤 AudioProcessor.start_speech_recognition() 호출됨")
        if self.speech_recognizer:
            self.speech_recognizer.start_recognition()
            print("✅ AudioProcessor: 음성 인식이 시작되었습니다.")
        else:
            print("❌ AudioProcessor: speech_recognizer가 None입니다!")
    
    def stop_speech_recognition(self):
        """
        음성 인식을 중지합니다.
        """
        if self.speech_recognizer:
            self.speech_recognizer.stop_recognition()
            final_result = self.speech_recognizer.get_final_result()
            if final_result:
                print(f"최종 인식 결과: {final_result}")
            print("음성 인식이 중지되었습니다.")
    
    def get_recognition_results(self) -> list:
        """
        인식 결과 목록을 반환합니다.
        
        @returns {list} 인식 결과 목록
        """
        return self.recognition_results.copy()