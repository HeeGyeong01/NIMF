// WebRTC 및 WebSocket 시그널링 클라이언트
const SIGNAL_SERVER_URL = 'ws://localhost:8000/ws';
const ROLE = 'client';
const CLIENT_ID = 'client_' + Math.random().toString(36).substr(2, 9);
const SERVER_ID = 'server'; // FastAPI 서버의 ID (고정)

let localStream, peerConnection, ws;

const localVideo = document.getElementById('localVideo');
const remoteVideo = document.getElementById('remoteVideo');
const startBtn = document.getElementById('startBtn');
const localFpsSpan = document.getElementById('localFps');
const remoteFpsSpan = document.getElementById('remoteFps');

// FPS 측정 변수
let localFrameCount = 0;
let remoteFrameCount = 0;
let lastLocalTime = 0;
let lastRemoteTime = 0;

startBtn.onclick = async () => {
  startBtn.disabled = true;
  await start();
};

async function start() {
  await setupWebSocket();
  await startLocalStream();
  await setupPeerConnection();
  await createAndSendOffer();
  startFpsMonitoring();
}

function setupWebSocket() {
  return new Promise((resolve, reject) => {
    ws = new WebSocket(SIGNAL_SERVER_URL);
    ws.onopen = () => {
      console.log('WebSocket connected');
      ws.send(JSON.stringify({ type: 'register', role: ROLE, id: CLIENT_ID }));
      resolve();
    };
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('Received:', data);
      if (data.type === 'signal') {
        handleSignal(data);
      }
    };
    ws.onerror = reject;
  });
}

async function startLocalStream() {
  // 영상 품질 최적화 설정
  const constraints = {
    video: {
      width: { ideal: 640, max: 1280 },
      height: { ideal: 480, max: 720 },
      frameRate: { ideal: 30, max: 60 }
    },
    audio: false
  };
  
  localStream = await navigator.mediaDevices.getUserMedia(constraints);
  localVideo.srcObject = localStream;
  
  // 로컬 스트림 정보 출력
  const videoTrack = localStream.getVideoTracks()[0];
  const settings = videoTrack.getSettings();
  console.log('로컬 비디오 설정:', settings);
  console.log('로컬 비디오 제약조건:', videoTrack.getConstraints());
}

function setupPeerConnection() {
  peerConnection = new RTCPeerConnection();
  
  // ICE 후보가 발견되면 시그널링 서버로 전송
  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      console.log('ICE 후보 발견:', event.candidate);
      sendSignal({ candidate: event.candidate });
    }
  };
  
  // 연결 상태 모니터링
  peerConnection.onconnectionstatechange = () => {
    console.log('연결 상태 변경:', peerConnection.connectionState);
  };
  
  peerConnection.oniceconnectionstatechange = () => {
    console.log('ICE 연결 상태 변경:', peerConnection.iceConnectionState);
  };
  
  // 서버에서 처리된 영상을 받으면 remoteVideo에 표시
  peerConnection.ontrack = (event) => {
    console.log('트랙 수신됨:', event.track.kind, event.track.id);
    console.log('트랙 설정:', event.track.getSettings());
    remoteVideo.srcObject = event.streams[0];
    
    // 트랙 이벤트 모니터링
    event.track.onended = () => console.log('트랙 종료됨');
    event.track.onmute = () => console.log('트랙 음소거됨');
    event.track.onunmute = () => console.log('트랙 음소거 해제됨');
  };
  
  // 웹캠 트랙을 서버로 전송
  localStream.getTracks().forEach(track => {
    console.log('트랙 추가:', track.kind, track.id);
    peerConnection.addTrack(track, localStream);
  });
}

async function createAndSendOffer() {
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);
  console.log('Offer 생성 및 전송:', offer.type);
  sendSignal({ sdp: offer });
}

function sendSignal(payload) {
  ws.send(JSON.stringify({
    type: 'signal',
    target: SERVER_ID,
    payload
  }));
}

async function handleSignal(data) {
  const payload = data.payload;
  if (payload.sdp) {
    console.log('SDP 수신:', payload.sdp.type);
    await peerConnection.setRemoteDescription(new RTCSessionDescription(payload.sdp));
    if (payload.sdp.type === 'offer') {
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      sendSignal({ sdp: answer });
    }
  } else if (payload.candidate) {
    console.log('ICE 후보 수신');
    await peerConnection.addIceCandidate(new RTCIceCandidate(payload.candidate));
  }
}

// FPS 측정 함수
function startFpsMonitoring() {
  // 로컬 영상 FPS 측정
  localVideo.addEventListener('play', () => {
    requestAnimationFrame(measureLocalFps);
  });
  
  // 원격 영상 FPS 측정
  remoteVideo.addEventListener('play', () => {
    requestAnimationFrame(measureRemoteFps);
  });
}

function measureLocalFps() {
  const now = performance.now();
  localFrameCount++;
  
  if (now - lastLocalTime >= 1000) { // 1초마다 업데이트
    const fps = Math.round(localFrameCount * 1000 / (now - lastLocalTime));
    localFpsSpan.textContent = fps;
    console.log('로컬 FPS:', fps);
    localFrameCount = 0;
    lastLocalTime = now;
  }
  
  if (localVideo.readyState >= 2) { // HAVE_CURRENT_DATA
    requestAnimationFrame(measureLocalFps);
  }
}

function measureRemoteFps() {
  const now = performance.now();
  remoteFrameCount++;
  
  if (now - lastRemoteTime >= 1000) { // 1초마다 업데이트
    const fps = Math.round(remoteFrameCount * 1000 / (now - lastRemoteTime));
    remoteFpsSpan.textContent = fps;
    console.log('원격 FPS:', fps);
    remoteFrameCount = 0;
    lastRemoteTime = now;
  }
  
  if (remoteVideo.readyState >= 2) { // HAVE_CURRENT_DATA
    requestAnimationFrame(measureRemoteFps);
  }
} 