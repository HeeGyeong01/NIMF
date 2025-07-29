import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function Footer() {
  const navigate = useNavigate();

  return (
    <footer className="w-full bg-zinc-900 px-4 py-6 flex justify-center">
      <div className="w-full max-w-[1200px] flex flex-col items-center text-sm text-neutral-400 gap-2">
        <div className="w-full grid grid-cols-3 items-center">
          <p className="text-left text-base text-neutral-400">© 2025 NIMF. All rights reserved.</p>

          <div className="flex justify-center gap-2 text-neutral-300 text-sm flex-wrap">
            <span onClick={() => navigate('/nopage')} className="hover:underline cursor-pointer">
              이용약관
            </span>
            <span>|</span>
            <span onClick={() => navigate('/nopage')} className="hover:underline cursor-pointer">
              개인정보 처리방침
            </span>
            <span>|</span>
            <span onClick={() => navigate('/nopage')} className="hover:underline cursor-pointer">
              판매 및 환불
            </span>
            <span>|</span>
            <span onClick={() => navigate('/nopage')} className="hover:underline cursor-pointer">
              법적 고지
            </span>
          </div>

          <div className="text-right text-neutral-300 text-sm">대한민국</div>
        </div>

        <div className="w-full text-sm leading-relaxed text-neutral-400 mt-1 text-left">
          <p>
            Be 효율 | NIMF - Not In My Frame | 대표자명: 김준혁 (
            <span className="underline text-neutral-600">Peridot Kim</span>) | 주소: 서울 강남구
            테헤란로 212 | 전화: 010-0000-0000
          </p>
          <p>사업자등록번호: 000-00-0000 | 호스팅 서비스 제공: NIMF Inc.</p>
        </div>
      </div>
    </footer>
  );
}
