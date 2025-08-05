"""
WebSocket WebRTC 메시지 처리 모듈
@module websocket_handler
@author joon hyeok
@date 2025-07-29
@description WebSocket을 통해 전달되는 WebRTC 시그널링 메시지를 처리하는 모듈입니다.
"""

import json
from audio_peer import create_peer_connection
from aiortc import RTCSessionDescription, RTCIceCandidate

async def handle_webrtc_message(data, websocket, manager):
    """
    WebRTC 시그널링 메시지를 처리합니다.
    
    @function handle_webrtc_message
    @param {dict} data - WebRTC 메시지 데이터
    @param {WebSocket} websocket - 클라이언트 WebSocket 연결
    @param {ConnectionManager} manager - 연결 관리자 인스턴스
    """
    session_id = data['sessionId']
    signal = data['signal']

    # WebRTC Offer 처리
    if signal["type"] == "offer":
        if session_id not in manager.peer_connections:
            return

        pc = create_peer_connection(websocket)
        manager.peer_connections[session_id] = pc

        print("📡 오디오 offer 수신 → answer 생성")
        desc = RTCSessionDescription(sdp=signal["sdp"], type=signal["type"])
        await pc.setRemoteDescription(desc)

        answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)

        # Answer를 클라이언트에 전송
        await websocket.send_text(json.dumps({
            "target": "audio",
            "signal": {
                "type": pc.localDescription.type,
                "sdp": pc.localDescription.sdp
            }
        }))

    # ICE Candidate 처리
    elif signal["type"] == "ice":
        pc = manager.peer_connections.get(session_id)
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
