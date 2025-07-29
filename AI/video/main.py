"""
비디오 서버 메인 모듈
@module main
@author joon hyeok
@date 2025-07-29
@description 비디오 처리를 위한 FastAPI 서버의 메인 엔트리 포인트입니다.
"""

import sys, os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))

from fastapi import FastAPI, WebSocket, Depends
from dependencies import get_connection_manager
from websocket_handler import handle_webrtc_message
import json

app = FastAPI(title="FastAPI Video Server", version="1.0.0")

@app.get("/")
async def root():
    """
    서버 상태 확인 엔드포인트
    
    @returns {dict} 서버 실행 상태 메시지
    """
    return {"message": "FastAPI : video 서버 실행중"}

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, manager = Depends(get_connection_manager)):
    """
    WebSocket 연결 엔드포인트
    
    클라이언트와의 WebSocket 연결을 처리하고 WebRTC 시그널링을 관리합니다.
    
    @param {WebSocket} websocket - 클라이언트 WebSocket 연결
    @param {ConnectionManager} manager - 연결 관리자 인스턴스
    """
    await manager.connect(websocket)
    session_id = None

    try:
        while True:
            message = await websocket.receive_text()
            try:
                data = json.loads(message)

                # 세션 ID 설정 처리
                if data['type'] == 'session_id':
                    session_id = data['sessionId']
                    manager.peer_connections[session_id] = None
                    print(f"📝 세션 ID 설정: {session_id}")
                    continue

                # WebRTC 시그널링 메시지 처리
                elif data['type'] == 'webrtc':
                    await handle_webrtc_message(data, websocket, manager)

            except Exception as e:
                print(f"❌ 내부 처리 에러: {e}")
                manager.disconnect(websocket)
    except Exception as e:
        print(f"❌ WebSocket 종료 에러: {e}")

if __name__ == "__main__":
    """
    서버 실행 엔트리 포인트
    """
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)