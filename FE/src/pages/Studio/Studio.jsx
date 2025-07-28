// Studio.jsx
// 메인 서비스 페이지
// Author: Junghyun Park
// Date: 2025-07-28

import React, { useRef, useEffect, useState } from 'react';
import StudioVideoSettingModal from '@/pages/Studio/StudioVideoSettingModal';
import StudioVoiceSettingModal from '@/pages/Studio/StudioVoiceSettingModal';
import StudioLogModal from '@/pages/Studio/StudioLogModal';
// import { useAuthStore } from "@//stores/authStore";

function Studio() {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const [logs, setLogs] = useState([]);
  // const { user, isLoggedIn } = useAuthStore();

  useEffect(()=>{
    // 웹 캠 연결
    navigator.mediaDevices.getUserMedia({ video:true, audio:false })
      .then((stream)=>{
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      })
      .catch((err) => {
        console.error("웹 캠 스트림 연결 실패:", err);
      });
  }, []);

  useEffect(() => {
  const interval = setInterval(() => {
    setLogs((prevLogs) => [
      ...prevLogs,
      {
        type: "영상",
        message: "날카로운 도구 (칼) 이 감지되었습니다.",
        time: new Date().toLocaleTimeString(),
      },
    ]);
  }, 3000); // 3초마다 로그 추가, 테스트용

  return () => clearInterval(interval);
}, []);

  return (
    <div className="bg-zinc-900 flex flex-col gap-0 items-start justify-start h-[940px] relative overflow-hidden">

      <div className="flex flex-row w-full gap-x-6 items-center py-3">
        <div class="w-full flex items-center justify-center text-center text-xl font-bold text-zinc-500">원본 화면</div>
        <div class="w-full flex items-center justify-center text-center text-xl font-bold text-zinc-500">송출 중인 화면</div>
      </div>

      <div className="flex flex-row w-full h-full gap-x-6 items-center justify-center px-5">
        {/* 로컬 웹캠 */}
        <div className='relative flex justify-center items-center w-full h-full'>
          <div className="flex items-center justify-center bg-black w-full h-full max-w-[calc(100vh*16/9)]">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="aspect-video max-w-full max-h-full object-contain"
            />
          </div>
        </div>
        {/* 송출 영상 */}
        <div className='relative flex justify-center items-center w-full h-full '>
          <div className="flex items-center justify-center bg-black w-full h-full max-w-[calc(100vh*16/9)]">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="aspect-video max-w-full max-h-full object-contain "
            />
          </div>
        </div>
      </div>

      {/* 설정, 로그창 */}
      <div className="flex flex-row items-center justify-start w-full shrink-0 relative gap-3 px-5 py-3">
        {/* 설정창 */}
        <div className="flex flex-row gap-3 items-center justify-start w-full relative">
          {/* 영상 설정창 */}
          <div className='w-full h-screen'>
            <StudioVideoSettingModal/>
          </div>
          {/* 음성 설정창 */}
          <div className="w-full h-screen">
            <StudioVoiceSettingModal />
          </div>
        </div>

        {/* 로그창 */}
        <div className="w-full h-screen">
          <StudioLogModal logs={logs} />
        </div>
      </div>
      
    </div>

  )
}

export default Studio;