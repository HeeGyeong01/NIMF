"""
통합 미디어 서버 메인 모듈
@module main
@author joon hyeok
@date 2025-01-08
@description 비디오와 오디오를 통합 처리하는 FastAPI 서버의 메인 엔트리 포인트입니다.
"""

import sys
import os

# 현재 디렉토리를 Python 경로에 추가
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI, WebSocket, Depends
from contextlib import asynccontextmanager
from server.dependencies import get_connection_manager
from server.websocket_handler import handle_webrtc_message
from ai_video.video_processor import initialize_global_yolo_model, is_global_yolo_initialized
from config import config
import json

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    서버 생명주기 관리
    """
    # 서버 시작 시 실행
    print("🚀 서버 시작 중...")
    
    # 설정 출력
    config.print_config()
    
    # 전역 YOLO 모델 초기화
    if initialize_global_yolo_model():
        print(f"✅ 전역 YOLO 모델 초기화 완료: {config.get_yolo_model_path()}")
    else:
        print(f"❌ 전역 YOLO 모델 초기화 실패: {config.get_yolo_model_path()}")
        print("⚠️ 물체 감지 기능이 비활성화됩니다.")
    
    yield
    
    # 서버 종료 시 실행
    print("🛑 서버 종료 중...")

app = FastAPI(title="FastAPI Unified Media Server", version="1.0.0", lifespan=lifespan)

@app.get("/")
async def root():
    """
    서버 상태 확인 엔드포인트
    
    @returns {dict} 서버 실행 상태 메시지
    """
    yolo_status = "활성화" if is_global_yolo_initialized() else "비활성화"
    return {
        "message": "통합 미디어 서버 (비디오 + 오디오) 실행중",
        "yolo_model": yolo_status,
        "model_path": config.get_yolo_model_path()
    }

@app.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    manager = Depends(get_connection_manager)
):
    """
    WebSocket 연결 엔드포인트
    
    클라이언트와의 WebSocket 연결을 처리하고 통합 WebRTC 시그널링을 관리합니다.
    비디오와 오디오 스트림을 하나의 연결로 처리합니다.
    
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
                    manager.peer_connections[session_id] = {}
                    manager.added_tracks[session_id] = {}
                    print(f"📝 세션 ID 설정: {session_id}")
                    continue

                # WebRTC 시그널링 메시지 처리
                elif data['type'] == 'webrtc':
                    await handle_webrtc_message(data, websocket, manager)

            except Exception as e:
                print(f"❌ 내부 처리 에러: {e}")
                print(f"   세션 ID: {session_id}")
                print(f"   메시지 타입: {data.get('type', 'unknown')}")
                print(f"   시그널 타입: {data.get('signal', {}).get('type', 'unknown')}")
                print(f"   에러 타입: {type(e).__name__}")
                import traceback
                print(f"   스택 트레이스:")
                traceback.print_exc()
                manager.disconnect(websocket)
    except Exception as e:
        print(f"❌ WebSocket 종료 에러: {e}")

if __name__ == "__main__":
    """
    통합 미디어 서버 실행 엔트리 포인트
    """
    import uvicorn
    print("🚀 통합 미디어 서버 (비디오 + 오디오) 시작...")
    uvicorn.run(app, host=config.HOST, port=config.PORT)
