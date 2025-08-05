// Studio.jsx
// 메인 서비스 페이지
// Author: Junghyun Park
// Date: 2025-07-28

import React, { useRef, useEffect, useState, useLayoutEffect } from 'react';
import { useBroadcastStore } from '@/stores/broadcastStore';
import { useAuthStore } from '@/stores/authStore';

import { useWebrtcStore } from '@/stores/webrtcStore';
import { connect, disconnect } from '@/services/webrtc/webrtcService';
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

  const headerRef = useRef(null);
  const footerRef = useRef(null);
  const logSectionRef = useRef(null);
  const labelBarRef = useRef(null);

  const [headerHeight, setHeaderHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  const [logSectionHeight, setLogSectionHeight] = useState(0);
  const [labelBarHeight, setLabelBarHeight] = useState(0);

  const [logs, setLogs] = useState([]);
  const isCameraOn = useBroadcastStore((state) => state.isCameraOn);
  // WebRTC 관련 상태들
  const {
    remoteStream,
    localStream,
  } = useWebrtcStore();
  
  // WebRTC 관련 액션들
  const {
    clearStreams,
    reset: resetWebrtc,
  } = useWebrtcStore();

  const isNewUser = useAuthStore((s) => s.isNewUser);
  const setIsNewUser = useAuthStore((s) => s.setIsNewUser);
  const user = useAuthStore((s) => s.user);

  const [isPresetOpen, setIsPresetOpen] = useState(false);
  const showHeader = useScrollDirection();

  const [isMobileLandscape, setIsMobileLandscape] = useState(false);
  // const videoAreaHeight = calc(100vh - ${headerHeight + footerHeight + logSectionHeight + labelBarHeight}px);
  
  // WebRTC 초기화
  
  useEffect(() => {
    if (isNewUser) {
      setIsPresetOpen(true);
      setIsNewUser(false);
    }
  }, [isNewUser]);

  const handlePresetClose = () => setIsPresetOpen(false);

  useLayoutEffect(() => {
    if (headerRef.current) setHeaderHeight(headerRef.current.offsetHeight);
    if (labelBarRef.current) setLabelBarHeight(labelBarRef.current.offsetHeight);
  }, []);

  useLayoutEffect(() => {
    const resizeFooter = new ResizeObserver(() => {
      if (footerRef.current) setFooterHeight(footerRef.current.offsetHeight);
    });
    if (footerRef.current) resizeFooter.observe(footerRef.current);
    return () => resizeFooter.disconnect();
  }, []);

  useLayoutEffect(() => {
    const resizeLog = new ResizeObserver(() => {
      if (logSectionRef.current) setLogSectionHeight(logSectionRef.current.offsetHeight);
    });
    if (logSectionRef.current) resizeLog.observe(logSectionRef.current);
    return () => resizeLog.disconnect();
  }, []);

  // WebRTC 초기화
  useEffect(() => {
    if (!user?.access_token) return;
    
    const initWebRTC = async () => {
      try {
        await connect("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2ODhhZjc1YjRmMWRkZGRkMzIwYWZhOWQiLCJlbWFpbCI6ImJlYXJzMDgxODg3QGdtYWlsLmNvbSIsIm5hbWUiOiLquYDspIDtmIEgKFvshJzsmrhfM-uwmF9BMzA5Xe2MgOyepSkiLCJpYXQiOjE3NTQzNTY0MDksImV4cCI6MTc1NDM2MzYwOX0.vjEReT4_HjBI9B3q8Kxc7WRG6IDP4sw-KPsa3_FQxfk");
      } catch (error) {
        console.error('WebRTC 연결 실패:', error);
      }
    };
    
    initWebRTC();
    
    return () => {
      disconnect();
      clearStreams();
      resetWebrtc();
    };
  }, []);

  useEffect(() => {
    if (!user?.access_token) return;
    
    const initWebRTC = async () => {
      try {
        await connect("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2ODhhZjc1YjRmMWRkZGRkMzIwYWZhOWQiLCJlbWFpbCI6ImJlYXJzMDgxODg3QGdtYWlsLmNvbSIsIm5hbWUiOiLquYDspIDtmIEgKFvshJzsmrhfM-uwmF9BMzA5Xe2MgOyepSkiLCJpYXQiOjE3NTQzNTY0MDksImV4cCI6MTc1NDM2MzYwOX0.vjEReT4_HjBI9B3q8Kxc7WRG6IDP4sw-KPsa3_FQxfk");
      } catch (error) {
        console.error('WebRTC 연결 실패:', error);
      }
    };
    
    initWebRTC();
    
    return () => {
      disconnect();
      clearStreams();
      resetWebrtc();
    };
  }, []);

  // 카메라 상태 변경
  useEffect(() => {
    console.log('isCameraOn:', isCameraOn);
    console.log('localStream:', localStream);
    
    if (isCameraOn && localStream) {
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStream;
      }
    } else {
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }
    }
  }, [isCameraOn, localStream]);

  // 원격 스트림 연결
  useEffect(() => {
    if (remoteStream && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // 테스트용 로깅 코드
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

  useEffect(() => {
  const checkOrientation = () => {
    const isLandscape = window.innerWidth > window.innerHeight;
    const isMobile = window.innerWidth <= 1024; // 필요시 조건 조정
    setIsMobileLandscape(isLandscape && isMobile);
  };

  checkOrientation(); // 초기 실행
  window.addEventListener('resize', checkOrientation);
  return () => window.removeEventListener('resize', checkOrientation);
}, []);


  return (
    <div className="min-h-screen bg-zinc-900 text-white flex flex-col relative overflow-x-hidden overflow-y-auto">
      {/* 헤더 */}
      <div
        ref={headerRef}
        className={`sticky top-0 z-50 transition-transform duration-300 ease-in-out ${
          showHeader ? 'translate-y-0' : '-translate-y-full'
        } bg-zinc-800`}
      >
        <StudioHeader />
      </div>

      {/* 본문 전체 scroll 대상 */}
      <div className="flex-1 flex flex-col" style={{ minHeight: `calc(100vh - ${footerHeight}px)` }}>
        {/* 제목줄 */}
        <div ref={labelBarRef} className="flex w-full gap-x-6 items-center h-12 px-2">
          <div className="w-full text-center text-xl font-bold text-zinc-500">원본 화면</div>
          <div className="w-full text-center text-xl font-bold text-zinc-500">송출 중인 화면</div>
        </div>

      {/* 비디오 영역 */}
      <div
        className="flex w-full items-center justify-center gap-x-6 px-3">
      {/* 로컬 비디오 */}
      <div
        className="w-full flex items-center justify-center"
        style={
          isMobileLandscape
            ? undefined
            : {
                height: `calc(100vh - ${headerHeight + footerHeight + logSectionHeight + labelBarHeight}px)`,
              }
        }
      >
        <div
          style={{
            aspectRatio: '16 / 9',
            width: '100%',
            maxHeight: '100%',
            backgroundColor: 'black', // 영상 없을 때도 검은 화면 유지
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      {/* 원격 비디오 */}
      <div
        className="w-full flex items-center justify-center"
        style={
          isMobileLandscape
            ? undefined
            : {
                height: `calc(100vh - ${headerHeight + footerHeight + logSectionHeight + labelBarHeight}px)`,
              }
        }
      >
        <div
          style={{
            aspectRatio: '16 / 9',
            width: '100%',
            maxHeight: '100%',
            backgroundColor: 'black', // 영상 없을 때도 검은 화면 유지
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-contain bg-black"
          />
        </div>
      </div>
      </div>

        {/* 설정/로그 섹션 */}
        <div
          ref={logSectionRef}
          className={`mt-4 px-3 py-3 bg-zinc-900 z-40 w-full ${
            isMobileLandscape ? '' : 'fixed bottom-0'
          }`}
          style={{ marginBottom: `${footerHeight}px` }}
        >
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

      {/* 푸터 */}
      <div ref={footerRef} className="fixed bottom-0 left-0 w-full z-40">
        <StudioFooter />
      </div>

      {/* Preset */}
      <PresetModal
        isOpen={isPresetOpen}
        onClose={handlePresetClose}
        name={user?.first_name || '방송인'}
      />
    </div>
  );
}

export default Studio;
