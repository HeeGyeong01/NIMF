"""
오디오 WebRTC 피어 연결 생성 모듈
@module audio_peer
@author joon hyeok
@date 2025-07-29
@description 오디오 서버에서 WebRTC 피어 연결을 생성하고, 트랙 처리, ICE 후보 생성, 연결 상태 관리 등을 담당합니다.
"""

from aiortc import RTCPeerConnection, RTCSessionDescription, RTCIceCandidate, RTCIceServer, RTCConfiguration
from audio_track import AudioEchoTrack
import json

def create_peer_connection(websocket):
    """
    오디오 WebRTC 피어 연결을 생성하고 설정합니다.
    
    @function create_peer_connection
    @param {WebSocket} websocket - 클라이언트와의 WebSocket 연결
    @returns {RTCPeerConnection} 설정된 WebRTC 피어 연결 객체
    """
    # STUN 서버 설정 (NAT 트래버설용)
    ice_servers = [
        RTCIceServer(urls=["stun:stun.l.google.com:19302"]),
        RTCIceServer(urls=["stun:stun1.l.google.com:19302"])
    ]
    configuration = RTCConfiguration(iceServers=ice_servers)
    pc = RTCPeerConnection(configuration)

    @pc.on("track")
    def on_track(track):
        """
        미디어 트랙 수신 시 호출되는 이벤트 핸들러
        
        @param {MediaStreamTrack} track - 수신된 미디어 트랙
        """
        print(f"🎧 수신된 트랙: {track.kind}")
        if track.kind == "audio":
            # 오디오 트랙을 에코 트랙으로 변환하여 다시 전송
            echo_track = AudioEchoTrack(track)
            pc.addTrack(echo_track)
        else:
            print("🚨 오디오 서버인데 video track이 왔습니다. 무시합니다.")

    @pc.on("icecandidate")
    async def on_icecandidate(candidate):
        """
        ICE 후보 생성 시 호출되는 이벤트 핸들러
        
        @param {RTCIceCandidate} candidate - 생성된 ICE 후보
        """
        print(f"ice candidate 생성: {candidate}")
        if candidate:
            # 클라이언트에 ICE 후보 정보 전송
            await websocket.send_text(json.dumps({
                "type": "webrtc",
                "target": "audio",
                "signal": {
                    "type": "ice",
                    "candidate": candidate.to_sdp(),
                    "sdpMid": candidate.sdpMid,
                    "sdpMLineIndex": candidate.sdpMLineIndex
                }
            }))

    @pc.on("connectionstatechange")
    def on_connectionstatechange():
        """
        WebRTC 연결 상태 변경 시 호출되는 이벤트 핸들러
        """
        print(f"📶 연결 상태: {pc.connectionState}")

    return pc
