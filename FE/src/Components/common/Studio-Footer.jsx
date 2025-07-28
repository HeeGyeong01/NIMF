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
    <footer className="w-full bg-zinc-800 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap justify-between items-center gap-4">
      {/* 왼쪽: 카메라/마이크 */}
      <div className="flex flex-wrap items-center gap-3 min-w-[200px]">
        {/* 카메라 버튼 */}
        <div
          className={`px-4 py-2 rounded-full flex items-center gap-2 cursor-pointer ${
            isCameraOn ? "bg-zinc-700" : "outline outline-1 outline-zinc-500"
          }`}
          onClick={toggleCamera}
        >
          <img src={isCameraOn ? cameraOnIcon : cameraOffIcon} className="w-5 h-5" />
          <span className="text-zinc-400 text-sm sm:text-base font-semibold">
            {isCameraOn ? "카메라 켜기" : "카메라 끄기"}
          </span>
        </div>

        {/* 마이크 버튼 */}
        <div
          className={`px-4 py-2 rounded-full flex items-center gap-2 cursor-pointer ${
            isMicOn ? "bg-zinc-700" : "outline outline-1 outline-zinc-500"
          }`}
          onClick={toggleMic}
        >
          <img src={isMicOn ? micOnIcon : micOffIcon} className="w-5 h-5" />
          <span className="text-zinc-400 text-sm sm:text-base font-semibold">
            {isMicOn ? "마이크 켜기" : "마이크 끄기"}
          </span>
        </div>
      </div>

      {/* 오른쪽: LIVE / 녹화 */}
      <div className="flex flex-wrap items-center gap-5 min-w-[280px] justify-end">
        {/* LIVE 상태 */}
        <div className="flex items-center gap-2 w-28">
          <span className={`${isLive ? "text-rose-500" : "text-zinc-500"} text-base font-bold`}>
            LIVE
          </span>
          <span className={`text-base font-bold ${isLive ? "text-zinc-400" : "text-zinc-500"}`}>
            {formatTime(liveTime)}
          </span>
        </div>

        {/* 방송 / 녹화 버튼 */}
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className={`px-5 py-2 sm:px-7 sm:py-3 rounded-xl flex items-center cursor-pointer ${
              isLive ? "bg-rose-500 text-white" : "bg-emerald-300 text-zinc-900"
            }`}
            onClick={toggleLive}
          >
            <span className="text-sm sm:text-xl font-bold">
              {isLive ? "방송 종료" : "방송 시작"}
            </span>
          </div>
          <div
            className={`px-5 py-2 sm:px-7 sm:py-3 rounded-xl flex items-center cursor-pointer ${
              recording ? "bg-zinc-600 text-white" : "bg-neutral-50 text-zinc-900"
            }`}
            onClick={toggleRecording}
          >
            <span className="text-sm sm:text-xl font-bold">
              {recording ? "녹화 종료" : "녹화 시작"}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
