
const SimplePeer = require('simple-peer');
const wrtc = require('wrtc');
const { bindPeerEvents } = require('./bind-peer-events');
const { createDummyAudioTrack, createDummyVideoTrack } = require('./dummy-track')


// ice servers
const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
]

// 세션별로 PeerConnection 관리하기
const socketToSession = new Map();      // socket.id -> sessionId
const sessionToPeers = new Map();       // sessionId -> peer 객체
const sessionToStream = new Map();      // sessionId -> stream 객체 (플랫폼, 스트림 키 등 스트리밍 정보)


const handleSocketConnection = async (socket) => {
    console.log(`웹소켓 연결 성공: ${socket.id}`);

    // 세션 아이디 전달받음
    socket.on('set-session', (data) => {
        console.log(`set-session 이벤트 수신: ${data.sessionId}`);
        const { sessionId } = data;
        socketToSession.set(socket.id, sessionId);

        // 새로운 세션에 대한 Peer 생성
        console.log(`WebRTC Peer 생성 시작: ${sessionId}`);
        const audioTrack = createDummyAudioTrack();
        const videoTrack = createDummyVideoTrack();

        const peer = new SimplePeer({
            initiator: true,
            wrtc: wrtc,
            streams: [new wrtc.MediaStream([audioTrack, videoTrack])],
            config: { iceServers }
          });
        console.log(`WebRTC Peer 생성 완료: ${sessionId}`);

        // 세션별 Peer 저장
        sessionToPeers.set(sessionId, peer);

        // peer 이벤트 바인딩
        bindPeerEvents(peer, sessionId, socket);
    })

    // WebRTC 시그널링 처리
    socket.on('webrtc-signal', (data) => {
        console.log(`webrtc-signal 이벤트 수신: ${JSON.stringify(data).substring(0,100)}...`);

        // 세션 ID 가져오기
        const sessionId = socketToSession.get(socket.id);
        if(!sessionId){
            console.log('세션 ID 없음');
            return;
        }

        // 해당 세션의 peer 객체 가져오기
        const peer = sessionToPeers.get(sessionId);
        if(!peer){
            console.error('Peer 없음');
            return;
        }

        // 시그널 데이터 처리
        console.log(`시그널 데이터 처리 중: ${sessionId}, 타입: ${data.signal?.type}`);
        peer.signal(data.signal);

    })

    // 연결 해제 처리
    socket.on('disconnect', () => {
        // 세션 ID 가져오기
        const sessionId = socketToSession.get(socket.id);
        if(sessionId){
            const peer = sessionToPeers.get(sessionId);
            if(peer){
                peer.destroy();
                sessionToPeers.delete(sessionId);
            }
            socketToSession.delete(socket.id);
            console.log(`세션 연결 종료: ${sessionId}`);
        }
        
    })
}

module.exports = {handleSocketConnection};