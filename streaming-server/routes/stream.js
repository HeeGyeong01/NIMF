// routes/stream.js
// streaming 관련 API 라우터 정의
// Author: Junghyun Park
// Date: 2025-08-07

const express = require('express');
const os = require('os');
const path = require('path');
const router = express.Router();

// ⚠️ 반드시 session-store에서 직접 가져오세요 (handler를 통해 재수출된 걸 쓰지 말 것)
const { sessionToStream, ensureSession, instanceId } = require('../socket/session-store');
const { handleStream } = require('../socket/stream-handler');

const isWindows = os.platform() === 'win32';
const ffmpegPath = isWindows ? path.resolve(__dirname, '../bin/ffmpeg.exe') : 'ffmpeg';

// ─────────────────────────────────────────────
// 유틸
const maskKey = (k) =>
  typeof k === 'string' && k.length > 8 ? `${k.slice(0, 4)}…${k.slice(-4)}` : k;
const storeId = instanceId || `pid:${process.pid}`;

// 디버그용 세션 목록
const listSessionIds = () => Array.from(sessionToStream.keys());

// ─────────────────────────────────────────────
// (1) 세션 등록: 프론트가 WebRTC 붙기 전/후 언제든 선등록 가능
router.post('/register', (req, res) => {
  const { sessionId } = req.body || {};
  if (!sessionId) return res.status(400).json({ success: false, message: 'sessionId is required' });

  const info = ensureSession(sessionId);
  // 최초 등록 시 isStreamReady는 false가 정상 (ontrack에서 true로 바뀜)
  console.log(
    `[register][${sessionId}] store=${storeId} created=${!!info} (ready=${!!info.isStreamReady})`,
  );
  return res.json({ success: true, registered: true, storeId });
});

// (2) 상태 폴링: 브릿지 준비 여부 확인
router.get('/status', (req, res) => {
  const { sessionId } = req.query || {};
  if (!sessionId) return res.status(400).json({ success: false, message: 'sessionId is required' });

  const info = sessionToStream.get(sessionId);
  const payload = {
    success: true,
    registered: !!info,
    isStreamReady: !!info?.isStreamReady,
    isStreaming: !!info?.isStreaming,
    updatedAt: info?.updatedAt || null,
    storeId,
  };
  console.log(
    `[status][${sessionId}] store=${storeId} has=${!!info} ready=${payload.isStreamReady}`,
  );
  return res.json(payload);
});

// (3) 송출 시작
router.post('/start', (req, res) => {
  const { sessionId, streamKey, platform } = req.body || {};
  if (!sessionId) return res.status(400).json({ success: false, message: 'sessionId is required' });
  if (!streamKey) return res.status(400).json({ success: false, message: 'streamKey is required' });

  const info = sessionToStream.get(sessionId);
  if (!info) {
    return res.status(400).json({
      success: false,
      message: '세션을 찾을 수 없습니다. (먼저 /stream/register 호출 + WebRTC 연결 확인)',
      debug: { knownSessions: listSessionIds(), storeId },
    });
  }

  // 브릿지(트랙) 준비 확인: bindPeerEvents.ontrack에서 video+audio 둘 다 들어와야 true
  if (!info.isStreamReady) {
    return res.status(409).json({
      success: false,
      message: '브릿지가 아직 준비되지 않았습니다. (WebRTC ontrack 미도달)',
      debug: { storeId, hasVideo: !!info.videoTrack, hasAudio: !!info.audioTrack },
    });
  }

  console.log(
    `📡 스트리밍 시작 요청: sessionId=${sessionId}, platform=${(
      platform || 'youtube'
    ).toLowerCase()}, key=${maskKey(streamKey)}`,
  );
  const result = handleStream(sessionId, streamKey, (platform || 'youtube').toLowerCase());

  if (result && result.success) {
    console.log(`✅ 스트리밍 시작 처리 완료: ${sessionId}`);
    return res.json({ success: true, message: result.message || 'RTMP push started' });
  } else {
    return res
      .status(400)
      .json({ success: false, message: (result && result.message) || 'unknown error' });
  }
});

// (4) 송출 종료
router.post('/stop', (req, res) => {
  const { sessionId } = req.body || {};
  if (!sessionId) return res.status(400).json({ success: false, message: 'sessionId is required' });

  console.log(`🛑 스트리밍 종료 요청: ${sessionId}`);

  const info = sessionToStream.get(sessionId);
  if (!info) return res.status(400).send('세션 정보를 찾을 수 없음');
  if (!info.ffmpegProcess) return res.status(400).send('송출 중이 아님');

  if (info.ffmpegProcess.killed) {
    info.ffmpegProcess = null;
    info.streamKey = null;
    info.platform = null;
    info.isStreaming = false;
    return res.send('🛑 송출 이미 종료됨');
  }

  try {
    info.ffmpegProcess.kill('SIGTERM');
  } catch (e) {
    console.warn('SIGTERM 실패, 강제 종료 예정:', e);
  }

  const forceKillTimer = setTimeout(() => {
    if (info.ffmpegProcess && !info.ffmpegProcess.killed) {
      try {
        info.ffmpegProcess.kill('SIGKILL');
      } catch (e) {
        console.error('SIGKILL 실패:', e);
      }
    }
  }, 5000);

  info.ffmpegProcess.once('exit', (code, signal) => {
    clearTimeout(forceKillTimer);
    info.ffmpegProcess = null;
    info.streamKey = null;
    info.platform = null;
    info.isStreaming = false;
    console.log(`✅ FFmpeg 종료 완료: ${sessionId} (코드: ${code}, 시그널: ${signal})`);
  });

  return res.send('🛑 송출 종료 중...');
});

module.exports = router;
