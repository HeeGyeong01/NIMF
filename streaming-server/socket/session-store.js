// socket/session-store.js
// 모든 프로세스에서 공통으로 import 해서 같은 인스턴스를 쓰게 하세요.
const sessionToStream = new Map(); // sessionId -> { ffmpegProcess, streamKey, ... }
const sessionToPeers = new Map(); // 필요시

function ensureSession(sessionId) {
  if (!sessionToStream.has(sessionId)) {
    sessionToStream.set(sessionId, {
      ffmpegProcess: null,
      isStreaming: false,
      isStreamReady: false,
      videoTrack: null,
      audioTrack: null,
      mediaStream: null,
      streamKey: null,
      platform: null,
      socketId: null,
    });
  }
  return sessionToStream.get(sessionId);
}

module.exports = { sessionToStream, sessionToPeers, ensureSession };
