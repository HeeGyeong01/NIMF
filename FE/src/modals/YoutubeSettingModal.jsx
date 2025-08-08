// YouTubeSettingModal.jsx
// Author: DJ
// 일단 기능 아무것도 없이 외형만 추가해놓은 상태 나중에 api 보고서 추가 및 연결 여부 결정
// Date: 2025-08-06

import React from 'react';
import ReactDOM from 'react-dom';

const YouTubeSettingModal = ({ isOpen, onClose, streamList = [], onConfirm }) => {
  if (!isOpen) return null;

  const stopPropagation = (e) => e.stopPropagation();

  return ReactDOM.createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={onClose}
    >
      <div
        className="bg-zinc-800 text-white rounded-2xl w-[640px] max-h-[90vh] overflow-y-auto p-8 shadow-xl"
        onClick={stopPropagation}
      >
        <h2 className="text-2xl font-bold text-center text-zinc-50 mb-6">YouTube 방송 설정</h2>

        {/* 방송 선택 드롭다운 */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-1">방송 선택</label>
          <select
            className="w-full px-4 py-2 rounded-md bg-zinc-700 border border-zinc-600 text-zinc-50 focus:outline-none"
            defaultValue=""
          >
            <option value="" disabled hidden>
              기존 방송을 선택하거나 새로 시작하세요
            </option>
            <option value="new">새로운 방송을 시작하겠습니다</option>

            {/* 기존 스트림 리스트 */}
            {streamList.map((stream) => (
              <option key={stream.id} value={stream.id}>
                {stream.snippet?.title || '(제목 없음)'}
              </option>
            ))}
          </select>
        </div>
        {/* 제목 */}
        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">
            제목 <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            placeholder="방송 제목을 입력하세요"
            className="w-full px-4 py-2 rounded-md bg-zinc-700 border border-zinc-600 text-zinc-50 focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        {/* 카테고리 - 얜 나중에 api 뜯어봐야될듯*/}
        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">카테고리</label>
          <select className="w-full px-4 py-2 rounded-md bg-zinc-700 border border-zinc-600 text-zinc-50 focus:outline-none">
            <option>게임</option>
            <option>과학기술</option>
            <option>교육</option>
            <option>노하우/스타일</option>
            <option>뉴스/정치</option>
            <option>비영리/사회운동</option>
            <option>스포츠</option>
            <option>애완동물/동물</option>
            <option>엔터테인먼트</option>
            <option>여행/이벤트</option>
            <option>영화/애니메이션</option>
            <option>음악</option>
            <option>인물/블로그</option>
            <option>자동차/교통</option>
            <option>코미디</option>
          </select>
        </div>

        {/* 설명 */}
        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">설명</label>
          <textarea
            rows="3"
            placeholder="방송 설명을 입력하세요"
            className="w-full px-4 py-2 rounded-md bg-zinc-700 border border-zinc-600 text-zinc-50 resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        {/* 아동용 여부 - 얜 대체 왜 필수인가 */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-2">
            아동용 동영상 여부 <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2">
              <input type="radio" name="kid" className="accent-emerald-400" />
              <span>예, 아동용입니다.</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="kid" className="accent-emerald-400" />
              <span>아니요, 아동용이 아닙니다.</span>
            </label>
          </div>
        </div>

        {/* 버튼 */}
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-zinc-600 hover:bg-zinc-700 text-sm font-semibold"
          >
            취소
          </button>
          <button
            onClick={() => {
              if (onConfirm) onConfirm();
              onClose();
            }}
            className="px-4 py-2 rounded-md bg-emerald-400 hover:bg-emerald-500 text-zinc-900 text-sm font-bold"
          >
            확인
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default YouTubeSettingModal;
