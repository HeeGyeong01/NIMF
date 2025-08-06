import React, {useState, useEffect} from 'react';
import useSettingStore from '@/stores/settingStore'; // store import

import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import XIcon from '@/assets/icons/x.svg?react';
import InfoCircle from '@/assets/icons/info-circle.svg?react';

function FilteringSettingModal({ isOpen, onClose, name }) {
  // preset 값 상태관리
  const stopPropagation = (e) => e.stopPropagation() // 버블링 방지
  const { settings, setSettings, updateSetting } = useSettingStore()  
  const [selected, setSelected] = useState('mild')  // 선택된 preset 상태관리
  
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

  if (!isOpen) return null
  
  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-900/90 flex items-center justify-center"
      onClick={onClose}
    >
      {/* 실제 모달 영역 */}
      <div className="w-[1120px] px-8 py-7 relative bg-zinc-800 rounded-3xl overflow-hidden" onClick={stopPropagation}>
        <button
          onClick={(e) => {
            stopPropagation(e);
            onClose();
          }}
          className="absolute top-5 right-5 text-zinc-500 hover:text-zinc-400"
          aria-label="닫기"
        >
          <XIcon className="w-7 h-7" />
        </button>
        <div className="self-stretch space-y-8">
          <h1 className="text-xl font-bold">필터링 설정하기</h1>
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2">
              <h2 className="text-2xl font-bold">프리셋& 커스텀 선택</h2>
              <InfoCircle className="w-5 h-5 text-zinc-400" />
            </div>
            <p className="text-zinc-400 font-normal">
              선택한 프리셋에 따라 NIMF가 최적의 필터링 세팅을 제공합니다. 모든 항목은 직접 켜고 끌 수 있으며, 완전히 사용자 맞춤 설정이 가능합니다.
            </p>
          </div>
          {/* 프리셋 세팅 영역 */}
          <div className="self-stretch flex flex-col justify-start gap-4">
            {/* 탭 영역 */}
            <div className="self-stretch flex gap-4">
              <Button />
              <Button />
              <Button />
            </div>
            <div className="self-stretch inline-flex justify-start items-start gap-4">
              <div className="flex-1 p-5 bg-zinc-700 rounded-xl inline-flex flex-col justify-start items-start gap-3">
                <div className="self-stretch justify-start text-neutral-50 text-xl font-bold font-['Pretendard'] leading-7">영상</div>
                <div className="self-stretch flex flex-col justify-start items-start gap-4">
                  <div className="self-stretch inline-flex justify-start items-start gap-3">
                    <div className="flex-1 py-2 bg-zinc-800 rounded-lg outline outline-1 outline-offset-[-1px] outline-emerald-400 flex justify-center items-center gap-2">
                      <div className="justify-start text-emerald-300 text-base font-semibold font-['Pretendard'] leading-normal">필터링</div>
                    </div>
                    <div className="flex-1 py-2 bg-zinc-800 rounded-lg outline outline-1 outline-offset-[-1px] outline-emerald-400 flex justify-center items-center gap-2">
                      <div className="justify-start text-emerald-300 text-base font-semibold font-['Pretendard'] leading-normal">알림</div>
                    </div>
                    <div className="flex-1 py-2 bg-zinc-700 rounded-lg outline outline-1 outline-offset-[-1px] outline-zinc-500 flex justify-center items-center gap-2">
                      <div className="justify-start text-zinc-300 text-base font-semibold font-['Pretendard'] leading-normal">로그 기록</div>
                    </div>
                  </div>
                  <div className="self-stretch p-5 bg-zinc-800 rounded-xl flex flex-col justify-start items-start gap-6">
                    <div className="self-stretch inline-flex justify-start items-center gap-4">
                      <div data-state="on" className="w-11 h-6 relative">
                        <div className="w-11 h-6 left-0 top-0 absolute bg-emerald-400 rounded-[50px]" />
                        <div className="w-5 h-5 left-[22px] top-[2px] absolute bg-neutral-50 rounded-full" />
                      </div>
                      <div className="flex-1 inline-flex flex-col justify-center items-start gap-2">
                        <div className="justify-start text-neutral-50 text-base font-semibold font-['Pretendard'] leading-none">흡연</div>
                        <div className="justify-start text-zinc-400 text-xs font-normal font-['Pretendard'] leading-none">다양한 종류의 담배갑, 담배, 전자담배,담배연기, 흡연 장면 전체 </div>
                      </div>
                    </div>
                    <div className="w-96 inline-flex justify-start items-center gap-4">
                      <div data-state="on" className="w-11 h-6 relative">
                        <div className="w-11 h-6 left-0 top-0 absolute bg-emerald-400 rounded-[50px]" />
                        <div className="w-5 h-5 left-[22px] top-[2px] absolute bg-neutral-50 rounded-full" />
                      </div>
                      <div className="flex-1 inline-flex flex-col justify-center items-start gap-2">
                        <div className="justify-start text-neutral-50 text-base font-semibold font-['Pretendard'] leading-none">음주</div>
                        <div className="justify-start text-zinc-400 text-xs font-normal font-['Pretendard'] leading-none">세계의 다양한 술병, 잔에 담겨 있는 술 </div>
                      </div>
                    </div>
                    <div className="w-96 inline-flex justify-start items-center gap-4">
                      <div data-state="off" className="w-11 h-6 relative">
                        <div className="w-11 h-6 left-0 top-0 absolute bg-zinc-600 rounded-[50px]" />
                        <div className="w-5 h-5 left-[2px] top-[2px] absolute bg-zinc-400 rounded-full" />
                      </div>
                      <div className="flex-1 inline-flex flex-col justify-center items-start gap-2">
                        <div className="justify-start text-neutral-50 text-base font-semibold font-['Pretendard'] leading-none">날카로운 도구</div>
                        <div className="justify-start text-zinc-400 text-xs font-normal font-['Pretendard'] leading-none">다양한 종류의 칼, 가위, 송곳, 드라이버 등 날카롭거나 위험한 도구 </div>
                      </div>
                    </div>
                    <div className="w-96 inline-flex justify-start items-center gap-4">
                      <div data-state="off" className="w-11 h-6 relative">
                        <div className="w-11 h-6 left-0 top-0 absolute bg-zinc-600 rounded-[50px]" />
                        <div className="w-5 h-5 left-[2px] top-[2px] absolute bg-zinc-400 rounded-full" />
                      </div>
                      <div className="flex-1 inline-flex flex-col justify-center items-start gap-2">
                        <div className="justify-start text-neutral-50 text-base font-semibold font-['Pretendard'] leading-none">화기류</div>
                        <div className="justify-start text-zinc-400 text-xs font-normal font-['Pretendard'] leading-none">라이터, 성냥, 가스불, 불꽃이 나오는 도구</div>
                      </div>
                    </div>
                    <div className="w-96 inline-flex justify-start items-center gap-4">
                      <div data-state="off" className="w-11 h-6 relative">
                        <div className="w-11 h-6 left-0 top-0 absolute bg-zinc-600 rounded-[50px]" />
                        <div className="w-5 h-5 left-[2px] top-[2px] absolute bg-zinc-400 rounded-full" />
                      </div>
                      <div className="flex-1 inline-flex flex-col justify-center items-start gap-2">
                        <div className="justify-start text-neutral-50 text-base font-semibold font-['Pretendard'] leading-none">총기류</div>
                        <div className="justify-start text-zinc-400 text-xs font-normal font-['Pretendard'] leading-none">실제 총기 또는 사실적인 모형 총기 </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex-1 self-stretch p-5 bg-zinc-700 rounded-xl inline-flex flex-col justify-start items-start gap-3">
                <div className="self-stretch justify-start text-neutral-50 text-xl font-bold font-['Pretendard'] leading-7">음성</div>
                <div className="self-stretch flex-1 flex flex-col justify-start items-start gap-4">
                  <div className="self-stretch inline-flex justify-start items-start gap-3">
                    <div className="flex-1 py-2 bg-zinc-800 rounded-lg outline outline-1 outline-offset-[-1px] outline-emerald-400 flex justify-center items-center gap-2">
                      <div className="justify-start text-emerald-300 text-base font-semibold font-['Pretendard'] leading-normal">필터링</div>
                    </div>
                    <div className="flex-1 py-2 bg-zinc-800 rounded-lg outline outline-1 outline-offset-[-1px] outline-emerald-400 flex justify-center items-center gap-2">
                      <div className="justify-start text-emerald-300 text-base font-semibold font-['Pretendard'] leading-normal">알림</div>
                    </div>
                    <div className="flex-1 py-2 bg-zinc-700 rounded-lg outline outline-1 outline-offset-[-1px] outline-zinc-500 flex justify-center items-center gap-2">
                      <div className="justify-start text-zinc-300 text-base font-semibold font-['Pretendard'] leading-normal">로그 기록</div>
                    </div>
                  </div>
                  <div className="self-stretch p-5 bg-zinc-800 rounded-xl flex flex-col justify-start items-start gap-6">
                    <div className="self-stretch inline-flex justify-start items-center gap-4">
                      <div data-state="on" className="w-11 h-6 relative">
                        <div className="w-11 h-6 left-0 top-0 absolute bg-emerald-400 rounded-[50px]" />
                        <div className="w-5 h-5 left-[22px] top-[2px] absolute bg-neutral-50 rounded-full" />
                      </div>
                      <div className="justify-start text-neutral-50 text-base font-semibold font-['Pretendard'] leading-none">욕설</div>
                      <div data-property-1="Default" className="px-[5px] py-1 bg-zinc-700 rounded-md flex justify-start items-start">
                        <div data-state="Default" className="px-3 bg-zinc-700 rounded flex justify-start items-start">
                          <div className="justify-start text-zinc-400 text-sm font-semibold font-['Pretendard'] leading-tight">상</div>
                        </div>
                        <div data-state="selected" className="px-3 bg-zinc-500 rounded flex justify-start items-start">
                          <div className="justify-start text-neutral-50 text-sm font-semibold font-['Pretendard'] leading-tight">중</div>
                        </div>
                        <div data-state="Default" className="px-3 bg-zinc-700 rounded flex justify-start items-start">
                          <div className="justify-start text-zinc-400 text-sm font-semibold font-['Pretendard'] leading-tight">하</div>
                        </div>
                      </div>
                    </div>
                    <div className="self-stretch inline-flex justify-start items-center gap-4">
                      <div data-state="on" className="w-11 h-6 relative">
                        <div className="w-11 h-6 left-0 top-0 absolute bg-emerald-400 rounded-[50px]" />
                        <div className="w-5 h-5 left-[22px] top-[2px] absolute bg-neutral-50 rounded-full" />
                      </div>
                      <div className="flex-1 inline-flex flex-col justify-center items-start gap-2">
                        <div className="justify-start text-neutral-50 text-base font-semibold font-['Pretendard'] leading-none">혐오 발언</div>
                        <div className="justify-start text-zinc-400 text-xs font-normal font-['Pretendard'] leading-none">특정 인종이나 성별, 지역을 비하하는 단어</div>
                      </div>
                    </div>
                  </div>
                  <div className="self-stretch flex-1 p-5 bg-zinc-800 rounded-xl flex flex-col justify-start items-start gap-4">
                    <div className="w-96 flex flex-col justify-center items-start gap-2">
                      <div className="justify-start text-neutral-50 text-base font-semibold font-['Pretendard'] leading-none">금지어 등록</div>
                      <div className="justify-start text-zinc-400 text-xs font-normal font-['Pretendard'] leading-none">2글자 이상, 10글자 이하의 단어, 최대 10개까지 지정가능</div>
                    </div>
                    <div className="self-stretch inline-flex justify-start items-start gap-2">
                      <div className="flex-1 bg-zinc-800 inline-flex flex-col justify-start items-start gap-1.5">
                        <div className="self-stretch pl-3 pr-14 py-2 rounded-md outline outline-1 outline-zinc-600 inline-flex justify-start items-center">
                          <div className="justify-start text-zinc-500 text-sm font-normal font-['Pretendard'] leading-tight">금지어로 지정하고 싶은 단어를 입력해주세요.</div>
                        </div>
                      </div>
                      <div className="px-4 py-1.5 bg-zinc-600 rounded-md flex justify-center items-center gap-2.5">
                        <div className="justify-start text-neutral-50 text-sm font-semibold font-['Inter'] leading-normal">추가하기</div>
                      </div>
                    </div>
                    <div className="self-stretch flex-1 flex flex-col justify-center items-center gap-2 overflow-hidden">
                      <div className="justify-start text-zinc-500 text-sm font-semibold font-['Pretendard'] leading-tight">등록된 금지어가 없습니다.</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="self-stretch px-7 py-3 bg-zinc-600 rounded-xl inline-flex justify-center items-center gap-2.5">
          <div className="justify-start text-neutral-50 text-xl font-bold font-['Pretendard'] leading-7">저장하기</div>
        </div>
      </div>
    </div>
  )
}

export default FilteringSettingModal