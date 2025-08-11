import { useEffect, useRef, useState } from 'react';
import { useBroadcastStore } from '@/stores/broadcastStore';
import { useWebrtcStore } from '@/stores/webrtcStore';
import axios from 'axios';

import cameraOnIcon from '@/assets/icons/camera-on.svg';
import cameraOffIcon from '@/assets/icons/camera-off.svg';
import micOnIcon from '@/assets/icons/mic-on.svg';
import micOffIcon from '@/assets/icons/mic-off.svg';

import { Button } from '@/components/ui/button';

export default function StudioFooter({ youtubeConfig, setIsYouTubeSettingOpen, setYoutubeConfig }) {
  const {
    isCameraOn,
    isMicOn,
    isLive,
    isRecording,
    toggleCamera,
    toggleMic,
    toggleLive,
    toggleRecording,
  } = useBroadcastStore();

  const liveTime = useRef(0);
  const intervalRef = useRef(null);
  const [, forceUpdate] = useState(0); // 시간 업데이트용 리렌더
  const testKey = import.meta.env.VITE_TEST_KEY; // test용 stream key
  const AI_BASE = import.meta.env.VITE_AI_BASE_URL;
  const sessionId = useWebrtcStore((s) => s.sessionId);
  const [pendingStart, setPendingStart] = useState(false);
  const isStartingRef = useRef(false); // 중복 방지

  // 디버깅: 환경변수 값 확인
  console.log('🔍 환경변수 확인:', {
    VITE_AI_BASE_URL: import.meta.env.VITE_AI_BASE_URL,
    AI_BASE: AI_BASE,
    VITE_TEST_KEY: import.meta.env.VITE_TEST_KEY,
  });

  // 송출 axios
  const startStreaming = async (streamKey) => {
    try {
      isStartingRef.current = true;
      if (!sessionId) {
        console.warn('세션 ID가 아직 없습니다. WebRTC 연결을 먼저 수립하세요.');
        return;
      }
      const res = await axios.post(`${import.meta.env.VITE_AI_BASE_URL}/stream/start`, {
        streamKey,
        sessionId,
        platform: 'google',
      });
      console.log(res.data);
    } catch (err) {
      console.error('송출 시작 실패:', err.response?.data || err.message);
    } finally {
      isStartingRef.current = false;
    }
  };

  const stopStreaming = async () => {
    try {
      if (!sessionId) return;
      const res = await axios.post(`${import.meta.env.VITE_AI_BASE_URL}/stream/stop`);
      console.log(res.data); // 🛑 송출 종료됨
    } catch (err) {
      console.error('송출 종료 실패:', err.response?.data || err.message);
    }
  };

  // ✅ streamKey 추출 (목록 + 선택값만 사용, 수동 입력 없음)
  const extractStreamKey = (cfg) => {
    const list = cfg?.streamList;
    const selectedId = cfg?.selectedStreamId;
    if (!Array.isArray(list) || list.length === 0 || !selectedId) return null;
    const selected = list.find((s) => s.id === selectedId);
    return selected?.cdn?.ingestionInfo?.streamName ?? null;
  };

  const handleLiveToggle = () => {
    console.log('방송 시작 버튼 클릭됨', youtubeConfig);

    const list = youtubeConfig?.streamList; // null | [] | [...]
    if (!isLive) {
      // ✅ 1) 아직 로그인/조회 전이면(= null/undefined) 경고만 띄우고 모달은 열지 않음
      if (list == null) {
        alert('YouTube 스트림 목록을 불러오지 않았습니다. 먼저 로그인/조회하세요.');
        setPendingStart(false);
        return;
      }
      // ✅ 2) 그 외(목록이 있든 비어있든)에는 "항상" 모달 열어서 다시 선택
      setYoutubeConfig((prev) => ({ ...prev, selectedStreamId: null }));
      setIsYouTubeSettingOpen(true);
      setPendingStart(true);
    } else {
      console.log('🛑 방송 종료');
      stopStreaming();
      toggleLive();
      setIsYouTubeSettingOpen(false);
    }
  };

  useEffect(() => {
    if (!pendingStart) return;
    if (isLive) return;
    if (isStartingRef.current) return;

    const key = extractStreamKey(youtubeConfig);
    if (!key) return; // 아직 선택 완료 전

    console.log('✅ 모달 선택 감지 → 자동 시작:', key);
    startStreaming(key);
    toggleLive();
    setPendingStart(false);
    setIsYouTubeSettingOpen(false);
  }, [pendingStart, youtubeConfig, isLive, toggleLive, setIsYouTubeSettingOpen]);

  // 타이머
  useEffect(() => {
    if (isLive) {
      intervalRef.current = setInterval(() => {
        liveTime.current += 1;
        forceUpdate((n) => n + 1);
      }, 1000);
    } else {
      clearInterval(intervalRef.current);
      liveTime.current = 0;
      forceUpdate((n) => n + 1);
    }
    return () => clearInterval(intervalRef.current);
  }, [isLive]);

  // 마이크
  useEffect(() => {
    let audioStream;
    if (isMicOn) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => (audioStream = stream))
        .catch((err) => console.error('마이크 연결 실패:', err));
    }
    return () => {
      if (audioStream) audioStream.getTracks().forEach((t) => t.stop());
    };
  }, [isMicOn]);

  const formatTime = (seconds) => {
    const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
    const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  return (
    <footer className="w-full bg-zinc-800 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap justify-between items-center gap-3">
      {/* 왼쪽: 카메라/마이크 */}
      <div className="flex flex-wrap items-center gap-3 min-w-[200px]">
        <Button
          variant={isCameraOn ? 'secondary' : 'outline'}
          size="sm"
          onClick={toggleCamera}
          className={`p-5 rounded-full flex items-center gap-2 cursor-pointer ${
            isCameraOn
              ? 'bg-zinc-700 hover:bg-zinc-600'
              : 'bg-zinc-800 hover:bg-zinc-900 border-zinc-500'
          }`}
        >
          <img
            src={isCameraOn ? cameraOnIcon : cameraOffIcon}
            className="w-5 h-5"
            alt="camera icon"
          />
          <span className="text-zinc-400 text-sm sm:text-base font-semibold">
            {isCameraOn ? '카메라끄기' : '카메라켜기'}
          </span>
        </Button>

        <Button
          variant={isMicOn ? 'secondary' : 'outline'}
          size="sm"
          onClick={toggleMic}
          className={`p-5 rounded-full flex items-center gap-2 cursor-pointer ${
            isMicOn
              ? 'bg-zinc-700 hover:bg-zinc-600'
              : 'bg-zinc-800 hover:bg-zinc-900 border-zinc-500'
          }`}
        >
          <img src={isMicOn ? micOnIcon : micOffIcon} className="w-5 h-5" alt="mic icon" />
          <span className="text-zinc-400 text-sm sm:text-base font-semibold">
            {isMicOn ? '마이크끄기' : '마이크켜기'}
          </span>
        </Button>
      </div>

      {/* 오른쪽: LIVE / 녹화 */}
      <div className="flex flex-wrap items-center sm:gap-5 min-w-[280px] justify-end">
        <div className="flex items-center gap-2 w-28">
          <span
            className={`${
              isLive ? 'text-rose-500' : 'text-zinc-500'
            } sm:text-base text-sm font-bold`}
          >
            LIVE
          </span>
          <span
            className={`text-sm sm:text-base font-bold ${
              isLive ? 'text-zinc-400' : 'text-zinc-500'
            }`}
          >
            {formatTime(liveTime.current)}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            onClick={handleLiveToggle}
            variant="default"
            className={`px-7 py-5 rounded-xl flex items-center text-md sm:text-lg font-bold ${
              isLive
                ? 'bg-rose-500 text-white hover:bg-rose-600'
                : 'bg-emerald-300 text-zinc-900 hover:bg-emerald-400'
            }`}
          >
            {isLive ? '방송 종료' : '방송 시작'}
          </Button>

          {/* <Button
            onClick={toggleRecording}
            variant="default"
            className={`px-5 py-3 sm:px-7 sm:py-5 rounded-xl flex items-center text-md sm:text-lg font-bold ${
              isRecording
                ? 'bg-zinc-600 text-white hover:bg-zinc-700'
                : 'bg-neutral-50 hover:bg-neutral-200 text-zinc-900'
            }`}
          >
            {isRecording ? '녹화 종료' : '녹화 시작'}
          </Button> */}
        </div>
      </div>
    </footer>
  );
}
