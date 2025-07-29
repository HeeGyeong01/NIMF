import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))
from modules.connection_manager import ConnectionManager
from fastapi import FastAPI, WebSocket, Depends
from audio_track import AudioEchoTrack
import json
from aiortc import RTCPeerConnection, RTCSessionDescription, RTCIceCandidate, RTCIceServer, RTCConfiguration


app = FastAPI(title="FastAPI Audio Server", version="1.0.0")


def get_connection_manager():
    return ConnectionManager()


def create_peer_connection(websocket):
    ice_servers = [
        RTCIceServer(urls=["stun:stun.l.google.com:19302"]),
        RTCIceServer(urls=["stun:stun1.l.google.com:19302"])
    ]
    configuration = RTCConfiguration(iceServers=ice_servers)
    pc = RTCPeerConnection(configuration)

    @pc.on("track")
    def on_track(track):
        print(f"🎧 수신된 트랙: {track.kind}")
        if track.kind == "audio":
            print("오디오 트랙 수신: ", track)
            echo_track = AudioEchoTrack(track)
            pc.addTrack(echo_track)
        elif track.kind == "video":
            print("🚨 오디오 서버인데 video track이 왔습니다. 무시합니다.")

    @pc.on("icecandidate")
    async def on_icecandidate(candidate):
        print(f"ice candidate 생성: {candidate}")
        if candidate:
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
        print(f"📶 연결 상태: {pc.connectionState}")
    return pc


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

                if data['type'] == 'session_id':
                    session_id = data['sessionId']
                    if session_id:
                        manager.peer_connections[session_id] = None
                        print(f"📝 세션 ID 설정: {session_id}")
                    continue

                elif data['type'] == 'webrtc':
                    session_id = data['sessionId']
                    if data['signal']['type'] == 'offer':
                        if session_id not in manager.peer_connections:
                            continue

                        pc = create_peer_connection(websocket)
                        manager.peer_connections[session_id] = pc

                        print("📡 오디오 offer 수신 → answer 생성")
                        desc = RTCSessionDescription(
                            sdp=data["signal"]["sdp"],
                            type=data["signal"]["type"]
                        )
                        await pc.setRemoteDescription(desc)

                        answer = await pc.createAnswer()
                        await pc.setLocalDescription(answer)

                        await websocket.send_text(json.dumps({
                            "target": "audio",
                            "signal": {
                                "type": pc.localDescription.type,
                                "sdp": pc.localDescription.sdp
                            }
                        }))

                    elif data["signal"]["type"] == "ice":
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
                print(f"❌ 내부 처리 에러: {e}")
                manager.disconnect(websocket)

    except Exception as e:
        print(f"❌ WebSocket 종료 에러: {e}")

    # finally:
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
    uvicorn.run(app, host="0.0.0.0", port=8001) 
