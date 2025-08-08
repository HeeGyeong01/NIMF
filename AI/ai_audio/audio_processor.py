"""
오디오 프레임 처리 모듈
@module audio_processor
@author joon hyeok
@date 2025-01-08
@description 오디오 프레임을 처리하는 AudioProcessor 클래스입니다.
"""

import asyncio
from pickletools import read_uint1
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


class AudioProcessor:
    """
    오디오 프레임 처리 클래스
    
    오디오 프레임에 대한 다양한 처리를 수행합니다.
    """
    
    data_channel = None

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
        
        # 리샘플링을 위한 오디오 버퍼링
        self.audio_buffer = []
        self.buffer_duration = 3.0  # 3초 버퍼
        self.original_sample_rate = None
        self.target_sample_rate = 16000  # STT 엔진 요구사항
        self.buffer_samples_collected = 0
        self.last_sample_rate_check = time()
        
        # 프레임 수신 패턴 모니터링
        self.last_frame_time = None
        self.frame_intervals = []
        self.total_frames_received = 0
        self.expected_frame_interval = None  # 예상 프레임 간격
        
        # PTS 기반 연속성 분석
        self.last_pts = None
        self.pts_gaps = []
        self.expected_pts_increment = None
        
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
        
        # scipy.signal.resample을 사용한 고품질 리샘플링
        target_length = int(len(audio_data) * target_rate / original_rate)
        resampled_audio = signal.resample(audio_data, target_length)
        
        return resampled_audio.astype(audio_data.dtype)
    
    def _add_to_buffer(self, audio_data: np.ndarray, sample_rate: int):
        """
        오디오 데이터를 버퍼에 추가하고 3초가 되면 STT 엔진으로 전송합니다.
        
        @param audio_data: 추가할 오디오 데이터 (1차원)
        @param sample_rate: 샘플링 레이트
        """
        # 첫 번째 프레임에서 샘플 레이트 저장
        if self.original_sample_rate is None:
            self.original_sample_rate = sample_rate
            print(f"🎵 원본 샘플 레이트: {self.original_sample_rate}Hz → 목표: {self.target_sample_rate}Hz")
        
        # 3초마다 샘플 레이트 체크 및 출력
        current_time = time()
        if current_time - self.last_sample_rate_check >= 3.0:
            print(f"📊 [3초 체크] 현재 샘플링 레이트: {sample_rate}Hz, 버퍼 크기: {len(self.audio_buffer)}")
            self.last_sample_rate_check = current_time
        
        # 버퍼에 오디오 데이터 추가
        self.audio_buffer.extend(audio_data)
        self.buffer_samples_collected += len(audio_data)
        
        # 3초 분량의 데이터가 모이면 STT 엔진으로 전송
        target_samples_for_3sec = int(self.original_sample_rate * self.buffer_duration)
        
        if self.buffer_samples_collected >= target_samples_for_3sec:
            # 정확히 3초 분량만 추출
            buffer_3sec = np.array(self.audio_buffer[:target_samples_for_3sec])
            
            # 원본 48kHz 오디오 저장 (디버깅용)
            try:
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")[:-3]
                filename_orig = f"debug_orig_{timestamp}_48khz.wav"
                sf.write(filename_orig, buffer_3sec, self.original_sample_rate)
                print(f"🎵 원본 오디오 저장: {filename_orig} ({len(buffer_3sec)} 샘플, {self.original_sample_rate}Hz)")
            except Exception as e:
                print(f"⚠️ 원본 오디오 저장 실패: {e}")
            
            # 16kHz로 리샘플링
            resampled_audio = self._resample_audio(
                buffer_3sec, 
                self.original_sample_rate, 
                self.target_sample_rate
            )
            
            # 리샘플링된 16kHz 오디오 저장 (디버깅용)
            try:
                filename_resampled = f"debug_resampled_{timestamp}_16khz.wav"
                sf.write(filename_resampled, resampled_audio, self.target_sample_rate)
                print(f"🎵 리샘플링 오디오 저장: {filename_resampled} ({len(resampled_audio)} 샘플, {self.target_sample_rate}Hz)")
            except Exception as e:
                print(f"⚠️ 리샘플링 오디오 저장 실패: {e}")
            
            # float32로 정규화 (Whisper 요구사항)
            audio_float = resampled_audio.astype(np.float32) / 32767.0
            
            # STT 엔진으로 전송
            if self.speech_recognizer and self.speech_recognizer.is_running:
                try:
                    self.speech_recognizer.process_audio_chunk(audio_float)
                    print(f"🎯 STT 엔진으로 전송: {len(audio_float)} 샘플 ({self.target_sample_rate}Hz, {len(audio_float)/self.target_sample_rate:.1f}초)")
                except Exception as e:
                    print(f"❌ STT 처리 중 오류: {e}")
            
            # 버퍼 업데이트 (슬라이딩 윈도우: 1초씩 이동)
            slide_samples = int(self.original_sample_rate * 1.0)  # 1초
            self.audio_buffer = self.audio_buffer[slide_samples:]
            self.buffer_samples_collected = len(self.audio_buffer)
    
    def process_frame(self, frame: AudioFrame) -> AudioFrame:
        """
        오디오 프레임을 처리합니다.
        
        @param {AudioFrame} frame - 처리할 오디오 프레임
        @returns {AudioFrame} 처리된 오디오 프레임
        """
        start_time = time()
        self.frame_count += 1
        self.total_frames_received += 1
        
        # 프레임 수신 간격 분석
        current_time = start_time
        if self.last_frame_time is not None:
            interval = current_time - self.last_frame_time
            self.frame_intervals.append(interval)
            
            # 처음 10프레임으로 예상 간격 계산
            if len(self.frame_intervals) == 10:
                self.expected_frame_interval = sum(self.frame_intervals) / len(self.frame_intervals)
                print(f"📊 예상 프레임 간격: {self.expected_frame_interval*1000:.1f}ms")
            
            # 100프레임마다 간격 분석 리포트
            if self.total_frames_received % 100 == 0:
                recent_intervals = self.frame_intervals[-20:]  # 최근 20개
                avg_interval = sum(recent_intervals) / len(recent_intervals)
                max_interval = max(recent_intervals)
                min_interval = min(recent_intervals)
                print(f"🕐 프레임 간격 분석 (최근 20개): 평균={avg_interval*1000:.1f}ms, 최대={max_interval*1000:.1f}ms, 최소={min_interval*1000:.1f}ms")
                
                # 예상보다 큰 간격이 있는지 확인
                if self.expected_frame_interval:
                    long_gaps = [i for i in recent_intervals if i > self.expected_frame_interval * 2]
                    if long_gaps:
                        print(f"⚠️ 긴 간격 감지: {len(long_gaps)}개, 최대 {max(long_gaps)*1000:.1f}ms")
        
        self.last_frame_time = current_time
        
        try:
            # 오디오 데이터를 numpy 배열로 변환
            audio_data = np.frombuffer(frame.planes[0], dtype=np.int16)
            
            # 오디오 데이터 shape 확인 및 처리 (첫 번째 프레임만 로깅)
            if self.frame_count == 1:
                print(f"🔍 원본 오디오 데이터 shape: {audio_data.shape}")
                print(f"🔍 샘플 레이트: {frame.sample_rate}, 프레임 크기: {len(audio_data)}")
                if hasattr(frame, 'pts'):
                    print(f"🔍 PTS (타임스탬프): {frame.pts}")
                if hasattr(frame, 'time_base'):
                    print(f"🔍 Time base: {frame.time_base}")
            
            # 타임스탬프 연속성 확인
            if hasattr(frame, 'pts') and frame.pts is not None:
                current_pts = frame.pts
                
                if self.last_pts is not None:
                    pts_diff = current_pts - self.last_pts
                    self.pts_gaps.append(pts_diff)
                    
                    # 예상 PTS 증가량 계산 (첫 10개 프레임 기준)
                    if len(self.pts_gaps) == 10:
                        self.expected_pts_increment = sum(self.pts_gaps) / len(self.pts_gaps)
                        print(f"📊 예상 PTS 증가량: {self.expected_pts_increment}")
                    
                    # PTS 갭 분석 (50프레임마다)
                    if self.frame_count % 50 == 0:
                        recent_gaps = self.pts_gaps[-10:] if len(self.pts_gaps) >= 10 else self.pts_gaps
                        avg_gap = sum(recent_gaps) / len(recent_gaps) if recent_gaps else 0
                        print(f"📈 PTS: {current_pts}, 평균 갭: {avg_gap:.0f}, 프레임 크기: {len(audio_data)}")
                        
                        # 예상보다 큰 PTS 갭 감지
                        if self.expected_pts_increment and pts_diff > self.expected_pts_increment * 1.5:
                            missing_duration = (pts_diff - self.expected_pts_increment) / self.expected_pts_increment
                            print(f"⚠️ PTS 갭 감지! 예상: {self.expected_pts_increment:.0f}, 실제: {pts_diff:.0f} (약 {missing_duration:.1f}프레임 누락)")
                
                self.last_pts = current_pts
            
            # 2차원 배열인 경우 1차원으로 변환
            if len(audio_data.shape) > 1:
                audio_data_1d = audio_data.flatten()
            else:
                audio_data_1d = audio_data
                
            # 무음 구간 감지
            rms = np.sqrt(np.mean(audio_data_1d.astype(np.float32) ** 2))
            is_silence = rms < 100  # 임계값 조정 가능
            
            if self.frame_count % 100 == 0:
                print(f"🔊 오디오 레벨: RMS={rms:.1f}, 무음={'예' if is_silence else '아니오'}")
            
            # 기본 오디오 처리
            processed_audio = self._apply_basic_processing(audio_data_1d)
            
            # 리샘플링을 위한 버퍼링 및 STT 처리
            if self.speech_recognizer and self.speech_recognizer.is_running:
                self._add_to_buffer(audio_data_1d, frame.sample_rate)
            
            # 오디오 레벨 계산
            audio_level = self._calculate_audio_level(audio_data_1d)
            self.processing_stats['audio_level'] = audio_level
            
            # 처리된 오디오를 AudioFrame으로 변환 (안전하게 처리)
            # try:
            #     # 1차원 배열을 2차원으로 변환 (mono channel)
            #     if len(processed_audio.shape) == 1:
            #         processed_audio_2d = processed_audio.reshape(-1, 1)
            #     else:
            #         processed_audio_2d = processed_audio
                
            #     processed_frame = AudioFrame.from_ndarray(
            #         processed_audio_2d,
            #         format='s16',
            #         layout='mono'
            #     )
            # except Exception as frame_error:
            #     print(f"⚠️ AudioFrame 변환 오류 (원본 반환): {frame_error}")
            #     # 변환 실패 시 원본 프레임 반환
            #     processed_frame = frame
            
            # 원본 프레임의 메타데이터 복사 (새로 생성된 프레임인 경우만)
            # if processed_frame != frame:
            #     processed_frame.pts = frame.pts
            #     processed_frame.time_base = frame.time_base
            #     processed_frame.sample_rate = frame.sample_rate
            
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
    
    def set_data_channel(self, data_channel):
        """
        Data Channel을 설정합니다.
        
        @param {RTCDataChannel} data_channel - 설정할 Data Channel
        """
        self.data_channel = data_channel
        print(f"📡 AudioProcessor에 Data Channel 설정됨: {data_channel.label}")
        
        # 음성 인식기에도 Data Channel 전달 (음성 인식 테스트를 위해 비활성화)
        # if hasattr(self, 'speech_recognizer') and self.speech_recognizer:
        #     if hasattr(self.speech_recognizer, 'set_data_channel'):
        #         self.speech_recognizer.set_data_channel(data_channel)
    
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
    data_channel = None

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
        
        # 오디오 프레임 처리 (음성 인식을 위해 활성화)
        processed_frame = self.audio_processor.process_frame(frame)
        
        # timestamp 확인 (음성 인식 테스트용)
        if frame.pts % 1000 == 0:  # 로그 줄임
            print(f"🎧 오디오 프레임 처리 중... (timestamp: {frame.pts})")
        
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
    
    def set_data_channel(self, data_channel):
        """
        Data Channel을 설정합니다.
        
        @param {RTCDataChannel} data_channel - 설정할 Data Channel
        """
        self.data_channel = data_channel
        print(f"📡 AudioEchoTrack에 Data Channel 설정됨: {data_channel.label}")
        
        # AudioProcessor에도 Data Channel 전달 (음성 인식 테스트를 위해 비활성화)
        # if hasattr(self.audio_processor, 'set_data_channel'):
        #     self.audio_processor.set_data_channel(data_channel)
