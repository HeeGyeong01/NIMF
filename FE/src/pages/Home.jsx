import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import backgroundImg from "../assets/background.svg";
import startIcon from "../assets/start.svg";
import { useAuthStore } from "../stores/authStore";

import PresetModal from '@/modals/PresetModal'
import FilteringSettingModal from '@/modals/FilteringSettingModal'

function Home() {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuthStore();
  const [isPresetOpen, setIsPresetOpen] = useState(false)
  const [isFilteringSettingOpen, setIsFilteringSettingOpen] = useState(false)

  return (
    <div className="w-full relative flex flex-col items-center overflow-hidden pt-[108px] pb-[108px]">
      <h1 className="text-4xl text-red-500">Home Page</h1>
      <button onClick={() => navigate('/studio')}>Go to Studio</button>
      <button onClick={() => navigate('/login')}>Go to Login</button>
      {/* <button onClick={() => navigate('/pricing')}>Go to Pricing</button> */}
      <button onClick={() => setIsPresetOpen(true)}>모달 열기</button>
      <PresetModal
        isOpen={isPresetOpen}
        onClose={() => setIsPresetOpen(false)}
        name = "SSAFY"
      />
      <button onClick={() => setIsFilteringSettingOpen(true)}>filtering setting 열기</button>
      <FilteringSettingModal
        isOpen={isFilteringSettingOpen}
        onClose={() => setIsFilteringSettingOpen(false)}  // 모달 닫는 함수 (모달이 열렸는지 아닌지의 state 값을 반영)
        name = "SSAFY"
      />
      {/* 배경 이미지 */}
      <img
        src={backgroundImg}
        className="w-[807px] h-[807px] absolute top-[190px] left-1/2 -translate-x-1/2 origin-center rotate-0 opacity-100 pointer-events-none z-[-10]"
        alt="background"
      />

      {/* Hero Section */}
      <div className="w-[1200px] h-[352px] flex flex-col items-center justify-between gap-8">
        <div className="text-3xl font-bold text-neutral-50 text-center">
          싫은 건 프레임 밖으로!
        </div>
        <div className="flex flex-col items-center gap-6">
          <div className="text-7xl font-extrabold leading-[72px] text-neutral-50 text-center font-['Orbitron']">
            Not In My Frame - NIMF
          </div>
          <div className="text-base font-medium leading-normal text-neutral-50 text-center">
            NIMF는 당신의 스트리밍을 보호하는 AI 필터링 솔루션입니다.
            <br />
            방송 중 욕설, 얼굴 노출, 원치 않는 물건들을 실시간으로 감지하고
            자동으로 처리해주는 NIMF와 함께 걱정 없이 방송하세요!
          </div>
        </div>
        <div className="px-7 py-3.5 bg-neutral-50 rounded-[99px] inline-flex justify-center items-center gap-2.5">
  <div className="justify-start text-zinc-900 text-2xl font-extrabold leading-loose hover:cursor-pointer" onClick={() => navigate(isLoggedIn ? "/pricing" : "/login")}>사용하러 가기</div>
</div>
      </div>

      {/* 서비스 지표 섹션 */}
      <div className="w-[1200px] h-[144px] mt-[108px] flex justify-between items-center">
        {[
          { title: "100M", desc: "Service Users" },
          { title: "4.75+", desc: "Rating" },
          { title: "20M", desc: "Streamed Hours" },
          { title: "40+", desc: "Partners" },
        ].map((stat, index) => (
          <div
            key={index}
            className="flex flex-col items-center justify-center bg-zinc-900/50 rounded-2xl w-[280px] h-full"
          >
            <div className="text-3xl font-medium text-neutral-50 text-center">
              {stat.title}
            </div>
            <div className="text-base font-medium text-zinc-300 text-center">
              {stat.desc}
            </div>
          </div>
        ))}
      </div>

      {/* 시연 영상 섹션 */}
      <div className="w-[1200px] h-[746px] mt-[108px] flex flex-col items-start gap-5">
        <div className="w-96 flex flex-col items-start gap-2">
          <div className="text-2xl font-bold text-neutral-400">시연 영상</div>
          <div className="text-base font-normal text-neutral-400">
            실시간 블러. 자동 음소거. 누구보다 빠르게, 누구보다 정확하게. 이게 바로 NIMF입니다.
          </div>
        </div>
        <div className="w-full h-[675px] bg-zinc-800 relative rounded-xl overflow-hidden flex justify-center items-center">
          <img
            src={startIcon}
            alt="재생 버튼"
            className="w-24 h-24 cursor-pointer"
            onClick={() => alert("영상 추가 예정")}
          />
        </div>
      </div>
    </div>
  );
}

export default Home;