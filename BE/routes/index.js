/**
 * 메인 라우터
 * @module routes/index
 * @author joon hyeok
 * @date 2025-07-24
 */

// --- 의존성 require ---
const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();

const User = require('../models/user');

// --- 기본 라우트 ---

/**
 * 기본 라우트
 * @route GET /
 * @description 서버 상태 확인을 위한 기본 엔드포인트
 */
router.get('/', (req, res) => {
  res.json({ message: 'Hello World!' });
});

// --- 테스트 라우트 **실제 서비스에는 제외할 것** ---

/**
 * 테스트 회원가입
 * @route POST /test-signup
 * @description 테스트용 사용자 생성 엔드포인트
 * @param {Object} req.body - 요청 본문
 * @param {string} req.body.email - 사용자 이메일
 * @param {string} req.body.name - 사용자 이름
 * @param {string} req.body.firstName - 사용자 이름
 * @param {string} req.body.lastName - 사용자 성
 * @param {string} req.body.picture - 사용자 프로필 이미지
 * @param {string} req.body.pricing - 요금제 (기본값: 'free')
 * @returns {Object} 생성된 사용자 정보
 */
router.post('/test-signup', async (req, res) => {
  try {
    // 요청 데이터 추출
    const { email, name, firstName, lastName, picture, pricing } = req.body;
    
    // 새로운 사용자 생성
    const newUser = new User({
      email,
      name,
      firstName,
      lastName,
      picture,
      pricing: pricing || 'free' // 기본값 설정
    });
    
    // DB에 저장
    const savedUser = await newUser.save();
    
    // 성공 응답
    res.status(201).json({
      success: true,
      message: '사용자가 성공적으로 생성되었습니다.',
      user: savedUser
    });
    
  } catch (error) {
    // 에러 처리
    if (error.code === 11000) {
      // 중복 이메일 에러
      res.status(400).json({
        success: false,
        message: '이미 존재하는 이메일입니다.'
      });
    } else {
      // 기타 에러
      res.status(500).json({
        success: false,
        message: '사용자 생성에 실패했습니다.',
        error: error.message
      });
    }
  }
});

/**
 * 테스트 로그인
 * @route POST /test-login
 * @description 테스트용 로그인 엔드포인트 (고정된 이메일 사용)
 * @returns {Object} JWT 토큰과 사용자 정보
 */
router.post('/test-login', async (req, res) => {
  try {

    // JWT 토큰 생성
    const JWT_SECRET = process.env.JWT_SECRET;

    // "user@example.com" 이메일을 가진 사용자 정보를 users 컬렉션에서 조회
    const testUser = await User.findOne({ email: "user@example.com" });
    console.log(testUser._id);

    const token = jwt.sign(
      {
        userId: testUser._id,
        email: testUser.email,
        name: testUser.name
      },
      JWT_SECRET,
      {
        expiresIn: '24h' // 24시간 유효
      }
    );

    // 성공 응답
    res.json({
      success: true,
      message: '테스트 로그인 성공',
      token: token,
      user: {
        id: testUser._id,
        email: testUser.email,
        name: testUser.name
      }
    });

  } catch (error) {
    console.error('테스트 로그인 에러:', error);
    res.status(500).json({
      success: false,
      message: '토큰 생성에 실패했습니다.',
      error: error.message
    });
  }
});



// --- 모듈 export --- 

/**
 * 라우터를 외부로 내보냅니다.
 * @exports {express.Router} router - Express 라우터
 */
module.exports = router; 