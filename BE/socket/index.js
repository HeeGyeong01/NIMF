/**
 * 웹소켓 연결 및 WebRTC 연결 중계를 위한 모듈
 * @module socket/index
 * @author joon hyeok
 * @date 2025-07-24
 */


// --- 의존성 require --- 
require('dotenv').config();

const JwtUtil = require('../util/jwt-utils');
const SessionUtil = require('../util/session-utils');
const SocketUtil = require('../util/socket-utils');

// --- 서버 url 설정 ---
const videoServerUrl = "ws://localhost:8000/ws";
const audioServerUrl = "ws://localhost:8001/ws";



// --- 소켓 연결 설정 ---
/**
 * Socket.IO 연결 이벤트 핸들러
 * @param {Object} io - Socket.IO 서버 인스턴스
 */
const handleConnection = (io) => {

  // 클라이언트 소켓 연결 이벤트 리스너 등록
  io.on('connection', async (socket) => {
    console.log('클라이언트가 연결되었습니다:', socket.id);
    
    // 소켓별로 필요한 변수 선언
    let sessionId = null;
    let serverSockets = { video : null, audio : null};
    let socketConnected = {video : false, audio : false};
    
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

        // GPU서버(영상, 음성)에 웹소켓 연결 요청
        try {
          [serverSockets["video"], serverSockets["audio"]] = await Promise.all([
            SocketUtil.createGpuServerSocket(sessionId, videoServerUrl),
            SocketUtil.createGpuServerSocket(sessionId, audioServerUrl)
          ]);

        } catch (error) {
          console.error('GPU 서버 연결 실패:', error);
          socket.disconnect();
          return;
        }

        
        // 클라이언트에 세션 아이디 전송
        socket.emit('session_created', {
          type: "session_id",
          sessionId: sessionId,
          message: `세션이 생성되었습니다: ${sessionId}`,
        });

        // 클라이언트 → AI로 signal 전송
        socket.on("signal-to-ai", ({ sessionId, target, signal }) => {
          serverSockets[target].send(JSON.stringify({
            type: "webrtc",
            sessionId,
            target,
            signal
          }));
        });

        // AI → 클라이언트로 signal 전송
        serverSockets["audio"].on("message", (msg) => {
          const parsed = JSON.parse(msg);
          socket.emit("signal-from-ai", {
            target: "audio",
            signal: parsed.signal
          });
        });
        
        serverSockets["video"].on("message", (msg) => {
          const parsed = JSON.parse(msg);
          socket.emit("signal-from-ai", {
            target: "video",
            signal: parsed.signal
          });
        });

        // 클라이언트가 연결 완료라고 알림
        socket.on('peer-connected', ({ target }) => {
          socketConnected[target] = true;
          console.log(`${target} 서버와 WebRTC 연결 완료`);

          if (socketConnected['video'] && socketConnected['audio']) {
            console.log("✅ 클라이언트와 모든 AI 서버 연결 완료. 2초 후 소켓 연결 종료 예정...");

            // 2초 딜레이 후 종료
            setTimeout(() => {
              socket.disconnect();
              // fastapi 소켓도 연결 종료하기 
              if (serverSockets["video"]) {
                serverSockets["video"].close();
              }
              if (serverSockets["audio"]) {
                serverSockets["audio"].close();
              }
              console.log("🔌 모든 소켓 연결을 종료했습니다.");
            }, 2000);
          }
        });


        // 클라이언트에 webrtc 연결 요청 -> WebRTC 연결 시작
        socket.emit("start-webrtc");

      } catch (error) {
        console.log('❌소켓 연결 - 인증 실패:', error.message);

        // 소켓 연결 해제
        socket.disconnect();
        if (serverSockets["video"]) {
          serverSockets["video"].close();
        }
        if (serverSockets["audio"]) {
          serverSockets["audio"].close();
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
    });
  });
};

module.exports = { handleConnection }; 