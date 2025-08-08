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
from typing import Optional
from unified_track import AudioEchoTrack, VideoEchoTrack, UnifiedMediaTrack
import json

def create_unified_peer_connection(websocket, manager=None, session_id: Optional[str] = None):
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

    # 사전 트랜시버 추가로 초기 SDP 방향성 안정화 (브라우저 offer의 sendrecv 대응)
    try:
        pc.addTransceiver("audio", direction="recvonly")
    except Exception as e:
        print(f"transceiver(audio) 추가 실패: {e}")
    try:
        pc.addTransceiver("video", direction="recvonly")
    except Exception as e:
        print(f"transceiver(video) 추가 실패: {e}")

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
            print("🎧 오디오 트랙 수신: ", track)
            echo_track = AudioEchoTrack(track)
            pc.addTrack(echo_track)
            # 원본 및 처리 트랙을 세션에 저장하여 스트리밍 서버로 전달 가능하게 함
            if manager is not None and session_id is not None:
                if session_id not in manager.source_tracks:
                    manager.source_tracks[session_id] = {}
                manager.source_tracks[session_id]["audio"] = echo_track
            
            # 음성 인식 시작
            echo_track.start_speech_recognition()
            
        elif track.kind == "video":
            print("📹 비디오 트랙 수신: ", track)
            echo_track = VideoEchoTrack(track)
            pc.addTrack(echo_track)
            # 원본 및 처리 트랙을 세션에 저장하여 스트리밍 서버로 전달 가능하게 함
            if manager is not None and session_id is not None:
                if session_id not in manager.source_tracks:
                    manager.source_tracks[session_id] = {}
                manager.source_tracks[session_id]["video"] = echo_track
            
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

        # 현재 송신 트랙이 없을 수 있음. 필요시 저장된 처리 트랙에 데이터채널 전달
        try:
            if manager is not None and session_id is not None:
                st = manager.source_tracks.get(session_id, {})
                for t in [st.get("audio"), st.get("video")]:
                    if t and hasattr(t, "set_data_channel"):
                        t.set_data_channel(channel)
        except Exception as e:
            print(f"DataChannel 설정 중 오류: {e}")
        

    @pc.on("icecandidate")
    async def on_icecandidate(candidate):
        """
        ICE 후보 생성 시 호출되는 이벤트 핸들러
        SimplePeer(trickle=false) 환경에서는 별도 전송하지 않습니다.
        """
        print(f"❄️ ICE candidate 생성: {candidate}")
        return

    @pc.on("connectionstatechange")
    def on_connectionstatechange():
        """
        WebRTC 연결 상태 변경 시 호출되는 이벤트 핸들러
        """
        print(f"📶 통합 서버 연결 상태: {pc.connectionState} | ICE: {pc.iceConnectionState} | Gathering: {pc.iceGatheringState}")
        if pc.connectionState == "failed":
            print("❌ WebRTC 연결 실패 - ICE 후보 확인 필요")
        elif pc.connectionState == "connected":
            print("✅ WebRTC 연결 성공!")

    return pc
