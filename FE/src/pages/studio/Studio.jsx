// Studio.jsx
// 메인 서비스 페이지
// Author: Junghyun Park
// Date: 2025-07-28

import React, { useRef, useEffect, useState } from 'react';
import { useBroadcastStore } from '@/stores/broadcastStore';
import StudioVideoSettingModal from '@/pages/studio/StudioVideoSettingModal';
import StudioVoiceSettingModal from '@/pages/studio/StudioVoiceSettingModal';
import StudioLogModal from '@/pages/studio/StudioLogModal';
import StudioHeader from '@/components/common/Studio-Header';
import StudioFooter from '@/components/common/Studio-Footer';
// import { useAuthStore } from "@//stores/authStore";

function Studio() {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const [logs, setLogs] = useState([]);
  // const { user, isLoggedIn } = useAuthStore();

  const isCameraOn = useBroadcastStore((state) => state.isCameraOn);

  useEffect(() => {
    // 캠 상태가 바뀔 때마다 스트림 ON/OFF 처리
    let stream;

    if (isCameraOn) {
      // 웹캠 연결 (30fps 설정)
      navigator.mediaDevices
        .getUserMedia({
          video: { frameRate: { ideal: 30, max: 30 } }, // fps 설정
          audio: false,
        })
        .then((mediaStream) => {
          stream = mediaStream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
        })
        .catch((err) => {
          console.error('웹 캠 스트림 연결 실패:', err);
        });
    } else {
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [isCameraOn]);

  useEffect(() => {
    const interval = setInterval(() => {
      setLogs((prevLogs) => [
        ...prevLogs,
        {
          type: '영상',
          message: '날카로운 도구 (칼) 이 감지되었습니다.',
          time: new Date().toLocaleTimeString(),
        },
      ]);
    }, 3000); // 3초마다 로그 추가, 테스트용

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="bg-zinc-900 flex flex-col gap-0 items-start justify-start relative overflow-hidden">
      <StudioHeader />
      <div className="flex flex-row w-full gap-x-6 items-center py-3">
        <div className="w-full flex items-center justify-center text-center text-xl font-bold text-zinc-500">
          원본 화면
        </div>
        <div className="w-full flex items-center justify-center text-center text-xl font-bold text-zinc-500">
          송출 중인 화면
        </div>
      </div>

      {/* 비디오 영역 */}
      <div className="flex flex-row w-full gap-x-6 items-center justify-center px-5">
        {/* 로컬 웹캠 */}
        <div className='relative flex justify-center items-center w-full h-auto'>
          <div className="aspect-video relative flex justify-center items-center bg-black w-full h-full max-w-[calc(100vh*16/9)]">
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
        <div className="relative flex justify-center items-center w-full h-full ">
          <div className="aspect-video relative flex justify-center items-center bg-black w-full h-full max-w-[calc(100vh*16/9)]">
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
      <div className="flex flex-col lg:flex-row items-center justify-start w-full shrink-0 relative gap-3 pr-2 px-5 py-3">
        <div
          className="
            py-3 w-full
            overflow-y-auto max-h-[200px]
            [@media(min-height:700px)]:max-h-none
            [@media(min-height:700px)]:overflow-visible
          "
        >
          <div className="flex flex-col lg:flex-row gap-3 w-full">
            {/* 설정 그룹 */}
            <div className="flex flex-row gap-3 w-full lg:w-2/3">
              <div className="w-full pr-2">
                <StudioVideoSettingModal />
              </div>
              <div className="w-full pr-2">
                <StudioVoiceSettingModal />
              </div>
            </div>

            {/* 로그창 */}
            <div className="w-full pr-2 lg:w-1/3">
              <StudioLogModal logs={logs} />
            </div>
          </div>
        </div>
      </div>
      <StudioFooter/>
    </div>
  );
}

export default Studio;
