import Reac, { useState } from 'react'
import useSettingStore from '@/stores/settingStore'

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function BannedWordsForm() {
  const [word, setWord] = useState('');
  const audio = useSettingStore((s) => s.audio)
  const addBannedWord = useSettingStore((s) => s.addBannedWord);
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

  return (
    <div className='flex flex-col gap-4 h-full'>
      <div className='space-y-0.5'>
        <p className="text-zinc-50 text-base font-semibold">금지어 등록</p>
        <p className="text-zinc-400 text-xs font-normal">2글자 이상, 10글자 이하의 띄어쓰기 없는 단어만 가능하며, 최대 10개까지 지정 가능합니다.</p>
      </div>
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
      <div className="bg-black flex-1 flex items-start justify-start px-4 py-2 rounded-md">
        {bannedWords.length === 0 ? (
          <p className="text-zinc-400 text-sm">등록된 금지어가 없습니다.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {bannedWords.map((word, idx) => (
              <span
                key={idx}
                className="px-2 py-1 bg-zinc-700 text-white text-sm rounded-full"
              >
                {word}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
