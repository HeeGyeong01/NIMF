const jwt = require('jsonwebtoken');

// JWT 시크릿 키 (실제로는 환경변수로 관리해야 함)
const JWT_SECRET = 'your-secret-key';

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
        console.log('소켓 연결 - 인증 성공:', decoded); // decoded : 유저 정보

      } catch (error) {
        console.log('소켓 연결 - 인증 실패:', error.message);
        socket.disconnect();
        return;
      }
    } else {
      console.log('토큰이 없습니다.');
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