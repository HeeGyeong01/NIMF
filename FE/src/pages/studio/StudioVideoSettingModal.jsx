// StudioVideoSettingModal.jsx
// 스튜디오 영상 현재 설정창 모달
// Author: Junghyun Park
// Date: 2025-07-28

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const videoSettingData = {
  category: {
    smoke: true,
    drink: false,
    sharp_objects: true,
    flammables: false,
    firearms: false,
    exposure: true,
  },
  action: {
    filtering: true,
    alert: true,
    logging: true,
  },
};

const actionLabels = {
  filtering: '필터링(모자이크)',
  alert: '알림',
  logging: '로그기록',
};

const categoryLabels = {
  smoke: '흡연',
  drink: '음주',
  sharp_objects: '날카로운도구',
  flammables: '화기류',
  firearms: '총기류',
  exposure: '노출',
};

const StudioVideoSettingModal = () => {
  return (
    <div className="bg-zinc-800 rounded-xl pr-3 p-4 min-w-[100px] relative h-[135px] flex flex-col">
      {/* 상단 고정 영역 */}
      <div className="flex flex-row justify-between items-start w-full pb-2 shrink-0">
        <div className="text-white text-base font-bold">영상 설정값</div>
        {/* <Button
          className="absolute top-4 right-3 bg-zinc-700 rounded-md px-2 py-1 text-sm font-semibold text-zinc-400 hover:bg-zinc-500 hover:text-zinc-50"
          variant="ghost"
          size="xs"
        >
          설정 변경하기
        </Button> */}
      </div>

      {/* 스크롤 가능한 영역 */}
      <div className="flex flex-col gap-3 overflow-y-auto">
        {/* 현재 옵션 */}
        <div className="flex flex-col gap-1 w-full">
          <div className="text-xs font-semibold text-zinc-500">현재 옵션</div>
          <div className="flex flex-row flex-wrap gap-x-4 gap-y-2 w-full">
            {Object.entries(videoSettingData.action).map(([key, value]) => (
              <SettingItem key={key} label={actionLabels[key]} status={value ? 'on' : 'off'} />
            ))}
          </div>
        </div>

        {/* 현재 필터링 */}
        <div className="flex flex-col gap-1 w-full">
          <div className="text-xs font-semibold text-zinc-500">현재 필터링</div>
          <div className="flex flex-row flex-wrap gap-x-4 gap-y-2 w-full">
            {Object.entries(videoSettingData.category).map(([key, value]) => (
              <SettingItem key={key} label={categoryLabels[key]} status={value ? 'on' : 'off'} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const SettingItem = ({ label, status = 'on' }) => (
  <div className="flex flex-row items-center gap-1">
    <div className="text-sm font-semibold text-zinc-400">{label}</div>
    <Badge
      variant="secondary"
      className={`px-[6px] py-[2px] text-[11px] bg-zinc-700 hover:bg-zinc-700 ${
        status === 'on' ? 'text-zinc-400' : 'text-zinc-500'
      }`}
    >
      {status.toUpperCase()}
    </Badge>
  </div>
);

export default StudioVideoSettingModal;
