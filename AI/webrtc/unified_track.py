"""
통합 미디어 트랙 처리 모듈
@module unified_track
@author joon hyeok
@date 2025-01-08
@description 비디오와 오디오를 통합 처리하는 MediaStreamTrack 구현체입니다.
"""

import asyncio
import numpy as np
import sys
import os
from time import time
from aiortc import MediaStreamTrack

# AI 루트 디렉토리를 Python 경로에 추가 (한 단계 위로)
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ai_audio.stt_engine import StreamingSpeechRecognizer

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
                print(f"음성 인식 결과: {text}")
        
        try:
            self.speech_recognizer = StreamingSpeechRecognizer(
                on_result=on_recognition_result
            )
            print("음성 인식기가 초기화되었습니다.")
        except Exception as e:
            print(f"음성 인식기 초기화 실패: {e}")
    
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

    async def recv(self):
        """
        오디오 프레임을 수신하고 처리합니다.
        
        @returns {AudioFrame} 처리된 오디오 프레임
        """
        frame = await self.track.recv()
        
        # 음성 인식 처리
        if self.speech_recognizer and self.speech_recognizer.is_running:
            try:
                # AudioFrame을 numpy 배열로 변환
                audio_data = np.frombuffer(frame.planes[0], dtype=np.int16)
                
                # float32로 정규화 (sherpa-onnx 요구사항)
                audio_float = audio_data.astype(np.float32) / 32767.0
                
                # 음성 인식 처리
                self.speech_recognizer.process_audio_chunk(audio_float)
                
            except Exception as e:
                print(f"음성 인식 처리 중 오류: {e}")
        
        # timestamp 확인
        print(f"Frame timestamp: {frame.pts}")
        
        return frame


class VideoEchoTrack(MediaStreamTrack):
    """
    비디오 에코 트랙 클래스
    
    클라이언트로부터 받은 비디오 프레임을 처리하고 다시 전송하는 역할을 담당합니다.
    """
    kind = "video"
    
    def __init__(self, track):
        """
        VideoEchoTrack 초기화
        
        @param {MediaStreamTrack} track - 원본 비디오 트랙
        """
        super().__init__()
        self.track = track
    
    async def recv(self):
        """
        비디오 프레임을 수신하고 처리합니다.
        
        @returns {VideoFrame} 처리된 비디오 프레임
        """
        frame = await self.track.recv()

        # timestamp 확인
        print(frame.pts)
        return frame


class UnifiedMediaTrack:
    """
    통합 미디어 트랙 관리 클래스
    
    하나의 WebRTC 연결에서 비디오와 오디오 트랙을 관리합니다.
    MediaStreamTrack을 직접 상속받지 않고 관리 역할만 수행합니다.
    """
    
    def __init__(self):
        """
        UnifiedMediaTrack 초기화
        """
        self.audio_track = None
        self.video_track = None
        
    def add_audio_track(self, track):
        """
        오디오 트랙을 추가합니다.
        
        @param {MediaStreamTrack} track - 오디오 트랙
        """
        self.audio_track = AudioEchoTrack(track)
        print("🎧 오디오 트랙이 통합 처리기에 추가되었습니다.")
        
    def add_video_track(self, track):
        """
        비디오 트랙을 추가합니다.
        
        @param {MediaStreamTrack} track - 비디오 트랙  
        """
        self.video_track = VideoEchoTrack(track)
        print("📹 비디오 트랙이 통합 처리기에 추가되었습니다.")
        
    def get_audio_track(self):
        """
        처리된 오디오 트랙을 반환합니다.
        
        @returns {AudioEchoTrack} 처리된 오디오 트랙
        """
        return self.audio_track
        
    def get_video_track(self):
        """
        처리된 비디오 트랙을 반환합니다.
        
        @returns {VideoEchoTrack} 처리된 비디오 트랙
        """
        return self.video_track
    
    def start_audio_recognition(self):
        """
        오디오 음성 인식을 시작합니다.
        """
        if self.audio_track:
            self.audio_track.start_speech_recognition()
            print("🎤 통합 트랙에서 음성 인식을 시작했습니다.")
    
    def stop_audio_recognition(self):
        """
        오디오 음성 인식을 중지합니다.
        """
        if self.audio_track:
            self.audio_track.stop_speech_recognition()
            print("🔇 통합 트랙에서 음성 인식을 중지했습니다.")
    
    def get_recognition_results(self):
        """
        음성 인식 결과를 반환합니다.
        
        @returns {list} 인식 결과 목록
        """
        if self.audio_track:
            return self.audio_track.get_recognition_results()
        return []
