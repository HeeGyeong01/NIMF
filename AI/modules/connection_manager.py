from typing import List
from fastapi import WebSocket

# 연결 관리 클래스 (싱글톤 패턴)
class ConnectionManager:
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(ConnectionManager, cls).__new__(cls)
            cls._instance.active_connections: List[WebSocket] = []
            cls._instance.peer_connections = {}  # sessionId -> RTCPeerConnection
        return cls._instance
    
    def __init__(self):
        # __new__에서 이미 초기화했으므로 여기서는 아무것도 하지 않음
        pass

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        print(f"✅ 클라이언트 연결됨. 총 연결 수: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)
        print(f"🔌 클라이언트 연결 해제됨. 총 연결 수: {len(self.active_connections)}")

    async def send_personal_message(self, message: str, websocket: WebSocket):
        await websocket.send_text(message)