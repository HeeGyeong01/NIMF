// Studio.jsx
// 메인 서비스 페이지
// Author: Junghyun Park
// Date: 2025-08-04

import React, { useRef, useEffect, useState, useLayoutEffect } from 'react';
import { useBroadcastStore } from '@/stores/broadcastStore';
import { useAuthStore } from '@/stores/authStore';

import StudioVideoSettingModal from '@/pages/studio/StudioVideoSettingModal';
import StudioVoiceSettingModal from '@/pages/studio/StudioVoiceSettingModal';
import StudioLogModal from '@/pages/studio/StudioLogModal';
import StudioHeader from '@/components/common/Studio-Header';
import StudioFooter from '@/components/common/Studio-Footer';
import PresetModal from '@/modals/PresetModal';

function useScrollDirection(throttleDelay = 200) {
  const [showHeader, setShowHeader] = useState(true);
  const lastScrollY = useRef(0);
  const throttleTimeout = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY.current) {
        setShowHeader(false);
      } else {
        setShowHeader(true);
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
  const footerRef = useRef(null);
  const headerRef = useRef(null);

  const [logs, setLogs] = useState([]);
  const [footerHeight, setFooterHeight] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(96);

  const isCameraOn = useBroadcastStore((state) => state.isCameraOn);

  // 🔽 Auth Store 연동
  const isNewUser = useAuthStore((s) => s.isNewUser);
  const setIsNewUser = useAuthStore((s) => s.setIsNewUser);
  const user = useAuthStore((s) => s.user);

  const [isPresetOpen, setIsPresetOpen] = useState(false);
  const showHeader = useScrollDirection();

  // ✅ Preset 모달 자동 열기 (isNewUser일 때 딱 한 번 열고 바로 false 처리)
  useEffect(() => {
    if (isNewUser) {
      setIsPresetOpen(true);
      setIsNewUser(false); // 🔥 무한 렌더링 방지
    }
  }, [isNewUser]);

  const handlePresetClose = () => {
    setIsPresetOpen(false);
  };

  // ✅ Footer 높이 측정
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => {
      if (footerRef.current) {
        setFooterHeight(footerRef.current.offsetHeight);
      }
    });

    if (footerRef.current) {
      observer.observe(footerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // ✅ Header 높이 측정
  useLayoutEffect(() => {
    if (headerRef.current) {
      setHeaderHeight(headerRef.current.offsetHeight);
    }
  }, []);

  // ✅ 캠 ON/OFF 처리
  useEffect(() => {
    let stream;
    if (isCameraOn) {
      navigator.mediaDevices
        .getUserMedia({ video: { frameRate: { ideal: 30, max: 30 } }, audio: false })
        .then((mediaStream) => {
          stream = mediaStream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
        })
        .catch((err) => {
          console.error('웹캠 연결 실패:', err);
        });
    } else {
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }
    }

    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [isCameraOn]);

  // ✅ 로그 더미 추가
  useEffect(() => {
    const interval = setInterval(() => {
      setLogs((prev) => [
        ...prev,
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
    <div className="min-h-screen bg-zinc-900 text-white flex flex-col relative">
      {/* ✅ 고정 헤더 */}
      <div
        ref={headerRef}
        className={`sticky top-0 z-50 transition-transform duration-300 ease-in-out ${
          showHeader ? 'translate-y-0' : '-translate-y-full'
        } bg-zinc-800`}
      >
        <StudioHeader />
      </div>

      {/* ✅ 스크롤 콘텐츠 */}
      <div className="flex-1 overflow-auto" style={{ paddingBottom: `${footerHeight}px` }}>
        <div className="sticky top-0 z-100">
          <div className="flex flex-row w-full gap-x-6 items-center h-12 px-5">
            <div className="w-full text-center text-xl font-bold text-zinc-500">원본 화면</div>
            <div className="w-full text-center text-xl font-bold text-zinc-500">송출 중인 화면</div>
          </div>

          <div className="flex flex-row w-full gap-x-6 items-center justify-center px-3">
            <div className="relative flex justify-center items-center w-full h-auto">
              <div className="bg-black w-full max-w-[calc(100vh*16/9)] aspect-video flex items-center justify-center">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
            <div className="relative flex justify-center items-center w-full h-auto">
              <div className="bg-black w-full max-w-[calc(100vh*16/9)] aspect-video flex items-center justify-center">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 설정/로그 섹션 */}
        <div className="fixed bottom-[60px] left-0 w-full z-40 px-3 py-3 bg-zinc-900">
          <div className="flex flex-col lg:flex-row gap-3 w-full">
            <div className="flex flex-row gap-3 w-full">
              <div className="w-full">
                <StudioVideoSettingModal />
              </div>
              <div className="w-full">
                <StudioVoiceSettingModal />
              </div>
            </div>
            <div className="w-full">
              <StudioLogModal logs={logs} />
            </div>
          </div>
        </div>
      </div>

      {/* ✅ 고정 Footer */}
      <div ref={footerRef} className="fixed bottom-0 left-0 w-full z-40">
        <StudioFooter />
      </div>

      {/* ✅ Preset Modal */}
      <PresetModal
        isOpen={isPresetOpen}
        onClose={handlePresetClose}
        name={user?.first_name || '방송인'}
      />
    </div>
  );
}

export default Studio;
