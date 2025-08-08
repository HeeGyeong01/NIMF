import { useEffect, useRef, useState } from 'react';
import { useBroadcastStore } from '@/stores/broadcastStore';
import axios from 'axios';

import cameraOnIcon from '@/assets/icons/camera-on.svg';
import cameraOffIcon from '@/assets/icons/camera-off.svg';
import micOnIcon from '@/assets/icons/mic-on.svg';
import micOffIcon from '@/assets/icons/mic-off.svg';

import { Button } from '@/components/ui/button';

export default function StudioFooter({ youtubeConfig, setIsYouTubeSettingOpen }) {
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
  const [, forceUpdate] = useState(0);

  const testKey = import.meta.env.VITE_TEST_KEY;

  const startStreaming = async (streamKey) => {
    try {
      const res = await axios.post('http://localhost:5002/stream/start', {
        streamKey,
      });
      console.log(res.data);
    } catch (err) {
      console.error('송출 시작 실패:', err.response?.data || err.message);
    }
  };

  const stopStreaming = async () => {
    try {
      const res = await axios.post('http://localhost:5002/stream/stop');
      console.log(res.data);
    } catch (err) {
      console.error('송출 종료 실패:', err.response?.data || err.message);
    }
  };

  const handleLiveToggle = () => {
    console.log('🔥 방송 시작 버튼 클릭됨');
    console.log('📺 youtubeConfig:', youtubeConfig);

    const selectedStreamId = youtubeConfig?.selectedStreamId;
    console.log('🗝️ selectedStreamId:', selectedStreamId);

    if (!youtubeConfig) {
      alert('YouTube 로그인이 필요합니다.');
      return;
    }

    if (!isLive) {
      if (
        Array.isArray(youtubeConfig.streamList) &&
        youtubeConfig.streamList.length > 0 &&
        selectedStreamId
      ) {
        const selectedStream = youtubeConfig.streamList.find(
          (stream) => stream.id === selectedStreamId,
        );

        const streamKey = selectedStream?.cdn?.ingestionInfo?.streamName;

        if (!streamKey) {
          console.warn('❌ streamName 없음:', selectedStream);
          alert('선택된 스트림의 streamKey(streamName)이 없습니다.');
          return;
        }

        console.log('🎯 실제 RTMP streamKey:', streamKey);
        startStreaming(streamKey);
        toggleLive();
      } else if (selectedStreamId) {
        console.warn('⚠️ streamList 없음, selectedStreamId만 있음');
        alert('스트림 정보가 부족합니다. 다시 설정해주세요.');
        setIsYouTubeSettingOpen(true);
      } else {
        console.log('⚠️ 설정 정보 없음 → 설정 모달 열기');
        setIsYouTubeSettingOpen(true);
      }
    } else {
      console.log('🛑 방송 종료');
      stopStreaming();
      toggleLive();
    }
  };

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

  useEffect(() => {
    let audioStream;

    if (isMicOn) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          audioStream = stream;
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
            className={`px-5 py-3 sm:px-7 sm:py-5 rounded-xl flex items-center text-md sm:text-lg font-bold ${
              isLive
                ? 'bg-rose-500 text-white hover:bg-rose-600'
                : 'bg-emerald-300 text-zinc-900 hover:bg-emerald-400'
            }`}
          >
            {isLive ? '방송 종료' : '방송 시작'}
          </Button>

          <Button
            onClick={toggleRecording}
            variant="default"
            className={`px-5 py-3 sm:px-7 sm:py-5 rounded-xl flex items-center text-md sm:text-lg font-bold ${
              isRecording
                ? 'bg-zinc-600 text-white hover:bg-zinc-700'
                : 'bg-neutral-50 hover:bg-neutral-200 text-zinc-900'
            }`}
          >
            {isRecording ? '녹화 종료' : '녹화 시작'}
          </Button>
        </div>
      </div>
    </footer>
  );
}
