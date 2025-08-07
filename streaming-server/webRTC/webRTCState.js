// peerConnections / streams 등을 담는 전역 상태 저장소

const mediaStreams = {}; // sessionId → MediaStream

function setMediaStream(sessionId, stream) {
  mediaStreams[sessionId] = stream;
}

function getCurrentMediaStream(sessionId) {
  return mediaStreams[sessionId];
}

module.exports = {
  setMediaStream,
  getCurrentMediaStream,
};
