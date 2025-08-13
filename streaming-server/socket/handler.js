const wrtc = require('wrtc');
const { bindPeerEvents } = require('./bind-peer-events');
const { sessionToPeers, sessionToStream, ensureSession } = require('./session-store');

// ICE 서버
const iceServers = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

// 소켓 ↔ 세션 매핑
const socketToSession = new Map(); // socket.id -> sessionId

const handleSocketConnection = async (socket) => {
  console.log(`웹소켓 연결 성공: ${socket.id}`);

  // 1) 세션 지정(클라가 signaling용 소켓 연결 시 호출)
  socket.on('set-session', async (data = {}) => {
    const { sessionId } = data;
    if (!sessionId) {
      console.warn('set-session: sessionId 없음');
      return;
    }
    console.log(`set-session 이벤트 수신: ${sessionId}`);
    socketToSession.set(socket.id, sessionId);

    // 기존 Peer가 살아 있으면 재사용(중복 생성 방지)
    const existingPeer = sessionToPeers.get(sessionId);
    const stillAlive =
      existingPeer &&
      !['closed', 'failed'].includes(existingPeer.connectionState || '') &&
      !['closed', 'failed'].includes(existingPeer.iceConnectionState || '');

    if (stillAlive) {
      console.log(`🔁 기존 Peer 존재 → 재사용: ${sessionId} (offer 재생성은 생략)`);
      // 필요하다면 여기서 재협상 트리거 가능
      return;
    }

    // 2) 새 Peer 생성
    console.log(`WebRTC PeerConnection 생성 시작: ${sessionId}`);
    const peer = new wrtc.RTCPeerConnection({
      iceServers,
      sdpSemantics: 'unified-plan',
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    });
    console.log(`WebRTC PeerConnection 생성 완료: ${sessionId}`);

    // 세션/Peer 저장
    sessionToPeers.set(sessionId, peer);
    ensureSession(sessionId); // 스트림 엔트리 확보

    // 이벤트 바인딩
    bindPeerEvents(peer, sessionId, socket);

    // 3) 트랜시버 추가 (서버는 수신 전용)
    console.log(`트랜시버 추가: ${sessionId}`);
    peer.addTransceiver('video', { direction: 'recvonly' });
    peer.addTransceiver('audio', { direction: 'recvonly' });

    // 4) Offer 생성 → 클라로 전송
    try {
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      console.log(`Offer 생성 및 전송(AV 포함): ${sessionId}`);
      socket.emit('webrtc-signal', {
        sessionId,
        signal: { type: 'offer', sdp: offer.sdp },
      });
    } catch (err) {
      console.error(`Offer 생성 실패(${sessionId}):`, err);
    }
  });

  // 5) 클라 → 서버: 시그널 수신(answer/ice)
  socket.on('webrtc-signal', (data = {}) => {
    const sessionId = socketToSession.get(socket.id);
    if (!sessionId) {
      console.log('webrtc-signal: 세션 ID 없음');
      return;
    }
    const peer = sessionToPeers.get(sessionId);
    if (!peer) {
      console.error('webrtc-signal: Peer 없음');
      return;
    }

    const type = data.signal?.type;
    console.log(`시그널 처리 중[${sessionId}] 타입=${type}`);

    try {
      if (type === 'answer') {
        const desc = new wrtc.RTCSessionDescription(data.signal);
        peer.setRemoteDescription(desc);
      } else if (type === 'ice') {
        const candidate = new wrtc.RTCIceCandidate(data.signal.candidate);
        peer.addIceCandidate(candidate);
      }
    } catch (e) {
      console.error(`시그널 처리 에러[${sessionId}]:`, e);
    }
  });

  // 6) 소켓 연결 해제
  socket.on('disconnect', () => {
    const sessionId = socketToSession.get(socket.id);
    if (!sessionId) return;

    const peer = sessionToPeers.get(sessionId);
    const streamInfo = sessionToStream.get(sessionId);

    // 💡 소켓은 시그널링 용도일 뿐 → Peer가 살아 있으면 절대 정리하지 않음
    const conn = (peer && (peer.connectionState || peer.iceConnectionState)) || 'unknown';
    const shouldKeep =
      peer &&
      !['closed', 'failed'].includes(peer.connectionState || '') &&
      !['closed', 'failed'].includes(peer.iceConnectionState || '');

    if (shouldKeep) {
      console.log(`소켓 종료되었지만 Peer는 살아있음(keep): ${sessionId}, state=${conn}`);
      // 매핑만 제거
      socketToSession.delete(socket.id);
      return;
    }

    // 여기까지 왔다는 건 Peer가 없거나 이미 종료된 상태 → 세션 정리
    console.log(`세션 정리 시작(소켓 종료 & Peer dead): ${sessionId}, state=${conn}`);

    try {
      if (peer) {
        try {
          peer.close();
        } catch {}
        sessionToPeers.delete(sessionId);
      }
      if (streamInfo?.ffmpegProcess) {
        try {
          streamInfo.ffmpegProcess.kill('SIGINT');
        } catch {}
      }
      sessionToStream.delete(sessionId);
    } finally {
      socketToSession.delete(socket.id);
      console.log(`세션 정리 완료: ${sessionId}`);
    }
  });
};

module.exports = {
  handleSocketConnection,
  sessionToPeers,
  sessionToStream,
};
