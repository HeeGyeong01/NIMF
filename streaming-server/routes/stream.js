// stream.js
// streaming 관련 API 라우터 정의
// Author: Junghyun Park
// Date: 2025-08-07

// TODO(Junghyun Park, 2025-08-08): webRTC로 받은 영상 송출 start router 필요

const express = require('express');
const {spawn} = require('child_process');
const os = require('os');
const router = express.Router();
const path = require('path');

const { handleStream } = require('../socket/stream-handler');

const isWindows = os.platform() === 'win32';

const ffmpegPath = isWindows
  ? path.resolve(__dirname, '../bin/ffmpeg.exe')
  : 'ffmpeg'; // ffmpeg를 서버에 다운받지 않아도 exe로 굴러감, linux의 경우 달라져야함

  // const ffmpegProcess = spawn(ffmpegPath, [...]);
let ffmpegProcess = null;

router.post('/start', (req, res)=>{
  const { sessionId, streamKey, platform } = req.body;
  
  if (!sessionId) return res.status(400).json({ success: false, message: 'sessionId is required' });
  if (!streamKey) return res.status(400).json({ success: false, message: 'streamKey is required' });

  console.log(`📡 스트리밍 시작 요청: ${sessionId}, ${platform || 'YouTube'}`);
  
  const result = handleStream(sessionId, streamKey, platform || 'YouTube');
  
  if (result.success) {
    res.json({ success: true, message: result.message });
  } else {
    res.status(400).json({ success: false, message: result.message });
  }
});

// --- POST / stop ---
router.post('/stop', (req, res) => {
  if (ffmpegProcess) {
    ffmpegProcess.kill('SIGINT');
    ffmpegProcess = null;
    return res.send('🛑 송출 종료됨');
  }
  res.status(400).send('송출 중이 아님');
});

module.exports = router;