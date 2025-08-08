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
from scipy.signal import resample_poly


# AI 루트 디렉토리를 Python 경로에 추가 (한 단계 위로)
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ai_audio.stt_engine import StreamingSpeechRecognizer


class AudioProcessor:
    """
    오디오 프레임 처리 클래스
    
    오디오 프레임에 대한 다양한 처리를 수행합니다.
    """
    
    def __init__(self):
        """
        AudioProcessor 초기화
        """
        self.frame_count = 0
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

        self.input_sample_rate = 48000
        self.buffer_seconds = 3  # 200~300ms 권장
        self.buffer_target_samples = int(self.input_sample_rate * self.buffer_seconds)  # ≈ 12000
        self._stt_buffer = np.empty(0, dtype=np.float32)

        # VAD 제거됨 - 모든 오디오를 STT로 전달
    

    # VAD 제거 - 모든 오디오를 STT로 전달
    def _should_send_to_stt(self, chunk_f32: np.ndarray) -> bool:
        if chunk_f32.size == 0:
            return False
        # VAD 없이 모든 오디오 전달
        return True

    def _initialize_speech_recognition(self):
        """
        음성 인식기를 초기화합니다.
        """
        def on_recognition_result(text: str):
            print("#################완료된 세그먼트 결과 콜백")
            """완료된 세그먼트 결과 콜백"""
            """음성 인식 결과 콜백"""
            if text.strip():
                self.recognition_results.append(text)
                print(f"!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!음성 인식 결과: {text}")
        
        try:
            self.speech_recognizer = StreamingSpeechRecognizer(
                on_result=on_recognition_result
            )
            print("음성 인식기가 초기화되었습니다.")
        except Exception as e:
            print(f"음성 인식기 초기화 실패: {e}")
    
    def process_frame(self, frame: AudioFrame) -> AudioFrame:
        """
        오디오 프레임을 처리합니다.
        
        @param {AudioFrame} frame - 처리할 오디오 프레임
        @returns {AudioFrame} 처리된 오디오 프레임
        """
        start_time = time()
        
        try:

            # 기존 int16 추출 후
            audio_i16 = np.frombuffer(frame.planes[0], dtype=np.int16)

            # 48kHz -> float32 [-1,1] (그대로 유지)
            frame_f32 = audio_i16.astype(np.float32) / 32767.0

            # 버퍼 누적
            self._stt_buffer = np.concatenate([self._stt_buffer, frame_f32])

            # 3초 동안 모아서 한 번에 STT로 전송
            if self._stt_buffer.shape[0] >= self.buffer_target_samples:
                # 3초 분량의 오디오를 한 번에 STT로 전송
                if self._should_send_to_stt(self._stt_buffer):
                    if self.speech_recognizer and self.speech_recognizer.is_running:
                        print(f"[3초 버퍼] STT로 전송: {self._stt_buffer.shape[0]} 샘플")
                        # 48 kHz 그대로 STT로 전달 (내부 리샘플링은 STT가 수행)
                        self.speech_recognizer.process_audio_chunk(
                            self._stt_buffer, self.input_sample_rate
                        )
                
                # 버퍼 초기화
                self._stt_buffer = np.empty(0, dtype=np.float32)

            # # print("1111111111111111111111")
            # # 오디오 데이터를 numpy 배열로 변환
            # audio_data = np.frombuffer(frame.planes[0], dtype=np.int16)

            # # 48kHz 등 비-16kHz 입력을 16kHz로 다운샘플링
            # original_sample_rate = getattr(frame, 'sample_rate', 48000)
            # target_sample_rate = 16000

            # print(f"original_sample_rate: {original_sample_rate}")

            # # print("22222222")
            # # if original_sample_rate != target_sample_rate:
            # #     # int16 → float32 정규화
            # #     print("333333333")
            # #     audio_float = audio_data.astype(np.float32) / 32767.0
            # #     # polyphase 리샘플링
            # #     resampled_float = resample_poly(audio_float, up=target_sample_rate, down=original_sample_rate).astype(np.float32)
            # #     print("4444444444")
            # #     audio_16k_int16 = np.ascontiguousarray((resampled_float * 32767.0).clip(-32768, 32767).astype(np.int16))
            # # else:
            # #     print("555555555")
            # #     audio_16k_int16 = audio_data
            
            # # 리샘플링 주석처리 - 원본 오디오 데이터 그대로 사용
            # # print("555555555")
            # # audio_16k_int16 = audio_data

            # # 기본 오디오 처리 (예: 볼륨 조절, 노이즈 제거 등) - 16kHz 기준
            # processed_audio = self._apply_basic_processing(audio_16k_int16)
            # print("66666666666")

            # # 음성 인식 처리 - 16kHz float32로 전달
            # if self.speech_recognizer and self.speech_recognizer.is_running:
            #     print("7777777777777")
            #     try:
            #         audio_float_16k = processed_audio.astype(np.float32) / 32767.0
            #         print("8888888888888")
            #         self.speech_recognizer.process_audio_chunk(audio_float_16k)
            #     except Exception as e:
            #         print(f"음성 인식 처리 중 오류: {e}")

            # # 오디오 레벨 계산 (16kHz 데이터 기준)
            # print("99999999999999")
            # audio_level = self._calculate_audio_level(processed_audio)
            # self.processing_stats['audio_level'] = audio_level
            
            # 처리된 오디오를 AudioFrame으로 변환
            # processed_frame = AudioFrame.from_ndarray(
            #     processed_audio.reshape(-1, 1),  # 단일 채널로 reshape
            #     format='s16',
            #     layout='mono'
            # )
            # print("00000000000000000000000")
            # pcm_i16 = np.ascontiguousarray(processed_audio.astype(np.int16))
            # pcm_mono = pcm_i16.reshape(1, -1)  # (channels=1, samples)
            # processed_frame = AudioFrame.from_ndarray(
            # pcm_mono, format='s16', layout='mono'
            # )
            
            # # 원본 프레임의 메타데이터 복사
            # processed_frame.pts = frame.pts
            # processed_frame.time_base = frame.time_base
            # processed_frame.sample_rate = target_sample_rate
            
            # 통계 업데이트
            self._update_stats(time() - start_time)
            
            # return processed_frame
            return frame
            
        except Exception as e:
            print(f"오디오 프레임 처리 중 오류: {e}")
            return frame
    
    def _apply_basic_processing(self, audio_data: np.ndarray) -> np.ndarray:
        """
        기본 오디오 처리 작업을 적용합니다.
        
        @param {np.ndarray} audio_data - 처리할 오디오 데이터
        @returns {np.ndarray} 처리된 오디오 데이터
        """
        # 여기에 원하는 오디오 처리 로직을 추가할 수 있습니다
        # 예: 볼륨 조절, 노이즈 제거, 이퀄라이저 등
        
        # 현재는 원본 오디오를 그대로 반환
        return audio_data
    
    def _calculate_audio_level(self, audio_data: np.ndarray) -> float:
        """
        오디오 레벨을 계산합니다.
        
        @param {np.ndarray} audio_data - 오디오 데이터
        @returns {float} 오디오 레벨 (0.0 ~ 1.0)
        """
        if len(audio_data) == 0:
            return 0.0
        
        # RMS (Root Mean Square) 계산
        rms = np.sqrt(np.mean(audio_data.astype(np.float32) ** 2))
        
        # 16비트 오디오의 최대값으로 정규화
        max_value = 32767.0
        normalized_level = min(rms / max_value, 1.0)
        
        return normalized_level
    
    def _update_stats(self, processing_time: float):
        """
        처리 통계를 업데이트합니다.
        
        @param {float} processing_time - 처리 시간
        """
        self.processing_stats['total_frames'] += 1
        self.processing_stats['processed_frames'] += 1
        self.processing_stats['processing_time'] += processing_time
    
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
    
    def start_speech_recognition(self):
        """
        음성 인식을 시작합니다.
        """
        if self.speech_recognizer:
            self.speech_recognizer.start_recognition()
            print("음성 인식이 시작되었습니다.")
    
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


