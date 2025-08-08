
const { handleStream } = require('./stream-handler');


const bindPeerEvents = (peer, sessionId, socket) => {
    console.log(`Peer 이벤트 바인딩 시작: ${sessionId}`);

    // 연결 완료 이벤트
    peer.on('connect', () => {
        console.log(`WebRTC 연결 완료: ${sessionId}`);
    });

    // 시그널 데이터 전송 이벤트
    peer.on('signal', (signal) => {
        console.log(`시그널 데이터 전송: ${sessionId}, 타입: ${signal.type}`);
        socket.emit('webrtc-signal', {
            sessionId,
            signal
        });
    });

    // 스트림 데이터 수신
    peer.on('stream', (stream) => {
        console.log(`스트림 수신: ${sessionId}`);
        
        // 여기서 FFmpeg로 스트림 처리
        handleStream(stream, sessionId);
    })

    // 트랙 수신
    peer.on('track', (track, stream) => {
        console.log(`📹 트랙 수신: ${sessionId}, 종류: ${track.kind}, ID: ${track.id}`);
        
        if (track.kind === 'video') {
            console.log(`🎥 비디오 트랙 활성화: ${sessionId}, 상태: ${track.readyState}`);
            
            // 트랙 종료 이벤트
            track.onended = () => {
                console.log(`❌ 비디오 트랙 종료: ${sessionId}`);
            };
        } else if (track.kind === 'audio') {
            console.log(`🎥 오디오 트랙 활성화: ${sessionId}, 상태: ${track.readyState}`);
            
            // 트랙 종료 이벤트
            track.onended = () => {
                console.log(`❌ 오디오 트랙 종료: ${sessionId}`);
            };
        }
    })

    // 에러 처리
    peer.on('error', (err) => {
        console.error(`Peer 에러: (${sessionId}): ${err}`);
    })

    // 완료 로깅
    console.log(`Peer 이벤트 바인딩 완료: ${sessionId}`);
}


module.exports = { bindPeerEvents };