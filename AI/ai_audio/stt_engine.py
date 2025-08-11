"""
음성 인식 엔진 모듈

@module stt_engine
@author joon hyeok
@date 2025-01-08
@description Whisper Small + Faster-Whisper를 사용한 실시간 음성 인식 엔진
"""

import asyncio
import threading
import queue
import time
import os
import numpy as np
from typing import Callable, Optional
from collections import deque
import soundfile as sf
from datetime import datetime

# HuggingFace Hub 최적화 설정
os.environ['HF_HUB_DISABLE_SYMLINKS_WARNING'] = '1'  # symlink 경고 비활성화

try:
    from faster_whisper import WhisperModel
    FASTER_WHISPER_AVAILABLE = True
except ImportError:
    print("⚠️ faster-whisper가 설치되지 않았습니다. pip install faster-whisper")
    FASTER_WHISPER_AVAILABLE = False

class StreamingSpeechRecognizer:
    """
    실시간 스트리밍 음성 인식 클래스
    
    WebRTC 오디오 스트림을 받아서 3초 버퍼링 후 Whisper로 처리합니다.
    """
    
    def __init__(self, 
                 model_size: str = "small",
                 language: str = "ko",
                 buffer_duration: float = 3.0,
                 sample_rate: int = 16000,
                 on_result: Optional[Callable[[str], None]] = None):
        """
        StreamingSpeechRecognizer 초기화
        
        @param model_size: Whisper 모델 크기 ("tiny", "small", "medium")
        @param language: 인식할 언어 코드
        @param buffer_duration: 버퍼링 시간 (초)
        @param sample_rate: 샘플링 레이트
        @param on_result: 인식 결과 콜백 함수
        """
        
        if not FASTER_WHISPER_AVAILABLE:
            raise ImportError("faster-whisper 패키지가 필요합니다")
        
        self.model_size = model_size
        self.language = language
        self.buffer_duration = buffer_duration
        self.sample_rate = sample_rate
        self.on_result = on_result
        
        # 오디오 버퍼링 (외부에서 준비된 버퍼를 받으므로 비활성화)
        # self.audio_buffer = deque()
        # self.buffer_samples = int(buffer_duration * sample_rate)
        # self.current_buffer_size = 0
        
        # 처리 상태
        self.is_running = False
        self.processing_thread = None
        self.audio_queue = queue.Queue(maxsize=30)  # 큐 사이즈 증가 (10 → 30)
        
        # Data Channel (WebRTC 통신용)
        # self.data_channel = None
        
        # 통계
        self.stats = {
            'total_processed': 0,
            'total_processing_time': 0.0,
            'last_result': '',
            'buffer_overflow_count': 0
        }
        
        # Whisper 모델 초기화
        self._initialize_model()
    
    def _initialize_model(self):
        """
        Whisper 모델을 초기화합니다.
        """
        try:

            # CPU 사용
            self.model = WhisperModel(
                self.model_size,
                device="cpu",
                compute_type="int8",  # CPU 최적화
                download_root="./models"
            )                
            print(f"✅ Whisper {self.model_size} 모델 로딩 완료!")
            
        except Exception as e:
            print(f"❌ Whisper 모델 초기화 실패: {e}")
            raise
    
    def start_recognition(self):
        """
        음성 인식을 시작합니다.
        """
        if self.is_running:
            print("⚠️ 이미 음성 인식이 실행 중입니다")
            return
        
        self.is_running = True
        self.processing_thread = threading.Thread(
            target=self._processing_worker,
            daemon=True
        )
        self.processing_thread.start()
        
        print("🎤 실시간 음성 인식이 시작되었습니다")
    
    def stop_recognition(self):
        """
        음성 인식을 중지합니다.
        """
        if not self.is_running:
            return
        
        self.is_running = False
        
        # 마지막 버퍼 처리 (외부 버퍼 사용으로 비활성화)
        # if self.current_buffer_size > 0:
        #     self._process_current_buffer()
        
        if self.processing_thread:
            self.processing_thread.join(timeout=2.0)
        
        print("🔇 음성 인식이 중지되었습니다")
    
    def process_audio_chunk(self, audio_data: np.ndarray):
        """
        미리 채워진 오디오 청크를 바로 처리합니다.
        
        @param audio_data: float32 형태의 오디오 데이터 (-1.0 ~ 1.0), 이미 5초 버퍼로 준비됨
        """
        if not self.is_running:
            print("⚠️ STT 엔진이 실행 중이 아님")
            return
        
        print(f"📥 STT 엔진 수신: {len(audio_data)} 샘플 (5초 버퍼 완성됨)")
        
        # 5초 버퍼를 바로 처리 큐에 추가 (내부 버퍼링 생략)
        try:
            self.audio_queue.put_nowait(audio_data)
            print(f"✅ 5초 오디오 큐에 바로 추가됨. 큐 크기: {self.audio_queue.qsize()}")
        except queue.Full:
            # 큐가 가득 찬 경우, 가장 오래된 아이템을 제거하고 새 아이템 추가
            try:
                old_data = self.audio_queue.get_nowait()
                self.audio_queue.put_nowait(audio_data)
                print(f"⚠️ 큐 가득참 - 오래된 청크 제거 후 새 청크 추가. 큐 크기: {self.audio_queue.qsize()}")
                self.stats['buffer_overflow_count'] += 1
            except (queue.Empty, queue.Full):
                print("⚠️ 처리 큐가 가득함 - 5초 오디오 청크 드롭")
                self.stats['buffer_overflow_count'] += 1
    
    # def _update_buffer(self):
    #     """
    #     처리된 오디오만큼 버퍼를 업데이트합니다.
    #     """
    #     # 슬라이딩 윈도우 방식: 1초씩 이동
    #     slide_samples = int(self.sample_rate * 1.0)  # 1초
    #     
    #     # 1초만큼 제거
    #     for _ in range(min(slide_samples, len(self.audio_buffer))):
    #         self.audio_buffer.popleft()
    #     
    #     self.current_buffer_size = len(self.audio_buffer)
    
    def _processing_worker(self):
        """
        오디오 처리 워커 스레드
        """
        print("🔄 음성 인식 처리 스레드 시작")
        
        while self.is_running:
            try:
                print(f"🔍 큐에서 오디오 데이터 대기 중... (큐 크기: {self.audio_queue.qsize()})")
                # 큐에서 오디오 데이터 가져오기 (타임아웃 1초)
                audio_data = self.audio_queue.get(timeout=1.0)
                print(f"🎵 큐에서 오디오 데이터 받음: {len(audio_data)} 샘플")
                
                # Whisper로 음성 인식 처리
                self._process_with_whisper(audio_data)
                
                self.audio_queue.task_done()
                
            except queue.Empty:
                print("⏰ 큐 타임아웃 (1초) - 계속 대기")
                continue
            except Exception as e:
                print(f"❌ 음성 인식 처리 중 오류: {e}")
                import traceback
                traceback.print_exc()
        
        print("🛑 음성 인식 처리 스레드 종료")
    
    def _process_with_whisper(self, audio_data: np.ndarray):
        """
        Whisper를 사용해 음성을 인식합니다.
        
        @param audio_data: 처리할 오디오 데이터 (3초)
        """
        start_time = time.time()
        
        try:
            print(f"🎤 Whisper 처리 시작: {len(audio_data)} 샘플, 데이터 타입: {audio_data.dtype}")
            print(f"🔊 오디오 레벨: min={audio_data.min():.3f}, max={audio_data.max():.3f}, rms={np.sqrt(np.mean(audio_data**2)):.3f}")
            
            # 3초 버퍼 오디오를 wav 파일로 저장 (디버깅용)
            try:
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")[:-3]  # 밀리초까지
                filename = f"debug_audio_{timestamp}.wav"
                filepath = os.path.join(".", filename)
                
                # 16kHz, mono, float32 → int16 변환하여 저장
                audio_int16 = (audio_data * 32767).astype(np.int16)
                # sf.write(filepath, audio_int16, self.sample_rate)
                # print(f"🎵 오디오 저장됨: {filename} ({len(audio_data)} 샘플, {self.sample_rate}Hz)")
                
            except Exception as save_error:
                print(f"⚠️ 오디오 저장 실패: {save_error}")
            
            # Whisper로 음성 인식 (세그먼트 분할 비활성화)
            segments, _ = self.model.transcribe(
                audio_data,
                language=self.language,
                beam_size=1,  # 속도 우선
                best_of=1,
                vad_filter=False,  # VAD 필터 비활성화 → 세그먼트 분할 최소화
                word_timestamps=False,  # 단어별 타임스탬프 비활성화
                # vad_parameters=dict(
                #     min_silence_duration_ms=500,
                #     speech_pad_ms=400
                # )
            )
            
            # 인식 결과 추출 (이터레이터를 한 번만 사용)
            segments_list = list(segments)  # 이터레이터를 리스트로 변환
            # print(f"🔍 Whisper 세그먼트 수: {len(segments_list)}")
            
            text_result = " ".join(segment.text.strip() for segment in segments_list)
            
            processing_time = time.time() - start_time
            
            print(f"⏱️ Whisper 처리 시간: {processing_time:.2f}초")
            print(f"📝 인식된 텍스트: '{text_result}'")
            
            if text_result and text_result.strip():
                print(f"🎯 인식 결과 ({processing_time:.2f}s): {text_result}")
                
                # 통계 업데이트
                self.stats['total_processed'] += 1
                self.stats['total_processing_time'] += processing_time
                self.stats['last_result'] = text_result
                
                # 콜백 호출
                if self.on_result:
                    self.on_result(text_result)
                
                # Data Channel로 결과 전송 (음성 인식 테스트를 위해 비활성화)
                # self._send_result_via_datachannel(text_result)
            else:
                print(f"🔇 음성 없음 또는 빈 결과 ({processing_time:.2f}s)")
            
        except Exception as e:
            print(f"❌ Whisper 처리 중 오류: {e}")
            import traceback
            traceback.print_exc()
    
    def _process_current_buffer(self):
        """
        현재 버퍼의 내용을 강제로 처리합니다. (종료 시 호출)
        """
        if self.current_buffer_size > 0:
            buffer_audio = np.array(list(self.audio_buffer))
            try:
                self.audio_queue.put_nowait(buffer_audio)
            except queue.Full:
                pass
    
    # def _send_result_via_datachannel(self, text: str):
    #     """
    #     Data Channel을 통해 인식 결과를 클라이언트에 전송합니다.
        
    #     @param text: 전송할 텍스트
    #     """
    #     if self.data_channel and self.data_channel.readyState == "open":
    #         try:
    #             import json
    #             message = {
    #                 "type": "speech_recognition",
    #                 "text": text,
    #                 "timestamp": time.time()
    #             }
    #             self.data_channel.send(json.dumps(message))
    #             print(f"📡 Data Channel로 결과 전송: {text}")
                
    #         except Exception as e:
    #             print(f"❌ Data Channel 전송 실패: {e}")
    
    # def set_data_channel(self, data_channel):
    #     """
    #     Data Channel을 설정합니다.
        
    #     @param data_channel: WebRTC Data Channel
    #     """
    #     self.data_channel = data_channel
    #     print(f"📡 STT 엔진에 Data Channel 설정됨: {data_channel.label}")
    
    def get_final_result(self) -> str:
        """
        최종 인식 결과를 반환합니다.
        
        @returns: 마지막 인식 결과
        """
        return self.stats.get('last_result', '')
    
    def get_stats(self) -> dict:
        """
        음성 인식 통계를 반환합니다.
        
        @returns: 통계 정보
        """
        stats = self.stats.copy()
        if stats['total_processed'] > 0:
            stats['avg_processing_time'] = (
                stats['total_processing_time'] / stats['total_processed']
            )
        return stats
    
    def reset_stats(self):
        """
        통계를 초기화합니다.
        """
        self.stats = {
            'total_processed': 0,
            'total_processing_time': 0.0,
            'last_result': '',
            'buffer_overflow_count': 0
        }
