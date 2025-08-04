import SimplePeer from 'simple-peer';
import { io } from 'socket.io-client';
import { log } from '@/lib/logger';
import { useWebrtcStore } from '@/stores/webrtcStore';

// SimplePeer 사용 가능 여부 확인
const isSimplePeerAvailable = () => {
  return typeof SimplePeer === 'function' && SimplePeer.prototype;
};

async function connect(token) {
    const { socket, setSocket, setSessionId, setLocalStream } = useWebrtcStore.getState();
    
    // 이미 연결된 소켓은 연결 해제하기
    if (socket) {
        socket.disconnect();
    }

    log('🔌 웹소켓 연결 시도...', 'info');
    
    // 시그널링 서버에 웹소켓 연결
    const newSocket = io("http://localhost:3000", {
        query: { 
            token, 
        }
    });
    
    // 스토어에 소켓 저장
    setSocket(newSocket);
    
    // 연결 성공 이벤트
    newSocket.on('connect', () => {
        log('✅ 웹소켓 연결 성공!', 'success');
        log(`Socket ID: ${newSocket.id}`, 'info');
    });
    
    // 연결 실패 이벤트
    newSocket.on('connect_error', (error) => {
        log(`❌ 웹소켓 연결 실패: ${error.message}`, 'error');
    });
    
    // 연결 해제 이벤트
    newSocket.on('disconnect', (reason) => {
        log(`🔌 웹소켓 연결 해제: ${reason}`, 'info');
    });

    newSocket.on("start-webrtc", () => {
        log("📡 시그널링 서버로부터 연결 지시 수신", 'info');
    
        // 브라우저 호환성 체크
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            log("❌ 이 브라우저는 getUserMedia를 지원하지 않습니다.", 'error');
            return;
        }
        
        // 카메라 권한 요청
        navigator.mediaDevices.getUserMedia({ 
            video: { 
                width: { ideal: 1280 },
                height: { ideal: 720 },
                frameRate: { ideal: 30 }
            }, 
            audio: true 
        }).then(stream => {
            // 스토어에 로컬 스트림 저장
            setLocalStream(stream);
            
            // 트랙 분리
            const videoTrack = stream.getVideoTracks()[0];
            const audioTrack = stream.getAudioTracks()[0];
          
            if (videoTrack && audioTrack) {
                // 각각 단일 트랙으로 구성된 stream 생성
                const videoStream = new MediaStream([videoTrack]);
                const audioStream = new MediaStream([audioTrack]);
              
                // 각각의 peer에 전달
                log(`peer 생성 시작`, 'info');
                log(`videoStream ID: ${videoStream.id}, Active: ${videoStream.active}`, 'info');
                log(`audioStream ID: ${audioStream.id}, Active: ${audioStream.active}`, 'info');
                log(`videoTrack: ${videoTrack.label || 'Unknown'}`, 'info');
                log(`audioTrack: ${audioTrack.label || 'Unknown'}`, 'info');
                createPeer('video', videoStream);
                createPeer('audio', audioStream);
            } else {
                log("❌ 비디오 또는 오디오 트랙을 찾을 수 없습니다.", 'error');
            }
        }).catch(error => {
            log(`❌ 웹캠 접근 실패: ${error.message}`, 'error');
            console.error('getUserMedia 에러 상세:', error);
        });
    });
    
    // 세션 생성 이벤트
    newSocket.on('session_created', data => {
        setSessionId(data.sessionId);
        log(`🔌 세션 생성됨: ${data.sessionId}`, 'info');
    });
    
    // AI 서버로부터 시그널 수신
    newSocket.on('signal-from-ai', ({ target, signal }) => {
        const { peers } = useWebrtcStore.getState();
        if (peers[target]) {
            peers[target].signal(signal);
        } else {
            console.warn(`⚠️ unknown peer target: ${target}`);
        }
    });
}

function disconnect() {
    log('🔘 연결 해제 버튼 클릭됨', 'info');
    
    const { socket, peers, localStream, setSocket, setLocalStream, setPeers, clearStreams } = useWebrtcStore.getState();
    
    if (socket) {
        socket.disconnect();
        setSocket(null);
    }
    
    Object.values(peers).forEach(peer => peer.destroy());
    setPeers({});
    
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        setLocalStream(null);
    }
    
    clearStreams();
    log("🔌 연결 해제 완료", "info");
}

function createPeer(target, stream) {
    log(`peer 생성 시작: ${target}`, 'info');
    
    // SimplePeer 사용 가능 여부 확인
    if (!isSimplePeerAvailable()) {
        log(`❌ SimplePeer를 사용할 수 없습니다.`, 'error');
        console.error('SimplePeer:', SimplePeer);
        return;
    }
    
    try {
        const peer = new SimplePeer({ 
            initiator: true, 
            trickle: false, 
            stream 
        });
        log(`peer 생성 완료: ${target}`, 'success');
        
        // 스토어에서 현재 peers 가져와서 새 peer 추가
        const { peers, setPeers, setRemoteStream, setRemoteAudioStream } = useWebrtcStore.getState();
        const newPeers = { ...peers, [target]: peer };
        setPeers(newPeers);
        log(`setPeers 완료: ${target}`, 'info');
      
        peer.on('signal', data => {
            const { socket, sessionId } = useWebrtcStore.getState();
            if (socket && sessionId) {
                socket.emit('signal-to-ai', { 
                    sessionId,
                    target, 
                    signal: data 
                });
            }
        }); 
        
        peer.on('stream', remoteStream => {
            // AI 서버에서 보내는 스트림을 원격 비디오에 표시
            if (target === 'video') {
                setRemoteStream(remoteStream);
                log('📺 원격 비디오 스트림을 연결했습니다', 'success');
            } else if (target === 'audio') {
                setRemoteAudioStream(remoteStream); // 오디오 스트림 저장
                log('🎵 원격 오디오 스트림을 연결했습니다', 'success');
            }
        });

        peer.on('connect', () => {
            console.log(`✅ ${target} peer 연결 완료`);
            const { socket } = useWebrtcStore.getState();
            if (socket) {
                socket.emit('peer-connected', { target });
            }
        });
        
        peer.on('error', (error) => {
            log(`❌ ${target} peer 에러: ${error.message}`, 'error');
            console.error(`${target} peer 에러:`, error);
        });
        
    } catch (error) {
        log(`❌ peer 생성 실패: ${target} - ${error.message}`, 'error');
        console.error('peer 생성 에러:', error);
    }
}

// 함수들을 외부로 export
export {
    connect,
    disconnect,
    createPeer,
};

  