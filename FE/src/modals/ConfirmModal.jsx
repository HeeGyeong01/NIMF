// components/common/Modal/ConfirmModal.jsx

import React, {useEffect} from 'react';
import PlayIcon from '@/assets/icons/play.svg?react';
import CloseIcon from '@/assets/icons/x.svg?react';
import React from 'react';
import PlayIcon from '@/assets/icons/play.svg?react';
import CloseIcon from '@/assets/icons/x.svg?react';
import { Button } from '@/components/ui/button';

/**
 * 재사용 가능한 confirm 모달 컴포넌트
 *
 * @param {boolean} isOpen - 모달 열림 여부
 * @param {function} onClose - 모달 닫기 핸들러
 * 
 * @param {function} onConfirm - 확인 버튼 클릭 시 실행될 함수
 * @param {function} onCancel - 취소 버튼 클릭 시 실행될 함수
 * 
 * @param {string} title - 모달 제목
 * @param {string} body - 메인 메시지
 * 
 * @param {string} confirmText - 확인 버튼 라벨
 * @param {string} cancelText - 취소 버튼 라벨
 */
const ConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  onCancel,
  title = '확인',
  body,
  confirmText = '확인',
  cancelText = '취소',
}) => {
  const stopPropagation = (e) => e.stopPropagation();
  useEffect(()=>{
    const handleKeyDown = (e) => {
      if (e.key === 'Escape'){
        onClose();
      }
    };
    
    if(isOpen){
      window.addEventListener('keydown', handleKeyDown);
    }
    
    return ()=>{
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-center items-center" onClick={onClose}>
      <div className="bg-zinc-900 rounded-xl p-6 flex flex-col gap-6 items-center relative w-[360px] max-w-[90%]" onClick={stopPropagation}>
        {/* 닫기 버튼 */}
        <button className='absolute top-4 right-4' onClick={onClose}>
            <CloseIcon className="w-5 h-5 text-zinc-500"/>
        </button>

        {/* 헤더 */}
        <div className="flex flex-col items-center gap-2 w-full">
            <PlayIcon className="text-emerald-400 w-[60px] h-[60px]"/>
          <h2 className="text-zinc-50 text-2xl font-bold text-center">{title}</h2>
        </div>

        {/* 바디 */}
        <div className="flex flex-col gap-5 items-center w-full">
          <p className="text-zinc-50 text-sm font-normal text-center">{body}</p>
        </div>

        {/* 푸터 버튼 */}
        <div className="flex flex-row gap-2 w-full">
            <Button
                className="flex-1"
                variant="confirmModal"
                size="confirmModal"
                onClick={onConfirm}    
            >
                {confirmText}
            </Button>
            <Button
                className="flex-1"
                variant="confirmModal"
                size="confirmModal"
                onClick={onCancel}    
            >
                {cancelText}
            </Button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
