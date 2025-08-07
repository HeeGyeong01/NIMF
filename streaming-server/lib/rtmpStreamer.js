// lib/rtmpStreamer.js
const { spawn } = require('child_process');

/**
 * WebRTC MediaStream을 FFmpeg로 RTMP 송출합니다.
 * @param {MediaStream} mediaStream - WebRTC 수신 스트림
 * @param {string} streamKey - RTMP 스트림 키
 */
function startRtmpStreaming(mediaStream, streamKey) {
  const ffmpeg = spawn('ffmpeg', [
    '-f', 'webm',
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-tune', 'zerolatency',
    '-c:a', 'aac',
    '-f', 'flv',
    `rtmp://a.rtmp.youtube.com/live2/${streamKey}`,
  ]);

  const recorder = new MediaRecorder(mediaStream, {
    mimeType: 'video/webm; codecs=vp8,opus',
  });

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) {
      ffmpeg.stdin.write(e.data);
    }
  };

  recorder.onstop = () => {
    ffmpeg.stdin.end();
  };

  ffmpeg.stdout.on('data', (data) => {
    console.log(`[ffmpeg stdout] ${data}`);
  });

  ffmpeg.stderr.on('data', (data) => {
    console.error(`[ffmpeg stderr] ${data}`);
  });

  ffmpeg.on('close', (code) => {
    console.log(`🔁 FFmpeg 종료됨 (code: ${code})`);
  });

  recorder.start(100);
}

module.exports = {
  startRtmpStreaming,
};
