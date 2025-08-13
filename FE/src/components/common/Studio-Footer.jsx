// Studio-Footer.simple.jsx
import { useRef, useState } from 'react';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { useBroadcastStore } from '@/stores/broadcastStore';
import { useWebrtcStore } from '@/stores/webrtcStore';

import cameraOnIcon from '@/assets/icons/camera-on.svg';
import cameraOffIcon from '@/assets/icons/camera-off.svg';
import micOnIcon from '@/assets/icons/mic-on.svg';
import micOffIcon from '@/assets/icons/mic-off.svg';

export default function StudioFooterSimple({
  youtubeConfig,
  setYoutubeConfig,
  setIsYouTubeSettingOpen,
}) {
  const { isCameraOn, isMicOn, isLive, toggleCamera, toggleMic, toggleLive } = useBroadcastStore();
  const sessionId = useWebrtcStore((s) => s.sessionId);

  const [pending, setPending] = useState(false);
  const liveTime = useRef(0);

  // ✅ 송출서버(5002) 루트. 절대 /api 붙이지 마세요.
  const STREAM_BASE = import.meta.env.VITE_STREAM_BASE_URL || 'http://localhost:5002';

  const getSelectedStream = () => {
    const list = youtubeConfig?.streamList || [];
    const id = youtubeConfig?.selectedStreamId;
    if (!id) return null;
    return list.find((s) => s.id === id) || null;
  };
  const extractStreamKey = () => getSelectedStream()?.cdn?.ingestionInfo?.streamName ?? null;

  const maskKey = (k) =>
    typeof k === 'string' && k.length > 8 ? `${k.slice(0, 4)}…${k.slice(-4)}` : k;

  // 409일 때만 짧게 재시도하는 helper
  const tryStartOnce = async (payload) => {
    try {
      await axios.post(`${STREAM_BASE}/stream/start`, payload);
      return { ok: true };
    } catch (e) {
      const status = e?.response?.status;
      if (status === 409) return { ok: false, retry: true }; // 브릿지 미준비
      const msg = e?.response?.data?.message || e?.response?.data || e?.message || 'unknown error';
      return { ok: false, retry: false, msg };
    }
  };

  const start = async () => {
    if (!sessionId) {
      alert('세션 ID가 없습니다. 먼저 연결(세션 생성)부터 해주세요.');
      return;
    }
    const streamKey = extractStreamKey();
    if (!streamKey) {
      if (Array.isArray(youtubeConfig?.streamList) && youtubeConfig.streamList.length > 0) {
        setYoutubeConfig?.((p) => ({ ...p, selectedStreamId: null }));
        setIsYouTubeSettingOpen?.(true);
        alert('방송 시작 전, 사용할 스트림을 선택하세요.');
      } else {
        alert('YouTube 스트림 목록을 먼저 불러오세요.');
      }
      return;
    }

    setPending(true);
    const payload = { sessionId, streamKey, platform: 'youtube' };
    console.log('▶️ /stream/start', { ...payload, streamKey: maskKey(streamKey) });

    try {
      // 1차 시도
      let r = await tryStartOnce(payload);
      // 409면 짧게 재시도 (예: 최대 8회, 총 6~7초)
      for (let i = 0; i < 8 && !r.ok && r.retry; i++) {
        await new Promise((res) => setTimeout(res, 800));
        r = await tryStartOnce(payload);
      }
      if (!r.ok) {
        alert(r.msg || '브릿지가 아직 준비되지 않았습니다. 잠시 후 다시 시도하세요.');
        return;
      }
      console.log('✅ start ok');
      toggleLive();
    } finally {
      setPending(false);
    }
  };

  const stop = async () => {
    if (!sessionId) return;
    setPending(true);
    try {
      await axios.post(`${STREAM_BASE}/stream/stop`, { sessionId });
      console.log('🛑 stop ok');
      toggleLive();
    } catch (err) {
      console.error('송출 종료 실패:', err?.response?.data || err?.message);
      alert('송출 종료 실패');
    } finally {
      setPending(false);
    }
  };

  const handleLiveToggle = async () => {
    if (pending) return;
    if (!isLive) await start();
    else await stop();
  };

  const selected = getSelectedStream();
  const selectedLabel =
    selected?.snippet?.title || selected?.name || (selected ? selected.id : '선택 안됨');

  return (
    <footer className="w-full bg-zinc-800 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap justify-between items-center gap-3">
      {/* 좌: 카메라 / 마이크 */}
      <div className="flex flex-wrap items-center gap-3 min-w-[200px]">
        <Button
          variant={isCameraOn ? 'secondary' : 'outline'}
          size="sm"
          onClick={toggleCamera}
          disabled={pending}
          className={`p-5 rounded-full flex items-center gap-2 ${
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
          disabled={pending}
          className={`p-5 rounded-full flex items-center gap-2 ${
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

      {/* 우: 선택 상태 / LIVE / 시작/종료 */}
      <div className="flex flex-wrap items-center sm:gap-5 min-w-[320px] justify-end">
        <div className="hidden sm:flex flex-col items-end mr-3">
          <span className="text-xs text-zinc-500">선택된 스트림</span>
          <button
            type="button"
            className="text-xs text-emerald-300 underline text-right"
            onClick={() => setIsYouTubeSettingOpen?.(true)}
            title="스트림 선택/변경"
          >
            {selectedLabel}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={handleLiveToggle}
            variant="default"
            disabled={!sessionId || pending}
            className={`px-7 py-5 rounded-xl flex items-center text-md sm:text-lg font-bold ${
              isLive
                ? 'bg-rose-500 text-white hover:bg-rose-600'
                : 'bg-emerald-300 text-zinc-900 hover:bg-emerald-400'
            }`}
            title={!sessionId ? '세션 없음 (먼저 연결)' : pending ? '처리 중...' : ''}
          >
            {pending ? '처리 중…' : isLive ? '방송 종료' : '방송 시작'}
          </Button>
        </div>
      </div>
    </footer>
  );
}
