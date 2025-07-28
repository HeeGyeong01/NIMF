
import React, { useEffect, useRef } from "react";

const StudioLogModal = ({ logs }) => {
  const containerRef = useRef(null);

  // 로그가 추가될 때마다 스크롤 맨 아래로 이동
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [logs]);

  return (
    <div className="bg-zinc-800 rounded-xl p-5 h-[188px] relative flex-1 overflow-hidden">
      <div
        ref={containerRef}
        className="overflow-y-auto h-full pr-2 space-y-2"
      >
        {[...logs].reverse().map((log, idx) => (
          <LogItem key={idx} {...log} />
        ))}
      </div>
    </div>
  );
};

const LogItem = ({ type, message, time, highlight }) => {
  return (
    <div
      className={`rounded-lg px-5 ${
        highlight
          ? "py-4 bg-zinc-900 border border-emerald-400"
          : "py-1.5 bg-transparent"
      } flex flex-row justify-between items-start w-full`}
    >
      <div className="flex flex-row items-center gap-2">
        <div
          className={`rounded px-2 py-1 text-sm font-semibold ${
            highlight ? "bg-emerald-600 text-white" : "bg-zinc-700 text-zinc-400"
          }`}
        >
          {type}
        </div>
        <div
          className={`${
            highlight ? "text-white text-sm" : "text-zinc-400 text-sm font-semibold"
          }`}
        >
          {message}
        </div>
      </div>
      <div className="flex items-center text-sm">
        <span
          className={
            highlight
              ? "text-white font-bold text-base"
              : "text-zinc-400 font-semibold text-sm"
          }
        >
          {time}
        </span>
      </div>
    </div>
  );
};

export default StudioLogModal;