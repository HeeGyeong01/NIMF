"""
오디오 에코 트랙 처리 모듈
@module audio_track
@author joon hyeok
@date 2025-07-29
@description 클라이언트로부터 받은 오디오 트랙을 처리하고 에코 형태로 다시 전송하는 MediaStreamTrack 구현체입니다.
"""

import asyncio
import numpy as np
from time import time
from aiortc import MediaStreamTrack
from modules.stt_engine import StreamingSpeechRecognizer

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
