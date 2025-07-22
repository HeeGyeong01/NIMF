const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const { handleConnection } = require('./socket');

// HTTP 서버 생성
const server = http.createServer(app);

// Socket.IO 서버 생성
const io = new Server(server);

// 소켓 이벤트 핸들러 설정
handleConnection(io);

// 서버 시작
const port = 3000;
server.listen(port, () => {
  console.log(`서버가 http://localhost:${port} 에서 실행 중입니다.`);
}); 