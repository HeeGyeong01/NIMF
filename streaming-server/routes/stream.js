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

const {startRtmpStreaming}=require('../lib/rtmpStreamer');
const {getCurrentMediaStream} = require('../webRTC/webRTCState');

const isWindows = os.platform() === 'win32';

const ffmpegPath = isWindows
  ? path.resolve(__dirname, '../bin/ffmpeg.exe')
  : 'ffmpeg'; // ffmpeg를 서버에 다운받지 않아도 exe로 굴러감, linux의 경우 달라져야함

  // const ffmpegProcess = spawn(ffmpegPath, [...]);
let ffmpegProcess = null;

// --- test용 POST / start ---
// router.post('/start', (req, res)=>{
//   const {streamKey} = req.body;
//   console.log('받았음!!!! 송출시작!!!!!!!!!');
//   console.log('✅ POST /stream/start 요청 받음');
//   console.log(' streamKey: ', streamKey);
//   if(!streamKey){
//     return res.status(400).send('streamKey is missing');
//   }
//   res.send('🔴 송출 시작 streamKey: ', streamKey);
// })

// --- 로컬을 사용해 송출하는 버전 ---
// router.post('/start', async (req, res) => {
//   const { streamKey } = req.body;

  
//   if (!streamKey) {
//     return res.status(400).send('❌ streamKey is missing');
//   }
//   const rtmpUrl = `rtmp://a.rtmp.youtube.com/live2/${streamKey}`;
  
//   console.log('✅ POST /stream/start 요청 받음');
//   console.log('📦 streamKey:', streamKey);
//   console.log(`OS: ${os.platform()}`);

//   if (isWindows){

//     const { getDefaultDevices } = require('../lib/getDefaultDevices');
//     // getDefaultDevices().then(console.log)
//     try {
//       const { video, audio } = await getDefaultDevices();
  
//       if (!video || !audio) {
//         return res.status(500).send('❌ 장치를 찾을 수 없습니다.');
//       }
  
//       const inputDevice = `video=${video}:audio=${audio}`;
//       console.log('✅ 선택된 디바이스:', inputDevice);
  
//       ffmpegProcess = spawn(ffmpegPath, [
//         '-f', 'dshow',
//         '-i', inputDevice,
//         '-c:v', 'libx264',
//         '-preset', 'veryfast',
//         '-maxrate', '3000k',
//         '-bufsize', '6000k',
//         '-pix_fmt', 'yuv420p',
//         '-g', '50',
//         '-c:a', 'aac',
//         '-b:a', '128k',
//         '-ar', '44100',
//         '-f', 'flv',
//         rtmpUrl,
//       ]);

//     }  catch (err) {
//       console.error('디바이스 확인 중 오류: ', err);
//       return res.status(500).send('장치 검색 실패');
//     }
//   } else{
//     // --- ✅ Linux (EC2): 샘플 영상 송출 또는 WebRTC pipe 예정 ---
//     ffmpegProcess = spawn('ffmpeg', [
//       '-re',
//       '-stream_loop', '-1',
//       '-i', './sample.mp4', // EC2 테스트용 파일
//       '-c:v', 'libx264',
//       '-preset', 'veryfast',
//       '-maxrate', '3000k',
//       '-bufsize', '6000k',
//       '-pix_fmt', 'yuv420p',
//       '-g', '50',
//       '-c:a', 'aac',
//       '-b:a', '128k',
//       '-ar', '44100',
//       '-f', 'flv',
//       rtmpUrl,
//     ]);
//   }

//   ffmpegProcess.stdout.on('data', (data) => {
//     console.log(`[ffmpeg stdout] ${data}`);
//   });

//   ffmpegProcess.stderr.on('data', (data) => {
//     console.error(`[ffmpeg stderr] ${data}`);
//   });

//   ffmpegProcess.on('close', (code) => {
//     console.log(`🔁 FFmpeg exited with code ${code}`);
//   });

//   return res.send('🔴 송출 시작!');

// });

router.post('/start', (req, res)=>{
  const {streamKey, sessionId} = req.body;
  if (!streamKey || !sessionId) {

    return res.status(400).send('streamKey와 sessionId는 필수입니다.');
  }

  const stream = getCurrentMediaStream(sessionId);

  if (!stream) {
    return res.status(404).send('MediaStream을 아직 받지 못했습니다.');
  }

  startRtmpStreaming(stream, streamKey);
  res.send('🔴 송출 시작!');
});

// --- 아마도 최종 버전과 가장 가까울 버전 ---
// router.post('/start', (req, res)=>{
//   const { streamKey } = req.body;
//   if (!streamKey) return res.status(400).send('streamKey is required');
//   const rtmpUrl = `rtmp://a.rtmp.youtube.com/live2/${streamKey}`;
//   // 예시 FFmpeg 명령 (로컬 webcam + audio → RTMP)
//   ffmpegProcess = spawn('ffmpeg', [
//     '-re',
//     '-i', 'pipe:0',
//     '-c:v', 'copy',
//     '-c:a', 'aac',
//     '-f', 'flv',
//     rtmpUrl,
//   ]);
//   ffmpegProcess.stdout.on('data', (data) => {
//     console.log(`stdout: ${data}`);
//   });
//   ffmpegProcess.stderr.on('data', (data) => {
//     console.error(`stderr: ${data}`);
//   });
//   ffmpegProcess.on('close', (code) => {
//     console.log(`FFmpeg exited with code ${code}`);
//   });
//   res.send('🔴 송출 시작');
// });


// --- test용 POST / stop ---
// router.post('/stop', (req, res)=>{
//     console.log('✅ POST /stream/stop 요청 받음');
//   res.send('🛑 (테스트용) 송출 종료 요청 잘 받았음');
// })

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