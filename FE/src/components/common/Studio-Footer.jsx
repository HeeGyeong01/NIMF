// Studio-Footer.jsx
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

  const sessionId = useWebrtcStore((s) => s.sessionId);

  const liveTime = useRef(0);
  const intervalRef = useRef(null);
  const [, forceUpdate] = useState(0);

  const [pendingStart, setPendingStart] = useState(false);
  const isStartingRef = useRef(false);

  const API_BASE = import.meta.env.VITE_AI_BASE_URL || 'http://localhost:5002';
  const USE_WEBRTC_BRIDGE = true; // 서버가 /stream/webrtc/init/answer 쓰면 true, 옛날 /stream/start면 false

  const extractStreamKey = (cfg) => {
    const list = cfg?.streamList;
    const selectedId = cfg?.selectedStreamId;
    if (!Array.isArray(list) || list.length === 0 || !selectedId) return null;
    const selected = list.find((s) => s.id === selectedId);
    return selected?.cdn?.ingestionInfo?.streamName ?? null;
  };

  const startStreaming = async (streamKey) => {
    if (!sessionId) {
      alert('세션이 아직 없습니다. (WebRTC 연결 먼저)');
      return;
    }
    try {
      isStartingRef.current = true;

      if (USE_WEBRTC_BRIDGE) {
        // --- WebRTC → 서버(offer) → 브리지 FFmpeg → RTMP ---
        const {
          data: { offer },
        } = await axios.post(`${API_BASE}/stream/webrtc/init`, {
          sessionId,
          streamKey,
        });

        // 브라우저 RTCPeerConnection 가져오기
        const pc = useWebrtcStore.getState().getPeerConnection?.() || window.__nimfPc; // 임시 fallback

        if (!pc) {
          alert('PeerConnection을 찾을 수 없습니다. webrtcService에서 pc를 store에 보관하세요.');
          return;
        }

        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        await axios.post(`${API_BASE}/stream/webrtc/answer`, {
          sessionId,
          answer: { type: answer.type, sdp: answer.sdp },
        });

        console.log('✅ WebRTC→RTMP 송출 시작');
      } else {
        // --- 과거 방식: 단순 /stream/start ---
        const res = await axios.post(`${API_BASE}/stream/start`, {
          sessionId,
          streamKey,
          platform: 'youtube',
        });
        console.log(res.data);
      }
    } catch (err) {
      console.error('송출 시작 실패:', err.response?.data || err.message);
    } finally {
      isStartingRef.current = false;
    }
  };

  const stopStreaming = async () => {
    try {
      await axios.post(`${API_BASE}/stream/stop`, { sessionId });
      console.log('🛑 송출 종료됨');
    } catch (err) {
      console.error('송출 종료 실패:', err.response?.data || err.message);
    }
  };

  const handleLiveToggle = () => {
    if (!isLive) {
      // 목록이 없으면 로그인/조회 유도
      const list = youtubeConfig?.streamList; // null | [] | [...]
      if (list == null) {
        alert('YouTube 스트림 목록을 불러오지 않았습니다. 먼저 로그인/조회하세요.');
        setPendingStart(false);
        return;
      }
      // 매번 다시 선택하게: 이전 선택 초기화 → 모달 오픈
      setYoutubeConfig((prev) => ({ ...prev, selectedStreamId: null }));
      setIsYouTubeSettingOpen(true);
      setPendingStart(true);
    } else {
      // 방송 종료
      stopStreaming();
      toggleLive();
      setIsYouTubeSettingOpen(false);
    }
  };

  // 모달에서 선택 완료되면 자동 시작
  useEffect(() => {
    if (!pendingStart || isLive || isStartingRef.current) return;
    const key = extractStreamKey(youtubeConfig);
    if (!key) return; // 아직 선택 전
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

  // 마이크 권한 체크(송출용 아님)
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
          <img src={isCameraOn ? cameraOnIcon : cameraOffIcon} className="w-5 h-5" alt="camera" />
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
          <img src={isMicOn ? micOnIcon : micOffIcon} className="w-5 h-5" alt="mic" />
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

          {/* 녹화 버튼 필요시 복구 */}
        </div>
      </div>
    </footer>
  );
}
