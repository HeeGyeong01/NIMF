"""
WebSocket WebRTC 메시지 처리 모듈
@module websocket_handler
@author joon hyeok
@date 2025-07-29
@description WebSocket을 통해 전달되는 WebRTC 시그널링 메시지를 처리하는 모듈입니다.
"""

import sys
import os

# AI 루트 디렉토리를 Python 경로에 추가 (한 단계 위로)
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import json
from webrtc.unified_peer import create_unified_peer_connection
from aiortc import RTCSessionDescription, RTCIceCandidate
from streaming_server_manager import StreamingServerManager

async def handle_webrtc_message(data, websocket, manager):
    """
    WebRTC 시그널링 메시지를 처리합니다.
    
    @function handle_webrtc_message
    @param {dict} data - WebRTC 메시지 데이터
    @param {WebSocket} websocket - 클라이언트 WebSocket 연결
    @param {ConnectionManager} manager - 연결 관리자 인스턴스
    """
    session_id = data['sessionId']
    target = data.get('target', 'unified')  # target 정보 추출 (하위 호환성)
    signal = data['signal']

    # breakpoint()

    # WebRTC Offer 처리
    if signal["type"] == "offer":
        if session_id not in manager.peer_connections:
            manager.peer_connections[session_id] = {}
            manager.added_tracks[session_id] = {}
        
        # 모든 요청을 통합 피어로 처리
        pc = create_unified_peer_connection(websocket, manager, session_id)
        print(f"📡 통합 서버 offer 수신 (target: {target}) → answer 생성")
            
        manager.peer_connections[session_id] = pc

        desc = RTCSessionDescription(sdp=signal["sdp"], type=signal["type"])
        await pc.setRemoteDescription(desc)

        answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)

        # Answer를 클라이언트에 전송 (BE signal-handler.js 형식에 맞춤)
        await websocket.send_text(json.dumps({
            "signal": {
                "type": pc.localDescription.type,
                "sdp": pc.localDescription.sdp
            }
        }))

        # 스트리밍 서버와의 WebRTC 연결 시작
        try:
            streaming_manager = StreamingServerManager.get_instance(manager)
            await streaming_manager.connect_to_streaming_server(manager, session_id, pc)
        except Exception as e:
            print(f"❌ 스트리밍 서버 연결 실패: {e}")
            # 스트리밍 서버 연결 실패해도 클라이언트 연결은 유지




    # ICE Candidate 처리
    elif signal["type"] == "ice":
        session_peers = manager.peer_connections.get(session_id)
        if not session_peers or target not in session_peers:
            return
            
        pc = session_peers[target]
        if not pc:
            return

        candidate = signal["candidate"]
        ice = RTCIceCandidate(
            component=1,
            foundation=candidate.get("foundation", "foundation"),
            priority=candidate["priority"],
            protocol=candidate["protocol"],
            type=candidate["type"],
            address=candidate["address"],
            port=candidate["port"],
            sdpMid=candidate["sdpMid"],
            sdpMLineIndex=candidate["sdpMLineIndex"],
            relatedAddress=candidate.get("relatedAddress"),
            relatedPort=candidate.get("relatedPort")
        )
        await pc.addIceCandidate(ice)
