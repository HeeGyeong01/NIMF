/**
 * 소켓 관리 유틸리티
 * @module util/socket-utils
 * @author joon hyeok
 * @date 2025-07-25
 */

const WebSocket = require('ws');

const createGpuServerSocket = (sessionId, serverUrl) => {
    const socket = new WebSocket(serverUrl);
    socket.on('open', () => {
        console.log('✅ FastAPI 서버에 연결됨');

        // 연결 후 세션 정보 전송
        socket.send(JSON.stringify({
        type: 'session_id',
        sessionId: sessionId,
        message: `새로운 세션 생성: ${sessionId}`,
        }));
    });
    
    socket.on('close', () => {
        console.log('�� FastAPI 연결 해제됨');
    });

    return socket;
}


module.exports = {
    createGpuServerSocket,
}