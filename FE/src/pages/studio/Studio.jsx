// Studio.jsx
// 메인 서비스 페이지
// Author: Junghyun Park
// Date: 2025-07-28

import React, { useRef, useEffect, useState, useLayoutEffect } from 'react';
import { useBroadcastStore } from '@/stores/broadcastStore';
import StudioVideoSettingModal from '@/pages/studio/StudioVideoSettingModal';
import StudioVoiceSettingModal from '@/pages/studio/StudioVoiceSettingModal';
import StudioLogModal from '@/pages/studio/StudioLogModal';
import StudioHeader from '@/components/common/Studio-Header';
import StudioFooter from '@/components/common/Studio-Footer';

function useScrollDirection(throttleDelay = 200) {
  const [showHeader, setShowHeader] = useState(true);
  const lastScrollY = useRef(0);
  const throttleTimeout = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY.current) {
        setShowHeader(false); // scroll down
      } else {
        setShowHeader(true); // scroll up
      }
      lastScrollY.current = currentScrollY;
    };

    const throttledScroll = () => {
      if (throttleTimeout.current === null) {
        throttleTimeout.current = setTimeout(() => {
          handleScroll();
          throttleTimeout.current = null;
        }, throttleDelay);
      }
    };

    window.addEventListener('scroll', throttledScroll);
    return () => window.removeEventListener('scroll', throttledScroll);
  }, [throttleDelay]);

  return showHeader;
}

function Studio() {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const [logs, setLogs] = useState([]);
  
  const footerRef = useRef(null);
  const [footerHeight, setFooterHeight] = useState(0);

  const isCameraOn = useBroadcastStore((state) => state.isCameraOn);

  // 헤더 관련
  const showHeader = useScrollDirection();
  const headerRef = useRef(null);
  const [headerHeight, setHeaderHeight] = useState(96); // 기본 fallback

  useLayoutEffect(() => {
    if (headerRef.current) {
      setHeaderHeight(headerRef.current.offsetHeight);
    }
  }, []);

  // 캠 ON/OFF 처리
  useEffect(() => {
    let stream;
    if (isCameraOn) {
      navigator.mediaDevices
        .getUserMedia({
          video: { frameRate: { ideal: 30, max: 30 } },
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

  // 로그 테스트용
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
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{paddingBottom: `${footerHeight}px`}}>

      <div className="bg-zinc-900 text-white min-h-screen relative">
        {/* 헤더 (sticky + 슬라이딩) */}
        <div
          ref={headerRef}
          className={`
            sticky top-0 z-50
            transition-transform duration-300 ease-in-out
            ${showHeader ? 'translate-y-0' : '-translate-y-full'}
            bg-zinc-800
          `}
        >
          <StudioHeader />
        </div>

        <div>
          {/* 타이틀 */}
          <div className="flex flex-row w-full gap-x-6 items-center h-12 px-5">
            <div className="w-full text-center text-xl font-bold text-zinc-500">원본 화면</div>
            <div className="w-full text-center text-xl font-bold text-zinc-500">송출 중인 화면</div>
          </div>

          {/* 비디오 영역 */}
          <div className="flex flex-row w-full gap-x-6 items-center justify-center px-3">
            <div className="relative flex justify-center items-center w-full h-auto">
              <div className="relative bg-black w-full max-w-[calc(100vh*16/9)] aspect-video flex items-center justify-center">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
            <div className="relative flex justify-center items-center w-full h-full">
              <div className="relative bg-black w-full max-w-[calc(100vh*16/9)] aspect-video flex items-center justify-center">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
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
                "
              >
                <div className="flex flex-col lg:flex-row gap-3 w-full">
                  <div className="flex flex-row gap-3 w-full lg:w-2/3">
                    <div className="w-full pr-2">
                      <StudioVideoSettingModal />
                    </div>
                    <div className="w-full pr-2">
                      <StudioVoiceSettingModal />
                    </div>
                  </div>
                  <div className="w-full pr-2 lg:w-1/3">
                    <StudioLogModal logs={logs} />
                  </div>
                </div>
              </div>
            </div>

          {/* Footer */}
          <div className='fixed bottom-0 left-0 w-full z-40'>
            <StudioFooter />
          </div>
        </div>
      </div>
    </div>
  );
}

export default Studio;
