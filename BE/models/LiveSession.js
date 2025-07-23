// 파일명: models/liveSession.js
const mongoose = require('mongoose');

const liveSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sessionId: { type: String, required: true, unique: true },
});

const LiveSession = mongoose.model('LiveSession', liveSessionSchema);

module.exports = LiveSession;
