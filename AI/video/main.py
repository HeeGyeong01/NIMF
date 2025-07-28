from fastapi import FastAPI, WebSocket, Depends
from connection_manager import ConnectionManager
from video_track import VideoEchoTrack
import json
from aiortc import RTCPeerConnection, RTCSessionDescription, RTCIceCandidate, RTCIceServer, RTCConfiguration

app = FastAPI(title="FastAPI Video Server", version="1.0.0")


def get_connection_manager():
    return ConnectionManager()  

def create_peer_connection():
    # 올바른 STUN 서버 설정
    ice_servers = [
        RTCIceServer(urls=["stun:stun.l.google.com:19302"]),
        RTCIceServer(urls=["stun:stun1.l.google.com:19302"])
    ]
    configuration = RTCConfiguration(iceServers=ice_servers)
    return RTCPeerConnection(configuration)
    


@app.get("/")
async def root():
    return {"message": "FastAPI : video 서버 실행중"}





@app.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket, 
    manager: ConnectionManager = Depends(get_connection_manager)
):
    await manager.connect(websocket)
    session_id = None

    try:
        while True:
            data = await websocket.receive_text()
            

            try:
                message_data = json.loads(data)

                # 세션 ID 저장
                if message_data.get('type') == 'session_id':
                    session_id = message_data.get('sessionId')
                    if session_id:
                        manager.peer_connections[session_id] = None
                        print(f"📝 세션 ID 설정: {session_id}")
                    continue

                # WebRTC offer 처리
                elif message_data.get('type') == 'webrtc_offer':
                    print(f"📥 WebRTC offer 수신: {message_data.get('sessionId')}")

                    # 기존에 전달받은 세션 아이디와 비교
                    session_id = message_data.get('sessionId')

                    # 등록되지 않은 세션 아이디라면 
                    if session_id not in manager.peer_connections:
                       print(f"⚠️ 등록되지 않은 세션: {session_id}")
                       continue 

                    # 등록되었으나 이미 연결이 완료된 세션 아이디라면 
                    if manager.peer_connections.get(session_id) is not None:
                        print(f"⚠️ 이미 연결된 세션: {session_id}")
                        continue
                    
                    # sessionId 유효성 검사
                    if not session_id or not isinstance(session_id, str):
                        print(f"❌ 유효하지 않은 sessionId: {session_id}")
                        continue
                    
                    # RTCSessionDescription 객체 생성
                    offer = RTCSessionDescription(
                        sdp=message_data['offer']['sdp'],
                        type=message_data['offer']['type']
                    )
                    
                    
                    # RTCPeerConnection 생성
                    pc = create_peer_connection()
                    
                    # 연결 상태 모니터링
                    @pc.on('connectionstatechange')
                    async def on_connectionstatechange():
                        print(f"🔗 연결 상태 변경: {session_id} - {pc.connectionState}")
                        if pc.connectionState == "connected":
                            print(f"✅ WebRTC 연결 완료: {session_id}")
                        elif pc.connectionState == "failed":
                            print(f"❌ WebRTC 연결 실패: {session_id}")
                    
                    # ICE 연결 상태 모니터링
                    @pc.on('iceconnectionstatechange')
                    async def on_iceconnectionstatechange():
                        print(f"🧊 ICE 연결 상태 변경: {session_id} - {pc.iceConnectionState}")
                        if pc.iceConnectionState == "connected":
                            print(f"✅ ICE 연결 완료: {session_id}")
                        elif pc.iceConnectionState == "failed":
                            print(f"❌ ICE 연결 실패: {session_id}")
                    
                    # ICE gathering 상태 모니터링
                    @pc.on('icegatheringstatechange')
                    async def on_icegatheringstatechange():
                        print(f"🧊 ICE 수집 상태 변경: {session_id} - {pc.iceGatheringState}")
                    
                    manager.peer_connections[session_id] = pc
                    
                    
                    
                    # 비디오 에코 트랙 생성
                    video_echo_track = VideoEchoTrack(None)  # 나중에 실제 트랙으로 교체
                    pc.addTrack(video_echo_track)
                    
                    # 비디오 트랙 수신 및 에코 처리
                    @pc.on('track')
                    async def on_track(track):
                        # print(f"📹 트랙 수신: {track.kind}")
                        # print(f"📹 트랙 정보: {track.id}, {track.kind}")
                        # print(f"📹 트랙 상태: {track.readyState}")
                        
                        if track.kind == "video":
                            print(f"📹 비디오 트랙 수신 시작: {session_id}")
                            
                            # 에코 트랙 업데이트
                            video_echo_track.track = track
                            print(f"📹 에코 트랙 업데이트 완료: {session_id}")
                            
                            print(f"✅ 비디오 에코 설정 완료: {session_id}")
                            
                        else:
                            print(f"📹 오디오 트랙 수신: {session_id}")
                    
                    # offer 설정
                    await pc.setRemoteDescription(offer)
                    
                    # answer 생성
                    answer = await pc.createAnswer()
                    await pc.setLocalDescription(answer)
                    
                    # answer 전송
                    response = {
                        "type": "webrtc_answer",
                        "sessionId": session_id,
                        "answer": {
                            "sdp": answer.sdp,
                            "type": answer.type
                        }
                    }
                    
                    await websocket.send_text(json.dumps(response))
                    print(f"📤 WebRTC answer 전송: {session_id}")

                # ICE candidate 처리
                elif message_data.get('type') == 'ice_candidate':
                    session_id = message_data.get('sessionId')
                    candidate_data = message_data.get('candidate')
                    
                    # sessionId 유효성 검사
                    if not session_id or not isinstance(session_id, str):
                        print(f"❌ 유효하지 않은 sessionId: {session_id}")
                        continue
                    
                    if session_id in manager.peer_connections:
                        pc = manager.peer_connections[session_id]
                        
                        # candidate 문자열 파싱
                        candidate_str = candidate_data.get('candidate')
                        if candidate_str and candidate_str.startswith('candidate:'):
                            # candidate:3229764045 1 udp 2122129151 70.12.246.163 64639 typ host generation 0 ufrag j7hX network-id 3 network-cost 10
                            parts = candidate_str.split()
                            if len(parts) >= 8:
                                foundation = parts[0].split(':')[1]  # 3229764045
                                component = parts[1]  # 1
                                protocol = parts[2]  # udp
                                priority = parts[3]  # 2122129151
                                ip = parts[4]  # 70.12.246.163
                                port = parts[5]  # 64639
                                typ = parts[7]  # host (parts[6]은 "typ")
                                
                                candidate = RTCIceCandidate(
                                    component=int(component),
                                    foundation=foundation,
                                    ip=ip,
                                    port=int(port),
                                    priority=int(priority),
                                    protocol=protocol,
                                    type=typ,
                                    sdpMLineIndex=candidate_data.get('sdpMLineIndex'),
                                    sdpMid=candidate_data.get('sdpMid')
                                )
                                
                                await pc.addIceCandidate(candidate)
                                print(f"🧊 ICE candidate 추가: {session_id}")
                            else:
                                print(f"❌ ICE candidate 파싱 실패: 잘못된 형식 - {candidate_str}")
                        else:
                            print(f"❌ ICE candidate 파싱 실패: candidate 문자열이 없음")
                
                # WebRTC 연결 완료 알림
                elif message_data.get('type') == 'webrtc_connected':
                    session_id = message_data.get('sessionId')
                    
                    # sessionId 유효성 검사
                    if not session_id or not isinstance(session_id, str):
                        print(f"❌ 유효하지 않은 sessionId: {session_id}")
                        continue
                    
                    print(f"🔗 WebRTC 연결 완료: {session_id}")
                    
                    # 연결 완료 메시지 전송
                    response = {
                        "type": "webrtc_connected",
                        "sessionId": session_id,
                        "message": "WebRTC 연결이 완료되었습니다."
                    }
                    
                    await websocket.send_text(json.dumps(response))

            except Exception as e:
                print(f"❌ 에러 발생: {e}")
                manager.disconnect(websocket)


    except Exception as e:
        print(f"❌ 에러 발생: {e}")
        
    finally:
        # WebRTC 연결 해제 처리
        if session_id and session_id in manager.peer_connections:
            pc = manager.peer_connections[session_id]
            if pc:
                try:
                    await pc.close()
                except:
                    pass
            del manager.peer_connections[session_id]
        
        manager.disconnect(websocket)





if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000) 