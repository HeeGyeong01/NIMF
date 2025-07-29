// StudioVoiceSettingModal.jsx
// 스튜디오 음성 현재 설정창 모달
// Author: Junghyun Park
// Date: 2025-07-28

import React from "react";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";

const voiceSettingData = {
  category: {
    profanity: "low", // 욕설 필터링 수준: low, mid, high
    hate_speech: false,
    banned_words: [],
  },
  action: {
    filtering: true,
    alert: true,
    logging: true,
  },
};

const actionLabels = {
  filtering: "필터링(음소거)",
  alert: "알림",
  logging: "로그기록",
};

const categoryLabels = {
  profanity: "욕설",
  hate_speech: "혐오발언",
};

const levelBadgeText = {
  low: "하",
  mid: "중",
  high: "상",
};

const StudioVoiceSettingModal = () => {
  return (
    <div className="bg-zinc-800 rounded-xl p-5 flex flex-col gap-3 h-[188px] overflow-y-auto min-w-[240px]">
      {/* 헤더 */}
      <div className="flex flex-row justify-between items-start w-full">
        <div className="text-white text-base font-semibold">음성 설정값</div>
                <Button
                    className="bg-zinc-700 rounded-md px-3 py-1 text-sm font-semibold text-zinc-400 hover:bg-zinc-500 hover:text-zinc-50"
                    variant="ghost"
                    size="xs"
                >
                    설정 변경하기
                </Button>
      </div>

      {/* 현재 옵션 */}
      <div className="flex flex-col gap-1 w-full">
        <div className="text-xs font-semibold text-zinc-500">현재 옵션</div>
        <div className="flex flex-row flex-wrap gap-x-4 gap-y-2 w-full">
          {Object.entries(voiceSettingData.action).map(([key, value]) =>
            value ? (
              <SettingItem key={key} label={actionLabels[key]} status="on" />
            ) : null
          )}
        </div>
      </div>

      {/* 현재 필터링 */}
      <div className="flex flex-col gap-1 w-full">
        <div className="text-xs font-semibold text-zinc-500">현재 필터링</div>
        <div className="flex flex-row flex-wrap gap-x-4 gap-y-2 w-full">
          {Object.entries(voiceSettingData.category).map(([key, value]) => {
            if (key === "banned_words") return null;

            const label = categoryLabels[key] ?? key;
            const isBoolean = typeof value === "boolean";
            const status = isBoolean ? (value ? "on" : "off") : "on";
            const badge2 = !isBoolean ? levelBadgeText[value] : undefined;

            return (
              <SettingItem
                key={key}
                label={label}
                status={status}
                badge2={badge2}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

// SettingItem 컴포넌트
const SettingItem = ({ label, status, badge2 }) => (
  <div className="flex flex-row items-center gap-1">
    <div className="text-sm font-semibold text-zinc-400">{label}</div>
    <Badge
      variant="secondary"
      className={`px-[6px] py-[2px] text-[11px] bg-zinc-700 hover:bg-zinc-700 ${
        status === "on" ? "text-zinc-400" : "text-zinc-500"
      }`}
    >
      {status.toUpperCase()}
    </Badge>
    {badge2 && (
      <Badge
        variant="outline"
        className="px-[6px] py-[2px] text-[11px] text-zinc-400 border-zinc-600"
      >
        {badge2}
      </Badge>
    )}
  </div>
);

export default StudioVoiceSettingModal;
