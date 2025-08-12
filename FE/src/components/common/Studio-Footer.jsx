import { useEffect, useRef, useState } from 'react';
import { useBroadcastStore } from '@/stores/broadcastStore';
import { useWebrtcStore } from '@/stores/webrtcStore';
import axios from 'axios';

import cameraOnIcon from '@/assets/icons/camera-on.svg';
import cameraOffIcon from '@/assets/icons/camera-off.svg';
import micOnIcon from '@/assets/icons/mic-on.svg';
import micOffIcon from '@/assets/icons/mic-off.svg';

import { Button } from '@/components/ui/button';

export default function StudioFooter({ logs=[], enableLogExport = false }) {
  // Zustand 상태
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

  // 방송 시간 측정
  const liveTime = useRef(0);
  const intervalRef = useRef(null);
  const [, forceUpdate] = useState(0); // 시간 업데이트용 리렌더
  const testKey = import.meta.env.VITE_TEST_KEY; // test용 stream key
  const AI_BASE = import.meta.env.VITE_AI_BASE_URL;
  const sessionId = useWebrtcStore((s) => s.sessionId);

  // 디버깅: 환경변수 값 확인
  console.log('🔍 환경변수 확인:', {
    VITE_AI_BASE_URL: import.meta.env.VITE_AI_BASE_URL,
    AI_BASE: AI_BASE,
    VITE_TEST_KEY: import.meta.env.VITE_TEST_KEY
  });

  // 송출 axios
  const startStreaming = async (streamKey)=>{
    try {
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
    }
  };
  
  const handleStreamStart = () => {
    startStreaming(testKey);
  }

  const stopStreaming = async () => {
    try {
      if (!sessionId) return;
      const res = await axios.post(`${import.meta.env.VITE_AI_BASE_URL}/stream/stop`, {
        sessionId
      });
      console.log(res.data);  // 🛑 송출 종료됨
    } catch (err) {
      console.error('송출 종료 실패:', err.response?.data || err.message);
    }
  };

  const handleLiveToggle = () => {
    if (!isLive) {
      // 방송 시작
      startStreaming(testKey);
    } else {
      // 방송 종료
      stopStreaming();
      if (enableLogExport && Array.isArray(logs) && logs.length >0) {
        exportLogsTxt(logs);
      }
      clearLogs();
    }

    toggleLive();
  };

  // 로그 초기화
  const clearLogs = useWebrtcStore((s)=>s.clearLogs);

  // txt 내보내기
  function exportLogsTxt(logArray){
    const ts = new Date().toISOString().replace(/[:.]/g, '-');

        const header = [
      '.                                 |￣￣￣￣￣￣|',
      '(＼ ∧♛∧          .+° °*.    |    NIMF가    |',
      '(ヾ( *･ω･)        °・  ꕥ      |   처리완료   |',
      '`し(   つ つ━✩*  .+°       |＿＿＿＿＿＿|',
      '(／しーＪ                                ||',
      '',
      '#-------------------- 저장한 로그 --------------------#',
      `# 방송 날짜 : ${new Date().toISOString()}`,
      `# 저장된 로그 개수 : ${logArray.length}`,
      '#-------------------------------------------------------#',
      '',
    ].join('\n');

        const body = logArray.map((l, i) => {
      const idx = String(i + 1).padStart(3, '0');
      const time = l?.time ?? '-';
      const type = l?.type ?? '-';
      const category = l?.category ?? '-';
      const detail = l?.detail ? ` (${l.detail})` : '';
      return `[${idx}] ${time} | ${type} | ${category}${detail}`;
    }).join('\n');

    const blob = new Blob([header, body, '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `studio_logs_${ts}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    if (isLive) {
      // 방송 시작 시 타이머 시작
      intervalRef.current = setInterval(() => {
        liveTime.current += 1;
        forceUpdate((n) => n + 1);
      }, 1000);
    } else {
      // 방송 종료 시 타이머 초기화
      clearInterval(intervalRef.current);
      liveTime.current = 0;
      forceUpdate((n) => n + 1);
    }

    return () => clearInterval(intervalRef.current);
  }, [isLive]);

  useEffect(() => {
    let audioStream;

    if (isMicOn) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          audioStream = stream;
          // 실제 마이크 스트림이 필요하다면 저장해둘 수도 있음
          // 예: remoteAudioRef.current.srcObject = stream;
        })
        .catch((err) => {
          console.error('마이크 연결 실패:', err);
        });
    }

    return () => {
      if (audioStream) {
        audioStream.getTracks().forEach((track) => track.stop());
      }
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
        {/* 카메라 버튼 */}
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

        {/* 마이크 버튼 */}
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
        {/* LIVE 상태 표시 */}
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

        {/* 방송 / 녹화 버튼 */}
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
