// signalingHandler.js

const wrtc = require('wrtc');
const { startRtmpStreaming } = require('../routes/stream'); // RTMP 송출 로직
const {setMediaStream} = require('./webRTCState');
const state = require('./webRTCState'); // peer, stream 상태 저장

/**
 * FE → Streaming 서버로 signaling 메시지 수신 시 처리
 * @param {WebSocket} ws - FE에서 연결된 WebSocket
 * @param {string} sessionId - 연결 식별자 (방 개념)
 * @param {object} signal - signaling 메시지 (offer, candidate 등)
 */
// signalingHandler.js
function handleSignal(ws, sessionId, signal) {
  const pc = getOrCreatePeerConnection(sessionId);
    peerConnection.ontrack = (event) => {
        const stream = event.streams[0];
        setMediaStream(sessionId, stream);
        console.log(`📡 [${sessionId}] 스트림 수신 완료`);
    };
  if (signal.type === "offer") {
    pc.setRemoteDescription(new wrtc.RTCSessionDescription(signal))
      .then(() => pc.createAnswer())
      .then((answer) => {
        pc.setLocalDescription(answer);
        ws.send(JSON.stringify(answer));
      });
  } else if (signal.candidate) {
    pc.addIceCandidate(new wrtc.RTCIceCandidate(signal));
  }
}

module.exports = {
  handleSignal,
};
