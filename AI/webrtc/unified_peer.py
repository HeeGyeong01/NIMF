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

import asyncio
from aiortc import RTCPeerConnection, RTCIceServer, RTCConfiguration
from aiortc.contrib.media import MediaRelay
from unified_track import UnifiedMediaTrack, VideoEchoTrack
from ai_audio.audio_processor import AudioProcessor
from webrtc.audio_processor import AudioEchoTrack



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
        RTCIceServer(urls=["stun:stun2.l.google.com:19302"]),  # 추가 STUN 서버
    ]
    configuration = RTCConfiguration(
        iceServers=ice_servers
        # bundlePolicy와 rtcpMuxPolicy는 aiortc에서 지원하지 않음
    )
    pc = RTCPeerConnection(configuration)

    # 사전 트랜시버 추가로 초기 SDP 방향성 안정화 (브라우저 offer의 sendrecv 대응)
    try:
        pc.addTransceiver("audio", direction="sendrecv")
    except Exception as e:
        print(f"transceiver(audio) 추가 실패: {e}")
    try:
        pc.addTransceiver("video", direction="sendrecv")
    except Exception as e:
        print(f"transceiver(video) 추가 실패: {e}")

    # 통합 미디어 트랙 처리기 생성
    unified_processor = UnifiedMediaTrack()
    
    # MediaRelay 생성 (안정적인 미디어 전송을 위해)
    relay = MediaRelay()
    
    async def _cleanup_session(reason: str):
        """
        세션 리소스 정리:
        - RTCPeerConnection 종료
        - ConnectionManager의 세션 관련 맵에서 제거
        - 스트리밍 서버측 Peer 연결 종료 (가능한 경우)
        """
        try:
            print(f"🧹 cleanup 시작 (session_id={session_id}, reason={reason})")
            # 0) 트랙 정지 (먼저 정지하여 처리 루프/스레드 중단)
            try:
                # added_tracks: 서버가 생성해서 보내는 트랙들 (VideoEchoTrack, AudioProcessor 등)
                added = manager.added_tracks.get(session_id, {}) if hasattr(manager, 'added_tracks') else {}
                for kind, track in list(added.items()):
                    if track is None:
                        continue
                    try:
                        # AudioProcessor의 음성인식 종료 시도
                        if hasattr(track, 'stop_speech_recognition'):
                            track.stop_speech_recognition()
                        if hasattr(track, 'stop'):
                            track.stop()
                    except Exception as e:
                        print(f"⚠️ added_track stop 실패({kind}): {e}")

                # source_tracks: relay.subscribe로 생성된 트랙들
                src = manager.source_tracks.get(session_id, {}) if hasattr(manager, 'source_tracks') else {}
                for kind, track in list(src.items()):
                    if track is None:
                        continue
                    try:
                        if hasattr(track, 'stop'):
                            track.stop()
                    except Exception as e:
                        print(f"⚠️ source_track stop 실패({kind}): {e}")

                # PC의 sender 트랙도 방어적으로 stop
                try:
                    for sender in pc.getSenders():
                        try:
                            if sender and getattr(sender, 'track', None) and hasattr(sender.track, 'stop'):
                                sender.track.stop()
                        except Exception as e:
                            print(f"⚠️ sender.track.stop 실패: {e}")
                except Exception as e:
                    print(f"⚠️ PC sender 열람 실패: {e}")
            except Exception as e:
                print(f"⚠️ 트랙 정리 중 오류: {e}")

            # 1) PeerConnection 닫기
            try:
                await pc.close()
            except Exception as e:
                print(f"⚠️ pc.close() 중 오류: {e}")

            # 매니저 상태 정리
            try:
                if session_id in manager.peer_connections:
                    manager.peer_connections.pop(session_id, None)
                if session_id in manager.added_tracks:
                    manager.added_tracks.pop(session_id, None)
                if session_id in manager.source_tracks:
                    manager.source_tracks.pop(session_id, None)
            except Exception as e:
                print(f"⚠️ manager 상태 정리 중 오류: {e}")

            # 2) 스트리밍 서버측 리소스 정리 (있다면)
            try:
                from server.streaming_server_manager import StreamingServerManager
                ssm = StreamingServerManager.get_instance(manager)
                spc = ssm.streaming_peers.pop(session_id, None)
                if spc is not None:
                    try:
                        await spc.close()
                    except Exception as e:
                        print(f"⚠️ streaming_pc.close() 오류: {e}")
            except Exception as e:
                print(f"⚠️ 스트리밍 서버 정리 중 오류: {e}")
        except Exception as e:
            print(f"❌ cleanup 중 치명적 오류: {e}")

    async def _graceful_disconnect():
        """
        일시적인 네트워크 단절(disconnected)을 고려하여 짧게 대기 후
        여전히 끊김 상태면 세션 정리를 수행합니다.
        """
        try:
            await asyncio.sleep(3)
            if pc.connectionState in ("disconnected", "failed", "closed") or \
               getattr(pc, "iceConnectionState", None) in ("disconnected", "failed", "closed"):
                await _cleanup_session("timeout_disconnected")
        except Exception as e:
            print(f"⚠️ graceful_disconnect 중 오류: {e}")
    
    @pc.on("track")
    def on_track(track):
        """
        미디어 트랙 수신 시 호출되는 이벤트 핸들러
        
        @param {MediaStreamTrack} track - 수신된 미디어 트랙
        """
        print(f"📥 통합 서버에서 수신된 트랙: {track.kind}")
        
        if track.kind == "audio":
            # print("🎧 오디오 트랙 수신: ", track)
            echo_track = AudioProcessor(track, session_id)

            # 음성 인식 시작
            echo_track.start_speech_recognition()
            pc.addTrack(echo_track)

            # 수신된 트랙을 처리 완료한 트랙 (현재는 그대로)
            track_processed = AudioEchoTrack(track)
            # track_processed = track

            # 클라이언트와 스트리밍 서버의 트랙 분리
            client_track = relay.subscribe(track_processed)
            streaming_track = relay.subscribe(track_processed)
            
            # 트랙 저장 -> 스트리밍 서버에도 추가하기
            manager.added_tracks[session_id]['audio'] = streaming_track
            
            # 방법 3: 첫 연결 시에 만든 audio 트랜시버 가져와서 replace하기
            audio_transceiver = next(
                (t for t in pc.getTransceivers() if t.kind == "audio"), None
            )

            if audio_transceiver:
                audio_transceiver.sender.replaceTrack(client_track)
                print("🎤 오디오 트랙을 트랜시버에 설정 완료")
            
            # source_tracks에도 저장 (main.py에서 사용)
            if session_id not in manager.source_tracks:
                manager.source_tracks[session_id] = {}
            manager.source_tracks[session_id]['audio'] = client_track

            print("🎤 오디오 트랙을 직접 relay로 처리 (Echo Track 없이)")
            print(f"🔍 오디오 트랙 정보: {track} -> {track_processed}")
            
        elif track.kind == "video":
            print("📹 비디오 트랙 수신: ", track)
            echo_track = VideoEchoTrack(track)
            # echo_track = track
            pc.addTrack(echo_track)

            # 트랙 저장 -> 스트리밍 서버에도 추가하기
            manager.added_tracks[session_id]['video'] = echo_track
            
            # source_tracks에도 저장 (main.py에서 사용)
            if session_id not in manager.source_tracks:
                manager.source_tracks[session_id] = {}
            manager.source_tracks[session_id]['video'] = echo_track
            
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
        # channel.send("Hello from server")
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
            print("❌ WebRTC 연결 실패(failed) - 정리 시작")
            asyncio.create_task(_cleanup_session("pc_state:failed"))

        elif pc.connectionState == "disconnected":
            print("❌ WebRTC 연결 종료(disconnected) - 정리 시작")
            asyncio.create_task(_graceful_disconnect())

        elif pc.connectionState == "closed":
            print("❌ WebRTC 연결 종료(closed) - 정리 시작")
            asyncio.create_task(_cleanup_session("pc_state:closed"))

        elif pc.connectionState == "connected":
            print("✅ WebRTC 연결 성공!")
            
            # 송신자/수신자 정보 출력
            print(f"📤 Senders: {len(pc.getSenders())}")
            print(f"📥 Receivers: {len(pc.getReceivers())}")
            for i, transceiver in enumerate(pc.getTransceivers()):
                print(f"🔄 Transceiver {i}: {transceiver.direction} - {transceiver.kind}")

    @pc.on("iceconnectionstatechange")
    def _on_ice_conn_change():
        try:
            state = getattr(pc, "iceConnectionState", None)
            print(f"🧊 ICE connection state: {state}")
            if state in ("failed", "closed"):
                asyncio.create_task(_cleanup_session(f"ice_state:{state}"))
            elif state == "disconnected":
                asyncio.create_task(_graceful_disconnect())
        except Exception as e:
            print(f"⚠️ ICE 상태 처리 중 오류: {e}")

    return pc
