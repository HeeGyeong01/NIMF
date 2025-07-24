const jwt = require('jsonwebtoken');
const WebSocket = require('ws');
require('dotenv').config();

const LiveSession = require('../models/LiveSession');
const WebRTCManager = require('./WebRTCManager');


// JWT 시크릿 키를 환경변수에서 가져오기
const JWT_SECRET = process.env.JWT_SECRET;

// 변수 선언 (전역 변수 제거)


// 소켓 연결 이벤트 핸들러
const handleConnection = (io) => {
  io.on('connection', async (socket) => {
    console.log('클라이언트가 연결되었습니다:', socket.id);
    
    // 소켓별 변수 선언
    let sessionId = null;
    let videoServerSocket = null;
    let videoWebRTCManager = null;
    
    // 연결 시 전달받은 토큰
    const token = socket.handshake.query.token;
    
    if (token) {
      try {
        
        // JWT 토큰 검증
        const decoded = jwt.verify(token, JWT_SECRET);
        console.log('✅소켓 연결 - 인증 성공:', decoded); // decoded : 유저 정보

        // 세션 생성 및 DB 저장
        const newSession = new LiveSession({
          userId : decoded.userId,
          sessionId : `session_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
        });

        const savedSession = await newSession.save();
        sessionId = savedSession.sessionId;
        console.log("saved sessionId : ", sessionId);


        // fastapi(영상, 음성)서버에 웹소켓 요청
        videoServerSocket = new WebSocket('ws://localhost:8000/ws');
        videoServerSocket.on('open', () => {
          console.log('✅ FastAPI 서버에 연결됨');

          // 연결 후 세션 정보 전송
          videoServerSocket.send(JSON.stringify({
            type: 'session_id',
            sessionId: sessionId,
            message: `새로운 세션 생성: ${sessionId}`,
          }));
        });
        
        videoServerSocket.on('close', () => {
          console.log('�� FastAPI 연결 해제됨');
        });


        // 클라이언트, 음성/영상 서버에 세션 아이디 전송
        socket.emit('session_created', {
          sessionId: sessionId,
          message: `세션이 생성되었습니다: ${sessionId}`,
        });



        // 음성/영상 서버에 방송 설정 정보 전송 => 일단 보류


        // WebRTC 관련 이벤트 리스너 등록
        // WebRTCManager 초기화
        videoWebRTCManager = new WebRTCManager();
        videoWebRTCManager.initialize(socket, sessionId, videoServerSocket);
        // 1. socket이 offer 수신
        socket.on('webrtc_offer', (data) => {
          console.log('�� 클라이언트 offer 수신');

          // videoServerSocket에 offer 전달
          videoWebRTCManager.handleClientOffer(data.offer);
        });

        // 2. videoServerSocket이 answer 수신
        videoServerSocket.on('message', (data) => {
          console.log('📨 FastAPI로부터 메시지 수신');
          
          try {
            const message = JSON.parse(data.toString());
            // socket에 answer 전달
            videoWebRTCManager.handleFastApiMessage(message);
          } catch (error) {
            console.error('❌ FastAPI 메시지 파싱 실패:', error);
          }
        });

        // 3. socket, videoServerSocket이 ice candidate 수신
        socket.on('ice_candidate', (data) => {
          console.log('🧊 클라이언트 ICE candidate 수신');

          // videoServerSocket에 offer 전달
          videoWebRTCManager.handleClientIceCandidate(data.candidate);
        });

        // 4. WebRTC 연결 완료 이벤트
        socket.on('webrtc_connected', (data) => {
          console.log('🔗 클라이언트 WebRTC 연결 완료 수신');
          
          // FastAPI 서버로 연결 완료 메시지 전달
          videoWebRTCManager.handleFastApiMessage({
            type: 'webrtc_connected',
            sessionId: sessionId,
            message: data.message
          });
        });


        // WebRTC 연결 로직 수행
        socket.emit('request_offer');

      } catch (error) {
        console.log('❌소켓 연결 - 인증 실패:', error.message);
        socket.disconnect();
        videoServerSocket.close();
        return;
      }
    } else {
      console.log('❌토큰이 없습니다.');
      socket.disconnect();
      return;
    }
    
    // 연결 해제 이벤트
    socket.on('disconnect', () => {
      console.log('클라이언트가 연결을 해제했습니다:', socket.id);

      // WebRTCManager 정리 추가 필요
      if (videoWebRTCManager) {
        videoWebRTCManager.cleanup();
      }

      // 방송 종료
      videoServerSocket.close();

      // livesessions 컬렉션에서 sessionId가 sessionId 변수와 같은 데이터를 삭제
      if (sessionId) {
        LiveSession.deleteOne({ sessionId: sessionId })
          .then(result => {
            console.log(`세션 삭제 완료: sessionId=${sessionId}`);
          })
          .catch(err => {
            console.error(`세션 삭제 중 오류 발생: ${err.message}`);
          });
      }
    });
  });
};

module.exports = { handleConnection }; 