// server.js
const WebSocket = require('ws');
const { handleSignal } = require('./signalingHandler');

const wss = new WebSocket.Server({ port: 5003 });

wss.on('connection', (ws) => {
  const sessionId = 'stream-session'; // 단일 연결이면 고정값 사용 가능

  ws.on('message', (msg) => {
    const signal = JSON.parse(msg);
    handleSignal(ws, sessionId, signal);
  });
});
