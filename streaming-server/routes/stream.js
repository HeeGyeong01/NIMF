const express = require('express');
const {spawn} = require('child_process');
const router = express.Router();

let ffmpegProcess = null;

router.post('/start', (req, res)=>{
  const { streamKey } = req.body;

  if (!streamKey) return res.status(400).send('streamKey is required');

  const rtmpUrl = `rtmp://a.rtmp.youtube.com/live2/${streamKey}`;

  // 예시 FFmpeg 명령 (로컬 webcam + audio → RTMP)
  ffmpegProcess = spawn('ffmpeg', [
    '-re',
    '-i', 'pipe:0',
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-f', 'flv',
    rtmpUrl,
  ]);

  ffmpegProcess.stdout.on('data', (data) => {
    console.log(`stdout: ${data}`);
  });

  ffmpegProcess.stderr.on('data', (data) => {
    console.error(`stderr: ${data}`);
  });

  ffmpegProcess.on('close', (code) => {
    console.log(`FFmpeg exited with code ${code}`);
  });

  res.send('🔴 송출 시작');
});

router.post('/stop', (req, res) => {
  if (ffmpegProcess) {
    ffmpegProcess.kill('SIGINT');
    ffmpegProcess = null;
    return res.send('🛑 송출 종료됨');
  }
  res.status(400).send('송출 중이 아님');
});

module.exports = router;