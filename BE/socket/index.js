const jwt = require('jsonwebtoken');
require('dotenv').config();

const LiveSession = require('../models/LiveSession');

// JWT 시크릿 키를 환경변수에서 가져오기
const JWT_SECRET = process.env.JWT_SECRET;

// 소켓 연결 이벤트 핸들러
const handleConnection = (io) => {
  io.on('connection', (socket) => {
    console.log('클라이언트가 연결되었습니다:', socket.id);
    
    // 연결 시 토큰 검증
    const token = socket.handshake.query.token;
    
    if (token) {
      try {
        
        // JWT 토큰 검증
        const decoded = jwt.verify(token, JWT_SECRET);
        console.log('✅소켓 연결 - 인증 성공:', decoded); // decoded : 유저 정보

        // fastapi(영상, 음성)서버에 웹소켓 요청



        // 세션 생성 및 DB 저장
        




        // 클라이언트, 음성/영상 서버에 세션 아이디 전송

        // 음성/영상 서버에 방송 설정 정보 전송

        
        // WebRTC 연결 로직 수행


        // 웹소켓 연결 해제


      } catch (error) {
        console.log('❌소켓 연결 - 인증 실패:', error.message);
        socket.disconnect();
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