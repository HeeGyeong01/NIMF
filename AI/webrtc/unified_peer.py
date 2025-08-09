"""
통합 WebRTC 피어 연결 생성 모듈
@module unified_peer
@author joon hyeok
@date 2025-01-08
@description 비디오와 오디오를 함께 처리하는 통합 WebRTC 피어 연결을 생성하고 관리합니다.
"""

import sys
import os

# 현재 디렉토리를 Python 경로에 추가
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from aiortc import RTCPeerConnection, RTCIceServer, RTCConfiguration
from unified_track import AudioEchoTrack, VideoEchoTrack, UnifiedMediaTrack
import json

def create_unified_peer_connection(websocket, manager, session_id):
    """
    비디오와 오디오를 함께 처리하는 통합 WebRTC 피어 연결을 생성하고 설정합니다.
    
    @function create_unified_peer_connection
    @param {WebSocket} websocket - 클라이언트와의 WebSocket 연결
    @returns {RTCPeerConnection} 설정된 WebRTC 피어 연결 객체
    """
    # STUN/TURN 서버 설정 (NAT 트래버설용)
    ice_servers = [
        RTCIceServer(urls=["stun:stun.l.google.com:19302"]),
        RTCIceServer(urls=["stun:stun1.l.google.com:19302"]),
        # TURN 서버 추가 (필요시)
        # RTCIceServer(
        #     urls=["turn:your-turn-server.com:3478"],
        #     username="username",
        #     credential="password"
        # )
    ]
    configuration = RTCConfiguration(iceServers=ice_servers)
    pc = RTCPeerConnection(configuration)

    # 통합 미디어 트랙 처리기 생성
    unified_processor = UnifiedMediaTrack()

    @pc.on("track")
    def on_track(track):
        """
        미디어 트랙 수신 시 호출되는 이벤트 핸들러
        
        @param {MediaStreamTrack} track - 수신된 미디어 트랙
        """
        print(f"📥 통합 서버에서 수신된 트랙: {track.kind}")
        
        if track.kind == "audio":
            # 오디오 트랙을 통합 처리기에 추가
            print("🎧 오디오 트랙 수신: ", track)
            echo_track = AudioEchoTrack(track)
            pc.addTrack(echo_track)

            # 같은 트랙 저장 -> 스트리밍 서버에도 추가하기
            manager.added_tracks[session_id]['audio'] = echo_track

            # 음성 인식 시작
            echo_track.start_speech_recognition()
            
        elif track.kind == "video":
            # 비디오 트랙을 통합 처리기에 추가
            print("📹 비디오 트랙 수신: ", track)
            echo_track = VideoEchoTrack(track)
            pc.addTrack(echo_track)

            # 같은 트랙 저장 -> 스트리밍 서버에도 추가하기
            manager.added_tracks[session_id]['video'] = echo_track
            
        else:
            print(f"🚨 알 수 없는 트랙 타입: {track.kind}")

    @pc.on("datachannel")
    def on_datachannel(channel):
        """
        Data Channel 수신 시 호출되는 이벤트 핸들러
        """
        print(f"📡 Data Channel 수신: {channel}")
        print(f"📡 Data Channel 상태: {channel.readyState}")
        print(f"📡 Data Channel 라벨: {channel.label}")
        print(f"📡 Data Channel ID: {channel.id}")
        channel.send("Hello from server")
        print(pc.getSenders())
        print(pc.getReceivers())
        print(pc.getTransceivers())

        pc.getSenders()[0].track.set_data_channel(channel)
        pc.getSenders()[1].track.set_data_channel(channel)
        

    @pc.on("icecandidate")
    async def on_icecandidate(candidate):
        """
        ICE 후보 생성 시 호출되는 이벤트 핸들러
        
        @param {RTCIceCandidate} candidate - 생성된 ICE 후보
        """
        print(f"❄️ ICE candidate 생성: {candidate}")
        if candidate:
            # 클라이언트에 ICE 후보 정보 전송
            await websocket.send_text(json.dumps({
                "type": "webrtc",
                "target": "unified",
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
        print(f"📶 통합 서버 연결 상태: {pc.connectionState}")
        if pc.connectionState == "failed":
            print("❌ WebRTC 연결 실패 - ICE 후보 확인 필요")
        elif pc.connectionState == "connected":
            print("✅ WebRTC 연결 성공!")

    return pc
