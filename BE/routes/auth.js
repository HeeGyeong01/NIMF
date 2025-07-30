const express = require('express');
const router = express.Router();
const axios = require('axios');

const jwtUtil = require('../util/jwt-utils');
const User = require('../models/user');


router.get('/login', (req, res) => {
    const { provider } = req.query;

    switch (provider) {
        case 'google':
            return res.redirect('/auth/google');
        default:
            return res.status(400).json({
                success: false,
                error: { code: 400, message: '지원하지 않는 provider 입니다.' }
            });
    }
})


// google
router.get('/google', (req, res) => {
    const redirectUri = process.env.GOOGLE_LOGIN_ENDPOINT;
    const params = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        redirect_uri: process.env.REDIRECT_URI,
        response_type: 'code',      // authorization code 발급 요청
        scope: 'profile email',     // 사용자의 profile, email 정보 접근 권한 요청
        access_type: 'online',      // access token만 받기 (offline: refresh token도 함께 받기)
        prompt: 'consent',          // 매 로그인마다 동의 화면 표시 (none: 기존 동의가 있으면 자동 로그인, login: 매번 다시 로그인 요구, select_account: 사용자 계정 선택 화면 항상 표시)
    });

    res.redirect(`${redirectUri}?${params.toString()}`);
});

router.get('/google/callback', async (req, res) => {
    
    console.log(req.query);
    const {code} = req.query;
    let isNewUser = false;

    try{
        // 1. 구글에 토큰 요청
        const {data} = await axios.post("https://oauth2.googleapis.com/token", null, {
            params: {
                code,
                client_id: process.env.GOOGLE_CLIENT_ID,
                client_secret: process.env.GOOGLE_CLIENT_SECRET,
                redirect_uri: process.env.REDIRECT_URI,
                grant_type: 'authorization_code',
            }
        });

        const { access_token, id_token } = data;
        console.log(`access_token: ${access_token}`);

        // 2. 구글에서 사용자 정보 가져오기
        const profile = await axios.get(`https://www.googleapis.com/oauth2/v2/userinfo`, {
            headers: { Authorization: `Bearer ${access_token}` }
        });

        const user = profile.data;
        console.log(`user: ${JSON.stringify(user)}`);

        // 3. 해당 이메일을 가진 사용자 정보를 users 컬렉션에서 조회
        let loginUser = await User.findOne({ 
            provider: "google",
            providerId: user.id,
        });

        // 존재하지 않는 유저 -> 회원가입
        if(!loginUser){
            isNewUser = true;

            const newUser = new User({
                email: user.email,
                name: user.name,
                firstName: user.given_name,
                lastName: user.family_name,
                picture: user.picture,
                provider: "google",
                providerId: user.id,
                lastLoginAt: new Date(),
            });

            loginUser = await newUser.save();
        }else{
            loginUser.lastLoginAt = new Date();
            await loginUser.save();
        }

        // 4. JWT 발급
        const token = jwtUtil.generateToken({
            userId: loginUser._id,
            email: loginUser.email,
            name: loginUser.name,
        }, {
            expiresIn: "2h"
        });

        // 5. 로그인 성공 응답
        res.json({
            success: true,
            is_new_user: isNewUser,
            token: token,
            result: {
                email: loginUser.email,
                name: loginUser.name,
                first_name: loginUser.firstName,
                last_name: loginUser.lastName,
                picture: loginUser.picture,
                pricing: loginUser.pricing,
                setting: {
                    video: loginUser.videoFilter,
                    audio: loginUser.audioFilter,
                }
            },
        });

    }catch(err){
        console.log(`OAuth 오류: ${err}`);
        res.status(500).json({
            success: false,
            error: {
                code: 500,
                message: `OAuth 오류 발생: ${err.message}`,
            }
        })
    }
})


module.exports = router;