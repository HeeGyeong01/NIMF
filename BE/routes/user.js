/**
 * 사용자 관련 라우터
 * @module routes/user
 * @author joon hyeok
 * @date 2025-08-05
 */

// --- 의존성 require ---
const express = require('express');
const authMiddleware = require('../middleware/auth');
const User = require('../models/User');
const router = express.Router();


/**
 * 사용자 정보 조회 API
 * @route GET /user
 * @middleware authMiddleware - 인증된 사용자만 접근 가능
 * @returns {Object} 사용자 정보 (이메일, 이름, 프로필 사진, 프리싱, 설정 등)
 */
router.get('/', authMiddleware, async (req, res) => {
    const userId = req.user.userId;
    let userInfo = await User.findById(userId);

    res.json({
        success: true,
        result: {
            email: userInfo.email,
            name: userInfo.name,
            first_name: userInfo.firstName,
            last_name: userInfo.lastName,
            picture: userInfo.picture,
            pricing: userInfo.pricing,
            setting: {
                video: userInfo.videoFilter,
                audio: userInfo.audioFilter,
            }
        }
    })
});


// --- 모듈 export ---
module.exports = router;
