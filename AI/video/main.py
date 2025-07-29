import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from modules.connection_manager import ConnectionManager
from fastapi import FastAPI, WebSocket, Depends
from video_track import VideoEchoTrack
import json
from aiortc import RTCPeerConnection, RTCSessionDescription, RTCIceCandidate, RTCIceServer, RTCConfiguration



app = FastAPI(title="FastAPI Video Server", version="1.0.0")


def get_connection_manager():
    return ConnectionManager()  

def create_peer_connection(websocket):
    # 올바른 STUN 서버 설정
    ice_servers = [
        RTCIceServer(urls=["stun:stun.l.google.com:19302"]),
        RTCIceServer(urls=["stun:stun1.l.google.com:19302"])
    ]
    configuration = RTCConfiguration(iceServers=ice_servers)

    pc = RTCPeerConnection(configuration)

    @pc.on("track")
    def on_track(track):
        print(f"📥 수신된 트랙: {track.kind}")
        if track.kind == "video":
            # 실제로 저장하거나 처리하려면 MediaRecorder 사용 가능
            print("비디오 트랙 수신: ", track)
            echo_track = VideoEchoTrack(track)
            pc.addTrack(echo_track)  # 다시 연결된 클라이언트에게 전달
        elif track.kind == "audio":
            print("🚨 영상 서버인데 audio track이 왔습니다. 무시합니다.")

    # ICE candidate 생성 시 websocket으로 전송
    @pc.on("icecandidate")
    async def on_icecandidate(candidate):
        print(f"ice candidate 생성: {candidate}")
        if candidate:
            await websocket.send_text(json.dumps({
                "type": "webrtc",
                "target": "video",
                "signal": {
                    "type": "ice",
                    "candidate": candidate.to_sdp(),
                    "sdpMid": candidate.sdpMid,
                    "sdpMLineIndex": candidate.sdpMLineIndex
                }
            }))

    @pc.on("connectionstatechange")
    def on_connectionstatechange():
        print(f"📶 연결 상태: {pc.connectionState}")

            
    return  pc
    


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
            message = await websocket.receive_text()
            
            try:
                data = json.loads(message)

                # 세션 ID 저장
                if data['type'] == 'session_id':
                    session_id = data['sessionId']
                    if session_id:
                        manager.peer_connections[session_id] = None
                        print(f"📝 세션 ID 설정: {session_id}")
                    continue

                # WebRTC offer 처리
                elif data['type'] == 'webrtc':
                    session_id = data['sessionId']
                    
                    if data['signal']['type'] == "offer":

                        if session_id not in manager.peer_connections:
                            # 등록된 적 없는 세션 아이디임
                            continue

                        # RTCPeerConnection 생성
                        pc = create_peer_connection(websocket)
                        manager.peer_connections[session_id] = pc

                        print("📡 offer 수신 → answer 생성")
                        desc = RTCSessionDescription(
                            sdp=data["signal"]["sdp"],
                            type=data["signal"]["type"]
                        )
                        await pc.setRemoteDescription(desc)

                        # answer 생성 및 전송
                        answer = await pc.createAnswer()
                        await pc.setLocalDescription(answer)

                        await websocket.send_text(json.dumps({
                            "target": "video",
                            "signal": {
                                "type": pc.localDescription.type,
                                "sdp": pc.localDescription.sdp
                            }
                        }))

                    elif data["signal"]["type"] == "ice":
                        session_id = data['sessionId']
                        pc = manager.peer_connections[session_id]

                        candidate = data["signal"]["candidate"]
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
                    

            except Exception as e:
                print(f"❌ 에러 발생: {e}")
                manager.disconnect(websocket)


    except Exception as e:
        print(f"❌ 에러 발생: {e}")
        
    # finally:
    #     # WebRTC 연결 해제 처리
    #     if session_id and session_id in manager.peer_connections:
    #         pc = manager.peer_connections[session_id]
    #         if pc:
    #             try:
    #                 await pc.close()
    #             except:
    #                 pass
    #         del manager.peer_connections[session_id]
        
    #     manager.disconnect(websocket)





if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000) 