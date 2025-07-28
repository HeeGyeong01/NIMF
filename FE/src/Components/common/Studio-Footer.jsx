import { useState, useEffect, useRef } from "react";
import cameraOnIcon from "../../assets/Icons/camera-on.svg";
import cameraOffIcon from "../../assets/Icons/camera-off.svg";
import micOnIcon from "../../assets/Icons/mic-on.svg";
import micOffIcon from "../../assets/Icons/mic-off.svg";

export default function StudioFooter() {
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [liveTime, setLiveTime] = useState(0);
  const intervalRef = useRef(null);

  const toggleCamera = () => setIsCameraOn((prev) => !prev);
  const toggleMic = () => setIsMicOn((prev) => !prev);
  const toggleLive = () => {
    if (!isLive) {
      setIsLive(true);
      intervalRef.current = setInterval(() => {
        setLiveTime((prev) => prev + 1);
      }, 1000);
    } else {
      setIsLive(false);
      clearInterval(intervalRef.current);
      setLiveTime(0);
    }
  };

  const toggleRecording = () => setRecording((prev) => !prev);

  const formatTime = (seconds) => {
    const h = String(Math.floor(seconds / 3600)).padStart(2, "0");
    const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    const s = String(seconds % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  useEffect(() => {
    return () => clearInterval(intervalRef.current);
  }, []);

  return (
    <div className="w-full h-16 px-8 bg-zinc-800 flex justify-between items-center">
      {/* 왼쪽: 카메라 & 마이크 */}
      <div className="flex items-center gap-3">
        {/* 카메라 버튼 */}
        <div
          className={`px-4 py-2 rounded-full flex items-center gap-2 cursor-pointer ${
            isCameraOn ? "bg-zinc-700" : "outline outline-1 outline-zinc-500"
          }`}
          onClick={toggleCamera}
        >
          <img src={isCameraOn ? cameraOnIcon : cameraOffIcon} className="w-5 h-5" />
          <div className="text-zinc-400 text-base font-semibold">
            {isCameraOn ? "카메라 켜기" : "카메라 끄기"}
          </div>
        </div>

        {/* 마이크 버튼 */}
        <div
          className={`px-4 py-2 rounded-full flex items-center gap-2 cursor-pointer ${
            isMicOn ? "bg-zinc-700" : "outline outline-1 outline-zinc-500"
          }`}
          onClick={toggleMic}
        >
          <img src={isMicOn ? micOnIcon : micOffIcon} className="w-5 h-5" />
          <div className="text-zinc-400 text-base font-semibold">
            {isMicOn ? "마이크 켜기" : "마이크 끄기"}
          </div>
        </div>
      </div>

      {/* 오른쪽: LIVE / 녹화 */}
      <div className="flex items-center gap-7">
        {/* LIVE 상태 */}
        <div className="w-28 flex items-center gap-2">
          <div className={`${isLive ? "text-rose-500" : "text-zinc-500"} text-base font-bold`}>
            LIVE
          </div>
          <div className={`text-base font-bold ${isLive ? "text-zinc-400" : "text-zinc-500"}`}>
            {formatTime(liveTime)}
          </div>
        </div>

        {/* 방송/녹화 버튼 */}
        <div className="flex items-center gap-3">
          <div
            className={`px-7 py-3 rounded-xl flex items-center gap-2.5 cursor-pointer ${
              isLive ? "bg-rose-500 text-neutral-50" : "bg-emerald-300 text-zinc-900"
            }`}
            onClick={toggleLive}
          >
            <div className="text-xl font-bold">
              {isLive ? "방송 종료" : "방송 시작"}
            </div>
          </div>
          <div
            className={`px-7 py-3 rounded-xl flex items-center gap-2.5 cursor-pointer ${
              recording ? "bg-zinc-600 text-neutral-50" : "bg-neutral-50 text-zinc-900"
            }`}
            onClick={toggleRecording}
          >
            <div className="text-xl font-bold">
              {recording ? "녹화 종료" : "녹화 시작"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
