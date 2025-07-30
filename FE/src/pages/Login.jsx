// Login.jsx
// 로그인 페이지
// Author: Junghyun Park
// Date: 2025-07-25

import React from 'react';
import GoogleLogo from '../assets/logos/google_logo_login.svg';
import KakaoTalkLogo from '../assets/logos/KakaoTalk_logo_login.svg';
import NaverLogo from '../assets/logos/naver_logo_login.svg';

const Login = () => {
  return (
    <div className="flex-grow flex flex-col min-h-screen justify-center items-center bg-zinc-900">
      {/* 로그인 메인 카드 */}
      <main className="w-[480px] flex flex-col items-center gap-12 py-[120px]">
        {/* 로고 및 설명 */}
        <div className="flex flex-col gap-2 items-center w-full">
          <h1 className="text-5xl font-black text-emerald-400 w-full text-center">NIMF</h1>
          <p className="text-base text-zinc-400 text-center">
            님프는 별도의 회원가입 없이 사용할 수 있어요!
          </p>
        </div>

        {/* 로그인 버튼들 */}
        <div className="flex flex-col gap-6 w-full">
          <button className="relative bg-zinc-800 rounded-xl px-6 py-6 flex items-center justify-center w-full">
            <span className="text-2xl font-bold text-zinc-50">구글로 시작하기</span>
            <img
              src={GoogleLogo}
              alt="google"
              className="absolute left-8 top-1/2 -translate-y-1/2 w-10 h-10"
            />
          </button>

          <button className="relative bg-zinc-800 rounded-xl px-6 py-6 flex items-center justify-center w-full">
            <span className="text-2xl font-bold text-zinc-50">네이버로 시작하기</span>
            <img
              src={NaverLogo}
              alt="naver"
              className="absolute left-8 top-1/2 -translate-y-1/2 w-10 h-10"
            />
          </button>

          <button className="relative bg-zinc-800 rounded-xl px-6 py-6 flex items-center justify-center w-full">
            <span className="text-2xl font-bold text-zinc-50">카카오로 시작하기</span>
            <img
              src={KakaoTalkLogo}
              alt="kakao"
              className="absolute left-8 top-1/2 -translate-y-1/2 w-10 h-10"
            />
          </button>
        </div>
      </main>
    </div>
  );
};

export default Login;
