/**
 * 유튜브 API 라우터
 * @module routes/providers/youtube
 * @author DJ
 * @date 2025-08-07
 */

const express = require('express');
const router = express.Router();
const axios = require('axios');
const User = require('../../models/User');
const authMiddleware = require('../../middleware/auth'); // JWT 인증 미들웨어

/**
 * 유저가 보유한 유튜브 스트림 리스트 조회
 * @route GET /auth/youtube/streams
 */
router.get('/streams', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;

    const user = await User.findById(userId);
    if (!user || !user.accessToken) {
      return res.status(401).json({ success: false, message: 'Access token이 없습니다.' });
    }

    const response = await axios.get('https://www.googleapis.com/youtube/v3/liveStreams', {
      headers: {
        Authorization: `Bearer ${user.accessToken}`,
      },
      params: {
        part: 'id,snippet,cdn,status',
        mine: true,
      },
    });

    const streams = response.data.items || [];
    return res.json({ success: true, result: streams });
  } catch (err) {
    console.error('유튜브 스트림 조회 실패:', err.message);
    res.status(500).json({ success: false, message: '스트림 조회 중 오류 발생' });
  }
});

module.exports = router;
