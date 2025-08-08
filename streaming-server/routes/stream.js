// stream.js
// streaming 관련 API 라우터 정의
// Author: Junghyun Park
// Date: 2025-08-07

// TODO(Junghyun Park, 2025-08-08): webRTC로 받은 영상 송출 start router 필요

const express = require('express');
const { spawn } = require('child_process');
const os = require('os');
const router = express.Router();
const path = require('path');
const { RTCPeerConnection, nonstandard: { RTCAudioSink, RTCVideoSink } } = require('wrtc');

const isWindows = os.platform() === 'win32';

const ffmpegPath = isWindows
  ? path.resolve(__dirname, '../bin/ffmpeg.exe')
  : 'ffmpeg'; // ffmpeg를 서버에 다운받지 않아도 exe로 굴러감, linux의 경우 달라져야함

  // const ffmpegProcess = spawn(ffmpegPath, [...]);
let ffmpegProcess = null;
const sessions = new Map(); // sessionId -> { pc, audioSink, videoSink, ffmpeg }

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
router.post('/start', async (req, res) => {
  const { streamKey } = req.body;

  
  if (!streamKey) {
    return res.status(400).send('❌ streamKey is missing');
  }
  const rtmpUrl = `rtmp://a.rtmp.youtube.com/live2/${streamKey}`;
  
  console.log('✅ POST /stream/start 요청 받음');
  console.log('📦 streamKey:', streamKey);
  console.log(`OS: ${os.platform()}`);

  if (isWindows){

    const { getDefaultDevices } = require('../lib/getDefaultDevices');
    // getDefaultDevices().then(console.log)
    try {
      const { video, audio } = await getDefaultDevices();
  
      if (!video || !audio) {
        return res.status(500).send('❌ 장치를 찾을 수 없습니다.');
      }
  
      const inputDevice = `video=${video}:audio=${audio}`;
      console.log('✅ 선택된 디바이스:', inputDevice);
  
      ffmpegProcess = spawn(ffmpegPath, [
        '-f', 'dshow',
        '-i', inputDevice,
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-maxrate', '3000k',
        '-bufsize', '6000k',
        '-pix_fmt', 'yuv420p',
        '-g', '50',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-ar', '44100',
        '-f', 'flv',
        rtmpUrl,
      ]);

    }  catch (err) {
      console.error('디바이스 확인 중 오류: ', err);
      return res.status(500).send('장치 검색 실패');
    }
  } else{
    // --- ✅ Linux (EC2): 샘플 영상 송출 또는 WebRTC pipe 예정 ---
    ffmpegProcess = spawn('ffmpeg', [
      '-re',
      '-stream_loop', '-1',
      '-i', './sample.mp4', // EC2 테스트용 파일
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-maxrate', '3000k',
      '-bufsize', '6000k',
      '-pix_fmt', 'yuv420p',
      '-g', '50',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-ar', '44100',
      '-f', 'flv',
      rtmpUrl,
    ]);
  }

  ffmpegProcess.stdout.on('data', (data) => {
    console.log(`[ffmpeg stdout] ${data}`);
  });

  ffmpegProcess.stderr.on('data', (data) => {
    console.error(`[ffmpeg stderr] ${data}`);
  });

  ffmpegProcess.on('close', (code) => {
    console.log(`🔁 FFmpeg exited with code ${code}`);
  });

  return res.send('🔴 송출 시작!');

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
module.exports = router;

// --- WebRTC 수신 → FFmpeg 파이프 → RTMP 송출 ---
router.post('/webrtc/init', async (req, res) => {
  const { streamKey, sessionId } = req.body || {};
  if (!streamKey) return res.status(400).json({ error: 'streamKey is required' });
  if (!sessionId) return res.status(400).json({ error: 'sessionId is required' });

  // 기존 세션이 존재하면 정리 후 재수립
  const existing = sessions.get(sessionId);
  if (existing) {
    console.log(`[webrtc][${sessionId}] existing session detected. Recycling...`);
    try { existing.pc && existing.pc.close(); } catch {}
    try { existing.ffmpeg && existing.ffmpeg.kill('SIGINT'); } catch {}
    sessions.delete(sessionId);
  }

  const rtmpUrl = `rtmp://a.rtmp.youtube.com/live2/${streamKey}`;

  // 1) FFmpeg 프로세스 생성 (stdin으로 raw frames 입력)
  const args = [
    '-y',
    // 비디오 입력 (raw I420)
    '-f', 'rawvideo',
    '-pix_fmt', 'yuv420p',
    '-s', '1280x720',
    '-r', '30',
    '-i', 'pipe:3',
    // 오디오 입력 (s16le)
    '-f', 's16le',
    '-ar', '48000',
    '-ac', '1',
    '-i', 'pipe:4',
    // 인코딩 옵션
    '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-g', '60',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '48000',
    '-f', 'flv', rtmpUrl
  ];

  const ff = spawn(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe', 'pipe', 'pipe'] });
  ff.stdout.on('data', (d) => console.log(`[ffmpeg stdout][${sessionId}] ${d}`));
  ff.stderr.on('data', (d) => console.error(`[ffmpeg stderr][${sessionId}] ${d}`));
  ff.on('close', (code) => {
    console.log(`[ffmpeg][${sessionId}] exited with code ${code}`);
    const sess = sessions.get(sessionId);
    if (sess && sess.frameTicker) {
      clearInterval(sess.frameTicker);
      sess.frameTicker = null;
    }
  });

  // 2) WebRTC PeerConnection 생성 (영상/음성 수신)
  const pc = new RTCPeerConnection({});

  // --- WebRTC 상태 로깅 ---
  const logPrefix = `[webrtc][${sessionId}]`;
  pc.onconnectionstatechange = () => {
    console.log(`${logPrefix} connection: ${pc.connectionState} | ICE: ${pc.iceConnectionState} | Gathering: ${pc.iceGatheringState}`);
    if (pc.connectionState === 'failed') {
      console.error(`${logPrefix} connection failed`);
    }
    if (pc.connectionState === 'closed' || pc.connectionState === 'failed') {
      const sess = sessions.get(sessionId);
      if (sess && sess.frameTicker) {
        clearInterval(sess.frameTicker);
        sess.frameTicker = null;
      }
    }
  };
  pc.oniceconnectionstatechange = () => {
    console.log(`${logPrefix} ICE connection state: ${pc.iceConnectionState}`);
  };
  pc.onicegatheringstatechange = () => {
    console.log(`${logPrefix} ICE gathering state: ${pc.iceGatheringState}`);
  };
  pc.onicecandidate = (event) => {
    const hasCandidate = !!(event && event.candidate);
    console.log(`${logPrefix} ICE candidate: ${hasCandidate ? 'received' : 'null (end)'}`);
  };

  // 각 트랙에 대해 Sink 생성하여 raw frame을 ffmpeg stdin으로 전달
  let videoSink = null;
  let audioSink = null;

  // 세션 초기 엔트리 준비 (티커/버퍼 포함)
  sessions.set(sessionId, { pc, audioSink: null, videoSink: null, ffmpeg: ff, frameTicker: null, lastVideoBuffer: null });

  pc.ontrack = (event) => {
    const [track] = event.streams.length ? event.streams[0].getTracks() : [event.track];
    const kind = event.track.kind;
    console.log(`📥 [${sessionId}] track received: ${kind}`);

    if (kind === 'video') {
      videoSink = new RTCVideoSink(event.track);
      const targetFps = 20;
      const intervalMs = Math.max(1, Math.floor(1000 / targetFps));

      // 프레임 복제용 티커: 최신 버퍼가 있으면 매 tick마다 송출
      const ensureTicker = () => {
        const sess = sessions.get(sessionId);
        if (!sess) return;
        if (!sess.frameTicker) {
          sess.frameTicker = setInterval(() => {
            try {
              if (sess.lastVideoBuffer) {
                ff.stdio[3].write(sess.lastVideoBuffer);
              }
            } catch (e) {
              console.error(`[${sessionId}] ticker write error:`, e);
            }
          }, intervalMs);
        }
      };

      ensureTicker();

      videoSink.onframe = ({ frame }) => {
        try {
          const sess = sessions.get(sessionId);
          if (!sess) return;
          // Prefer contiguous data buffer if provided by wrtc
          if (frame && frame.data) {
            sess.lastVideoBuffer = Buffer.from(frame.data);
            return;
          }

          // Otherwise, compose from planes (y/u/v) with stride
          const { width, height } = frame || {};
          const y = frame && (frame.y || frame.Y || frame.planeY);
          const u = frame && (frame.u || frame.U || frame.planeU);
          const v = frame && (frame.v || frame.V || frame.planeV);
          const strideY = frame && (frame.strideY || frame.stride || frame.linesizeY || width);
          const strideU = frame && (frame.strideU || frame.linesizeU || Math.floor(width / 2));
          const strideV = frame && (frame.strideV || frame.linesizeV || Math.floor(width / 2));

          if (!width || !height || !y || !u || !v) {
            throw new Error('Unsupported frame format from wrtc');
          }

          const ySize = width * height;
          const uvWidth = Math.floor(width / 2);
          const uvHeight = Math.floor(height / 2);
          const uSize = uvWidth * uvHeight;
          const vSize = uvWidth * uvHeight;

          const out = Buffer.allocUnsafe(ySize + uSize + vSize);
          // Copy Y plane
          for (let row = 0; row < height; row++) {
            const srcStart = row * strideY;
            const dstStart = row * width;
            const rowSlice = y.subarray ? y.subarray(srcStart, srcStart + width) : y.slice(srcStart, srcStart + width);
            out.set(rowSlice, dstStart);
          }
          // Copy U plane
          let offset = ySize;
          for (let row = 0; row < uvHeight; row++) {
            const srcStart = row * strideU;
            const rowSlice = u.subarray ? u.subarray(srcStart, srcStart + uvWidth) : u.slice(srcStart, srcStart + uvWidth);
            out.set(rowSlice, offset + row * uvWidth);
          }
          // Copy V plane
          offset = ySize + uSize;
          for (let row = 0; row < uvHeight; row++) {
            const srcStart = row * strideV;
            const rowSlice = v.subarray ? v.subarray(srcStart, srcStart + uvWidth) : v.slice(srcStart, srcStart + uvWidth);
            out.set(rowSlice, offset + row * uvWidth);
          }
          sess.lastVideoBuffer = out;
        } catch (e) {
          console.error(`[${sessionId}] video frame process error:`, e);
        }
      };
    } else if (kind === 'audio') {
      audioSink = new RTCAudioSink(event.track);
      audioSink.ondata = ({ samples }) => {
        try {
          const buf = samples.buffer || samples.data;
          if (buf) {
            ff.stdio[4].write(Buffer.from(buf));
          }
        } catch (e) {
          console.error(`[${sessionId}] audio write error:`, e);
        }
      };
    }
  };

  const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
  await pc.setLocalDescription(offer);

  // 세션 엔트리 업데이트
  const sess0 = sessions.get(sessionId) || {};
  sessions.set(sessionId, { ...sess0, pc, audioSink, videoSink, ffmpeg: ff });

  return res.json({ offer: { type: offer.type, sdp: offer.sdp } });
});

router.post('/webrtc/answer', async (req, res) => {
  const { sessionId, answer } = req.body || {};
  const sess = sessions.get(sessionId);
  if (!sess) return res.status(404).json({ error: 'session not found' });

  try {
    await sess.pc.setRemoteDescription(answer);
    return res.json({ status: 'ok' });
  } catch (e) {
    console.error('setRemoteDescription error:', e);
    return res.status(500).json({ error: String(e) });
  }
});

router.post('/stop', (req, res) => {
  const { sessionId } = req.body || {};
  const sess = sessions.get(sessionId);
  if (sess) {
    try { sess.pc.close(); } catch {}
    try { if (sess.ffmpeg) sess.ffmpeg.kill('SIGINT'); } catch {}
    sessions.delete(sessionId);
    return res.send('🛑 송출 종료됨');
  }
  if (ffmpegProcess) {
    ffmpegProcess.kill('SIGINT');
    ffmpegProcess = null;
    return res.send('🛑 송출 종료됨');
  }
  return res.status(400).send('송출 중이 아님');
});