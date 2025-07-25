/**
 * 웹소켓 연결 및 WebRTC 연결 중계를 위한 모듈
 * @module socket/index
 * @author joon hyeok
 * @date 2025-07-24
 */


// --- 의존성 require --- 
require('dotenv').config();

const WebRTCManager = require('./webrtc-manager');
const JwtUtil = require('../util/jwt-utils');
const SessionUtil = require('../util/session-utils');
const SocketUtil = require('../util/socket-utils')



// --- 소켓 연결 설정 ---
// 소켓 연결 이벤트 핸들러
const handleConnection = (io) => {

  // 소켓 연결 이벤트 리스너 등록
  io.on('connection', async (socket) => {
    console.log('클라이언트가 연결되었습니다:', socket.id);
    
    // 소켓별로 필요한 변수 선언
    let sessionId = null;

    let videoServerSocket = null;
    let audioServerSocket = null;

    let webRTCManager = null;
    
    // 연결 시 전달받은 토큰
    const token = socket.handshake.query.token;
    
    // 토큰 인증, 세션 생성 및 WebRTC 연결
    if (token) {
      try {
        
        // JWT 토큰 검증
        const userInfo = JwtUtil.extractUserInfo(token);
        console.log('✅소켓 연결 - 인증 성공:', userInfo); 

        // 세션 생성 및 DB 저장
        sessionId = await SessionUtil.createLiveSession(userInfo.userId);

        // fastapi(영상, 음성)서버에 웹소켓 요청
        try {
          const [videoServerSocket, audioServerSocket] = await Promise.all([
            SocketUtil.createGpuServerSocket(sessionId, "ws://localhost:8000/ws"),
            SocketUtil.createGpuServerSocket(sessionId, "ws://localhost:8001/ws")
          ]);
          
          // WebRTCManager 초기화
          webRTCManager = new WebRTCManager();
          await webRTCManager.initialize(socket, sessionId, videoServerSocket, audioServerSocket);
        } catch (error) {
          console.error('GPU 서버 연결 실패:', error);
          socket.disconnect();
          return;
        }

        // WebRTC 연결에 필요한 이벤트리스너 등록
        webRTCManager.webRTCEventHandler();


        // 클라이언트에 세션 아이디 전송
        socket.emit('session_created', {
          sessionId: sessionId,
          message: `세션이 생성되었습니다: ${sessionId}`,
        });

        // WebRTC 연결 시작
        socket.emit('request_offer');

        // 클라이언트 소켓 연결 해제
        // socket.disconnect();
        // console.log('✅ 클라이언트 시그널링 연결 해제 완료');

      } catch (error) {
        console.log('❌소켓 연결 - 인증 실패:', error.message);

        // 소켓 연결 해제
        socket.disconnect();
        if (videoServerSocket) {
          videoServerSocket.close();
        }
        if (audioServerSocket) {
          audioServerSocket.close();
        }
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

      // WebRTCManager 정리
      if (webRTCManager) {
        webRTCManager.cleanup();
      }

      // 방송 종료 -> 소켓 연결 해제
      if (videoServerSocket) {
        videoServerSocket.close();
      }
      if (audioServerSocket) {
        audioServerSocket.close();
      }

      // livesessions 컬렉션에서 sessionId가 sessionId 변수와 같은 데이터를 삭제
      if (sessionId) {
        SessionUtil.destroySession(sessionId);
      }
    });
  });
};

module.exports = { handleConnection }; 