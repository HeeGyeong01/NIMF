// WebRTC 시그널링 서버 (Node.js, ws)
const WebSocket = require('ws');

const PORT = 3001;
const wss = new WebSocket.Server({ port: PORT });

// 연결된 클라이언트 관리
const clients = new Map(); // id: ws

// 메시지 타입별 핸들러 분리 (확장성 고려)
const handlers = {
  'register': (ws, data) => {
    // id 등록 (client/server 구분)
    ws.role = data.role;
    ws.id = data.id;
    clients.set(data.id, ws);
    ws.send(JSON.stringify({ type: 'registered', id: data.id, role: data.role }));
  },
  'signal': (ws, data) => {
    // 시그널링 메시지 중계
    const target = clients.get(data.target);
    if (target) {
      target.send(JSON.stringify({
        type: 'signal',
        from: ws.id,
        payload: data.payload
      }));
    }
  },
  // 필요시 추가 핸들러 작성
};

wss.on('connection', (ws) => {
  ws.on('message', (msg) => {
    let data;
    try {
      data = JSON.parse(msg);
    } catch (e) {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
      return;
    }
    const handler = handlers[data.type];
    if (handler) handler(ws, data);
    else ws.send(JSON.stringify({ type: 'error', message: 'Unknown type' }));
  });

  ws.on('close', () => {
    if (ws.id) clients.delete(ws.id);
  });
});

console.log(`WebRTC 시그널링 서버가 ${PORT}번 포트에서 실행 중입니다.`); 