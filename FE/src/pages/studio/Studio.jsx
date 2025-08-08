// Studio.jsx
// 메인 서비스 페이지
// Author: Junghyun Park
// Update: 2025-08-08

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
import FilteringSettingModal from '@/modals/filtering-setting-modal/FilteringSettingModal';
import ConfirmModal from '@/modals/ConfirmModal';
import YouTubeSettingModal from '@/modals/YoutubeSettingModal';

function useScrollDirection(throttleDelay = 200) {
  const [showHeader, setShowHeader] = useState(true);
  const lastScrollY = useRef(0);
  const throttleTimeout = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setShowHeader(currentScrollY <= lastScrollY.current);
      lastScrollY.current = currentScrollY;
    };

    const throttledScroll = () => {
      if (!throttleTimeout.current) {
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
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);

  const isRecording = useBroadcastStore((s) => s.isRecording);
  const isCameraOn = useBroadcastStore((s) => s.isCameraOn);

  const { remoteStream, localStream } = useWebrtcStore();
  const { clearStreams, reset: resetWebrtc } = useWebrtcStore();

  const headerRef = useRef(null);
  const footerRef = useRef(null);
  const logSectionRef = useRef(null);
  const labelBarRef = useRef(null);

  const [headerHeight, setHeaderHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  const [logSectionHeight, setLogSectionHeight] = useState(0);
  const [labelBarHeight, setLabelBarHeight] = useState(0);

  const [logs, setLogs] = useState([]);
  const showHeader = useScrollDirection();
  const [isMobileLandscape, setIsMobileLandscape] = useState(false);

  const isNewUser = useAuthStore((s) => s.isNewUser);
  const setIsNewUser = useAuthStore((s) => s.setIsNewUser);
  const user = useAuthStore((s) => s.user);

  const [isPresetOpen, setIsPresetOpen] = useState(true);
  const [isSettingOpen, setIsSettingOpen] = useState(false);
  const [saveConfirmModalOpen, setSaveConfirmModalOpen] = useState(true);
  const [saveConfirmModalProps, setSaveConfirmModalProps] = useState({
    title: '원본 영상 저장',
    body: '방송이 종료된 후 원본 영상을 저장할까요?',
    confirmText: '확인',
    cancelText: '취소',
    onConfirm: () => {},
    onCancel: () => {},
  });

  const openSaveConfirmModal = ({ title, body, confirmText, cancelText, onConfirm }) => {
    setSaveConfirmModalProps({
      title,
      body,
      confirmText,
      cancelText,
      onConfirm,
      onCancel: () => setSaveConfirmModalOpen(false),
    });
    setSaveConfirmModalOpen(true);
  };

  // 유튜브 송출 관련 로컬 상태
  const [youtubeConfig, setYoutubeConfig] = useState({
    streamList: null,
    selectedStreamId: null,
    title: '',
    description: '',
    category: '',
    isMadeForKids: false,
    accessToken: '',
  });
  const [isYoutubeModalOpen, setIsYoutubeModalOpen] = useState(false);
  const [isStreamingConfirmOpen, setIsStreamingConfirmOpen] = useState(false);

  // Preset 모달 열기
  useEffect(() => {
    if (isNewUser) {
      setIsPresetOpen(true);
      setIsNewUser(false);
    }
  }, [isNewUser]);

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

  useEffect(() => {
    const initWebRTC = async () => {
      try {
        await connect();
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
    if (isCameraOn && localStream) {
      localVideoRef.current.srcObject = localStream;
    } else {
      localVideoRef.current.srcObject = null;
    }
  }, [isCameraOn, localStream]);

  useEffect(() => {
    if (isCameraOn && remoteStream && remoteVideoRef.current && !remoteVideoRef.current.srcObject) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [isCameraOn, remoteStream]);

  useEffect(() => {
    if (!isCameraOn && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
  }, [isCameraOn]);

  useEffect(() => {
    if (localStream) {
      localStream.getTracks().forEach((track) => {
        track.enabled = isCameraOn;
      });
    }
  }, [isCameraOn, localStream]);

  useEffect(() => {
    const interval = setInterval(() => {
      setLogs((prev) => [
        ...prev,
        {
          type: 'video',
          category: '날카로운 도구',
          detail: '칼',
          time: new Date().toLocaleTimeString(),
        },
      ]);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const checkOrientation = () => {
      const isLandscape = window.innerWidth > window.innerHeight;
      const isMobile = window.innerWidth <= 1024;
      setIsMobileLandscape(isLandscape && isMobile);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  useEffect(() => {
    if (!localStream) return;
    if (isRecording) {
      const recorder = new MediaRecorder(localStream, {
        mimeType: 'video/webm;codecs=vp9,opus',
      });
      recordedChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `녹화본_${new Date().toISOString()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
    } else {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    }
  }, [isRecording, localStream]);

  return (
    <div className="min-h-screen bg-zinc-900 text-white flex flex-col relative overflow-x-hidden overflow-y-auto">
      {/* 헤더 */}
      <div
        ref={headerRef}
        className={`sticky top-0 z-50 transition-transform duration-300 ease-in-out ${
          showHeader ? 'translate-y-0' : '-translate-y-full'
        } bg-zinc-800`}
      >
        <StudioHeader
          onOpenSettingModal={() => setIsSettingOpen(true)}
          youtubeConfig={youtubeConfig}
          setYoutubeConfig={setYoutubeConfig}
          setIsYouTubeSettingOpen={setIsYoutubeModalOpen}
        />
      </div>

      {/* 본문 */}
      <div
        className="flex-1 flex flex-col"
        style={{ minHeight: `calc(100vh - ${footerHeight}px)` }}
      >
        <div ref={labelBarRef} className="flex w-full gap-x-6 items-center h-12 px-2">
          <div className="w-full text-center text-xl font-bold text-zinc-500">원본 화면</div>
          <div className="w-full text-center text-xl font-bold text-zinc-500">송출 중인 화면</div>
        </div>

        {/* 영상 */}
        <div className="flex w-full items-center justify-center gap-x-6 px-3">
          {[localVideoRef, remoteVideoRef].map((ref, i) => (
            <div
              key={i}
              className="w-full flex items-center justify-center"
              style={
                isMobileLandscape
                  ? undefined
                  : {
                      height: `calc(100vh - ${
                        headerHeight + footerHeight + logSectionHeight + labelBarHeight
                      }px)`,
                    }
              }
            >
              <div
                style={{
                  aspectRatio: '16 / 9',
                  width: '100%',
                  maxHeight: '100%',
                  backgroundColor: 'black',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <video
                  ref={ref}
                  autoPlay
                  muted={ref === localVideoRef}
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          ))}
        </div>

        {/* 설정 및 로그 */}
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
        <StudioFooter
          youtubeConfig={youtubeConfig}
          setYoutubeConfig={setYoutubeConfig}
          setIsYouTubeSettingOpen={() => setIsYoutubeModalOpen(true)} // ✅ 이 이름으로!
        />
      </div>

      {/* 모달들 */}
      <PresetModal
        isOpen={isPresetOpen}
        onClose={() => setIsPresetOpen(false)}
        name={user?.first_name || '방송인'}
      />
      <FilteringSettingModal
        isOpen={isSettingOpen}
        onClose={() => setIsSettingOpen(false)}
        name={user?.first_name || '방송인'}
      />
      <YouTubeSettingModal
        isOpen={isYoutubeModalOpen}
        onClose={() => setIsYoutubeModalOpen(false)}
        youtubeConfig={youtubeConfig}
        setYoutubeConfig={setYoutubeConfig}
        streamList={youtubeConfig?.streamList ?? []}
        onConfirm={() => {
          setIsYoutubeModalOpen(false);
          setIsStreamingConfirmOpen(true); // 송출 확인 단계로 넘어감
        }}
      />
      <ConfirmModal
        isOpen={saveConfirmModalOpen}
        onClose={() => setSaveConfirmModalOpen(false)}
        {...saveConfirmModalProps}
      />
    </div>
  );
}

export default Studio;
