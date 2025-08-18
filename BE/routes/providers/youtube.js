/**
 * 유튜브 OAuth 연동 및 스트림 조회 라우터
 * @module routes/providers/youtube
 * @author DJ
 * @date 2025-08-07
 */

const express = require('express');
const router = express.Router();
const axios = require('axios');
require('dotenv').config(); // .env 로드

// 환경변수
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const REDIRECT_URI = process.env.YOUTUBE_REDIRECT_URI;
const FRONTEND_URL = process.env.CLIENT_BASE_URL;

let youtubeToken = null;

// youtube.js 상단에 유틸 추가
function setTokens(tokens) {
  const now = Date.now();
  const ttl = (tokens.expires_in || 3600) * 1000;
  youtubeToken = {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: now+ttl - 60_000,
  };
}

function getTokens(){
  return youtubeToken;
}

// router.get('/token', (req, res)=>{
//   if (!youtubeToken) return res.status(404).json({ message: '토큰 없음' });
//   res.json(youtubeToken);
// })


/**
 * 유튜브 OAuth 로그인 페이지로 리디렉션
 * @route GET /auth/youtube
 */
router.get('/', (req, res) => {
  const authURL =
    `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${CLIENT_ID}` +
    `&redirect_uri=${REDIRECT_URI}` +
    `&response_type=code` +
    `&scope=https://www.googleapis.com/auth/youtube` +
    `&access_type=online` +
    `&prompt=consent`;

  return res.redirect(authURL);
});

/**
 * OAuth 콜백 → access_token 발급 → 유튜브 스트림 리스트 조회
 * @route GET /auth/youtube/callback
 */
router.get('/callback', async (req, res) => {
  const code = req.query.code;

  try {
    // access_token 요청
    const tokenRes = await axios.post('https://oauth2.googleapis.com/token', null, {
      params: {
        code,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
      },
    });

    const { access_token } = tokenRes.data;
    setTokens(tokenRes.data);

    // 유튜브 스트림 조회
    const streamRes = await axios.get('https://www.googleapis.com/youtube/v3/liveStreams', {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
      params: {
        part: 'id,snippet,cdn,status',
        mine: true,
      },
    });

    const streams = streamRes.data.items || [];

    // 부모창에 메시지 전송 (팝업 종료)
    res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage(
              {
                type: 'YOUTUBE_STREAM_LIST',
                data: ${JSON.stringify(streams)}
              },
              '${FRONTEND_URL}'
            );
            window.close();
          </script>
        </body>
      </html>
    `);
  } catch (error) {
    console.error('[YouTube] OAuth 실패:', error.message);
    res.status(500).send('유튜브 인증 또는 스트림 조회 중 오류가 발생했습니다.');
  }
});

/**
 * 라이브 스트림 snippet 업데이트
 * @route PUT /auth/youtube/streams/:streamId
 * @body  { title: string, description?: string, publishedAt:YYYY-MM-DDTHH:MM:SSZ }
 */
router.put('/streams/:streamId', async (req, res) => {
  const { streamId } = req.params;
  const { title, description, publishedAt } = req.body;

  if (!streamId) {return res.status(400).json({ ok:false, error:'streamId 필요' });}

  try {
    // const accessToken = await getValidYouTubeAccessToken(req);
   const tokens = getTokens();
   if (!tokens?.access_token) return res.status(401).json({ ok: false, error: '토큰이 없습니다. 다시 로그인하세요.' });
   const accessToken = tokens.access_token;

    const { data } = await axios.put(
      'https://www.googleapis.com/youtube/v3/liveBroadcasts',
      {
        id: streamId,
        snippet: {
          title, description,
          scheduledStartTime: publishedAt,
        },
          contentDetails: {
          monitorStream: {
            broadcastStreamDelayMs: 0,
            enableMonitorStream: false
          }
        },
      },
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { part: 'snippet, contentDetails' },
      },
    );

    res.json({ ok: true, stream: data });
  } catch (err) {
    const status = err.response?.status || 500;
    const apiErr = err.response?.data || err.message;
    console.error('[YouTube] liveStreams.update 실패:', apiErr);

    res.status(status).json({ ok: false, error: apiErr });
  }
});

/**
 * 유튜브 동영상 category list 받아오는 API
 * @route GET /auth/youtube/video-categories
 */
router.get('/video-categories', async (req, res) => {
  try {
    const region = req.query.regionCode || 'KR';
    const tokens = getTokens();
    if (!tokens?.access_token) return res.status(401).json({ ok:false, error:'no token' });

    const r = await axios.get('https://www.googleapis.com/youtube/v3/videoCategories', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      params: { part: 'snippet', regionCode: region }
    });

    // 사용하기 편하게 id/label만 정리
    const items = (r.data.items || [])
      .filter(v => v.snippet?.assignable) // 할당 가능한 것만
      .map(v => ({ id: v.id, label: v.snippet.title }));
    res.json({ ok: true, items });
  } catch (e) {
    res.status(e.response?.status || 500).json({ ok:false, error: e.response?.data || e.message });
  }
});

module.exports = router;
