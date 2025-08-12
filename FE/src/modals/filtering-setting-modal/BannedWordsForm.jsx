import React, { useState } from 'react'
import useSettingStore from '@/stores/settingStore'

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import XIcon from '@/assets/icons/x.svg?react';

export function BannedWordsForm() {
  const [word, setWord] = useState('');
  const audio = useSettingStore((s) => s.audio)
  const addBannedWord = useSettingStore((s) => s.addBannedWord);
  const removeBannedWord = useSettingStore((s) => s.removeBannedWord);
  const bannedWords = audio.category.bannedWords || [];

  const handleAdd = () => {
    const newWord = word.trim();  // 혹시 모를 앞뒤 공백 제거
    const isValid =
      newWord.length >= 2 &&
      newWord.length <= 10 &&
      !newWord.includes(' ') &&
      !bannedWords.includes(newWord) &&
      bannedWords.length < 10;

    if (!isValid) return;

    addBannedWord(newWord);
    setWord('');  // 입력창 초기화
  };

  const handleDelete = (word) => {
    removeBannedWord(word)
  }

  return (
    <div className='flex flex-col gap-4 h-full min-h-0'>
      <div className='space-y-0.5'>
        <p className="text-zinc-50 text-base font-semibold">금지어 등록</p>
        <p className="text-zinc-400 text-xs font-normal">2글자 이상, 10글자 이하의 띄어쓰기 없는 단어만 가능하며, 최대 10개까지 지정 가능합니다.</p>
      </div>
      {/* 금지어 추가 입력창 */}
      <div className="flex w-full items-center gap-2">
        <Input
          type="text"
          value={word}
          onChange={(e) => setWord(e.target.value)}
          placeholder="금지어로 지정하고 싶은 단어를 입력해주세요."
        />
        <Button 
          type="button" 
          variant="inputBtn" 
          size="inputBtn"
          onClick={handleAdd}
        >
          추가하기
        </Button>
      </div>
      {/* 등록된 금지어 목록 */}
      <div className="flex-1 max-h-[56px] overflow-y-auto pr-1">
        {bannedWords.length === 0 ? (
          <p className="text-zinc-400 text-sm justify-center">등록된 금지어가 없습니다.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {bannedWords.map((word) => (
              <div
                key={word}
                className="flex items-center gap-2 px-2.5 py-1.5 bg-zinc-700 rounded-lg text-zinc-300 text-sm font-semibold"
              >
                <span>{word}</span>
                <button
                  type="button"
                  onClick={() => handleDelete(word)}
                  className="text-zinc-500 hover:text-red-400"
                  aria-label="삭제"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
