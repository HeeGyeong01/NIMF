"""
AI 서버 설정 관리 모듈
@module config
@author joon hyeok
@date 2025-01-08
@description AI 서버의 다양한 설정을 중앙에서 관리합니다.
"""

import os
from typing import Optional

class Config:
    """
    AI 서버 설정 클래스
    """
    
    # YOLO 모델 설정
    YOLO_MODEL_PATH: str = os.getenv("YOLO_MODEL_PATH", "best.pt")
    
    # 서버 설정
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    STREAMING_SERVER_URL: str = os.getenv("STREAMING_SERVER_URL", "http://localhost:5002")
    
    # WebRTC 설정
    ICE_SERVERS = [
        {"urls": ["stun:stun.l.google.com:19302"]},
        {"urls": ["stun:stun1.l.google.com:19302"]},
    ]
    
    # Twilio TURN 서버 설정
    TWILIO_ACCOUNT_SID: Optional[str] = os.getenv("ACCOUNT_SID")
    TWILIO_AUTH_TOKEN: Optional[str] = os.getenv("AUTH_TOKEN")
    
    # 물체 감지 설정
    OBJECT_DETECTION_ENABLED: bool = os.getenv("OBJECT_DETECTION_ENABLED", "true").lower() == "true"
    OBJECT_DETECTION_CONFIDENCE: float = float(os.getenv("OBJECT_DETECTION_CONFIDENCE", "0.5"))
    
    # 오디오 처리 설정
    AUDIO_RECOGNITION_ENABLED: bool = os.getenv("AUDIO_RECOGNITION_ENABLED", "true").lower() == "true"
    
    @classmethod
    def get_yolo_model_path(cls) -> str:
        """
        YOLO 모델 경로를 반환합니다.
        
        @returns {str} YOLO 모델 경로
        """
        return cls.YOLO_MODEL_PATH
    
    @classmethod
    def set_yolo_model_path(cls, model_path: str):
        """
        YOLO 모델 경로를 설정합니다.
        
        @param {str} model_path - 새로운 모델 경로
        """
        cls.YOLO_MODEL_PATH = model_path
        print(f"🔧 YOLO 모델 경로가 변경되었습니다: {model_path}")
    
    @classmethod
    def get_ice_servers(cls):
        """
        ICE 서버 목록을 반환합니다. Twilio 설정이 있으면 TURN 서버를 포함합니다.
        
        @returns {list} RTCIceServer 객체 리스트
        """
        from aiortc import RTCIceServer
        
        ice_servers = [
            RTCIceServer(urls=["stun:stun.l.google.com:19302"]),
            RTCIceServer(urls=["stun:stun1.l.google.com:19302"]),
        ]
        
        # Twilio 설정이 있으면 TURN 서버 추가
        if cls.TWILIO_ACCOUNT_SID and cls.TWILIO_AUTH_TOKEN:
            ice_servers.extend([
                RTCIceServer(
                    urls=["turn:global.turn.twilio.com:3478?transport=udp"],
                    username=cls.TWILIO_ACCOUNT_SID,
                    credential=cls.TWILIO_AUTH_TOKEN
                ),
                RTCIceServer(
                    urls=["turn:global.turn.twilio.com:3478?transport=tcp"],
                    username=cls.TWILIO_ACCOUNT_SID,
                    credential=cls.TWILIO_AUTH_TOKEN
                )
            ])
        
        return ice_servers
    
    @classmethod
    def print_config(cls):
        """
        현재 설정을 출력합니다.
        """
        print("📋 AI 서버 설정:")
        print(f"   YOLO 모델: {cls.YOLO_MODEL_PATH}")
        print(f"   서버 주소: {cls.HOST}:{cls.PORT}")
        print(f"   스트리밍 서버: {cls.STREAMING_SERVER_URL}")
        print(f"   물체 감지: {'활성화' if cls.OBJECT_DETECTION_ENABLED else '비활성화'}")
        print(f"   음성 인식: {'활성화' if cls.AUDIO_RECOGNITION_ENABLED else '비활성화'}")
        print(f"   감지 신뢰도: {cls.OBJECT_DETECTION_CONFIDENCE}")
        print(f"   TURN 서버: {'활성화' if cls.TWILIO_ACCOUNT_SID and cls.TWILIO_AUTH_TOKEN else '비활성화'}")

# 전역 설정 인스턴스
config = Config()