class AudioEchoTrack(MediaStreamTrack):
    """
    오디오 에코 트랙 클래스
    
    클라이언트로부터 받은 오디오 프레임을 처리하고 다시 전송하는 역할을 담당합니다.
    """
    kind = "audio"

    def __init__(self, track):
        """
        AudioEchoTrack 초기화
        
        @param {MediaStreamTrack} track - 원본 오디오 트랙
        """
        super().__init__()
        self.track = track
        self.audio_processor = AudioProcessor()
    
    async def recv(self):
        """
        오디오 프레임을 수신하고 처리합니다.
        
        @returns {AudioFrame} 처리된 오디오 프레임
        """
        frame = await self.track.recv()
        
        # 오디오 프레임 처리
        processed_frame = self.audio_processor.process_frame(frame)
        
        # timestamp 확인
        # print(f"Audio frame timestamp: {frame.pts}")
        
        return processed_frame
    
    def get_processing_stats(self) -> dict:
        """
        오디오 처리 통계를 반환합니다.
        
        @returns {dict} 처리 통계
        """
        return self.audio_processor.get_stats()
    
    def reset_processing_stats(self):
        """
        오디오 처리 통계를 초기화합니다.
        """
        self.audio_processor.reset_stats()
    
    def start_speech_recognition(self):
        """
        음성 인식을 시작합니다.
        """
        self.audio_processor.start_speech_recognition()
    
    def stop_speech_recognition(self):
        """
        음성 인식을 중지합니다.
        """
        self.audio_processor.stop_speech_recognition()
    
    def get_recognition_results(self) -> list:
        """
        인식 결과 목록을 반환합니다.
        
        @returns {list} 인식 결과 목록
        """
        return self.audio_processor.get_recognition_results()
