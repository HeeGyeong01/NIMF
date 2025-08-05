import React, { useState } from 'react';
import useSettingStore from '@/stores/settingStore';

const VIDEO_ACTIONS = ['필터링', '알림', '로그 기록'];

const CATEGORIES = [
  { key: 'smoke', label: '흡연', desc: '다양한 종류의 담배갑, 담배, 전자담배,담배연기, 흡연 장면 전체' },
  { key: 'drink', label: '음주', desc: '세계의 다양한 술병, 잔에 담겨 있는 술' },
  { key: 'sharpObjects', label: '날카로운 도구', desc: '다양한 종류의 칼, 가위, 송곳, 드라이버 등 날카롭거나 위험한 도구' },
  { key: 'flammables', label: '화기류', desc: '라이터, 성냥, 가스불, 불꽃이 나오는 도구' },
  { key: 'firearms', label: '총기류', desc: '실제 총기 또는 사실적인 모형 총기' },
  { key: 'exposure', label: '노출', desc: '현재는 노출 필드는 랜더링 x' },
];

function VideoFilterSection({ markDirty }) {
  const video = useSettingStore((s) => s.video);
  const updateVideoCategory = useSettingStore((s) => s.updateVideoCategory);
  const [selectedAction, setSelectedAction] = useState('필터링');

  const handleActionClick = (action) => {
    setSelectedAction(action);
    markDirty(); // 액션을 바꿔도 dirty 처리
    // 추가로 video.action 도 있다면 update 필요 (예: updateVideoAction)
  };

  const handleToggle = (key) => {
    updateVideoCategory(key, !video.category[key]);
    markDirty();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Action 버튼 */}
      <div className="flex gap-4">
        {VIDEO_ACTIONS.map((action) => (
          <button
            key={action}
            onClick={() => handleActionClick(action)}
            className={`px-4 py-2 rounded-md border ${
              selectedAction === action
                ? 'bg-green-500 text-white'
                : 'bg-gray-700 text-gray-300'
            }`}
          >
            {action}
          </button>
        ))}
      </div>

      {/* 카테고리 (토글 목록) */}
      <div className="flex flex-col gap-4 bg-gray-900 p-4 rounded-xl">
        {CATEGORIES.map(({ key, label, desc }) => (
          <div key={key} className="flex items-start justify-between">
            <div>
              <p className="text-white font-semibold">{label}</p>
              <p className="text-sm text-gray-400">{desc}</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={video.category[key] || false}
                onChange={() => handleToggle(key)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-600 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-green-500 rounded-full peer dark:bg-gray-700 peer-checked:bg-green-500 transition-all"></div>
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}

export default VideoFilterSection;
