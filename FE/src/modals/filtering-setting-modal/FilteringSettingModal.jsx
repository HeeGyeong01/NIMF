import React, { useState, useEffect } from 'react';
import axios from 'axios';
import useSettingStore from '@/stores/settingStore'; // store import
import { isEqual } from 'lodash'; // 프리셋<->사용자설정 비교용 lodash 설치

import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import XIcon from '@/assets/icons/x.svg?react';
import InfoCircle from '@/assets/icons/info-circle.svg?react';

/* 순서-----------------------------
1. 사용자가 로그인을 함
2. 그 첫 로그인때 GET해오는 정보 중 result.setting만 가져옴 (이건 authStore 부분에 구현)
3. 그 값으로 settingStore 초기화해줌
4. 만약 사용자가 값을 바꾸고 저장을 누르면, DB에 PUT요청을 보내고 모달을 닫음. settingStore는 사용자가 바꾼 최신 상태를 계속 들고있음
5. 로그아웃하면 settingStore 비움

프리셋 버튼 관련 로직:
사용자가 모달을 열 때마다 사용자의 설정값과 프리셋을 비교하여 (금지어목록은 비교 대상에서 제외)
만약 프리셋 중 사용자 설정값과 일치하는 것이 있다면 해당 프리셋 버튼을 활성화
만약 없다면 프리셋 버튼은 전부 대기상태
----------------------------- */

// 버블링 방지
const stopPropagation = (e) => e.stopPropagation()

// 프리셋
const presets = [{
  kids : {
    "video": {
      "category": {
        "smoke": true,
        "drink": true,
        "sharpObjects": true,
        "flammables": true,
        "firearms": true,
        "exposure": true
      },
      "action": {
        "filtering": true,
        "alert": true,
        "logging": true
      }
    },
    "audio": {
      "category": {
        "profanity": "high",
        "hateSpeech": true,
        "bannedWords": []
      },
      "action": {
        "filtering": true,
        "alert": true,
        "logging": true
      }
    }
  },
  mild : {
    "video": {
      "category": {
        "smoke": true,
        "drink": true,
        "sharpObjects": false,
        "flammables": false,
        "firearms": false,
        "exposure": false
      },
      "action": {
        "filtering": true,
        "alert": true,
        "logging": true
      }
    },
    "audio": {
      "category": {
        "profanity": "mid",
        "hateSpeech": true,
        "bannedWords": []
      },
      "action": {
        "filtering": true,
        "alert": true,
        "logging": true
      }
    }
  },
  spicy : {
    "video": {
      "category": {
        "smoke": false,
        "drink": false,
        "sharpObjects": false,
        "flammables": false,
        "firearms": false,
        "exposure": false
      },
      "action": {
        "filtering": false,
        "alert": false,
        "logging": true
      }
    },
    "audio": {
      "category": {
        "profanity": null,
        "hateSpeech": false,
        "bannedWords": []
      },
      "action": {
        "filtering": false,
        "alert": false,
        "logging": true
      }
    }
  }
}]

// 프리셋 <-> 사용자값 비교 전 금지어 제거 (얘 있으면 정확한 비교가 안되니까)
function removeBannedWords(obj) {
  const cleaned = JSON.parse(JSON.stringify(obj));
  if (cleaned?.audio?.category?.bannedWords) {
    cleaned.audio.category.bannedWords = []; // 항상 빈 배열로 만듦
  }
  return cleaned;
}

// 프리셋 <-> 사용자값 비교
function findMatchingPresetId(userSetting, presetsObj) {
  const cleanedUserSetting = removeBannedWords(userSetting);

  for (const [key, value] of Object.entries(presetsObj)) {
    if (isEqual(cleanedUserSetting, value)) {
      return key;
    }
  }

  return null;
}

// 필터링 모달 함수
function FilteringSettingModal({ isOpen, onClose}) {

  // settingStore에서 사용자 설정값 가져오기
  const {
    video,
    audio,
    updateVideoCategory,
    updateAudioCategory,
  } = useSettingStore();

  // preset 탭(버튼)
    // kids, mild, spicy 중 하나 or null
  const [activePreset, setActivePreset] = useState(null); 

  // 모달 오픈(랜더링) 시 실행
  useEffect(() => {
    if (isOpen) {
      const userSetting = { video, audio };
      const matched = findMatchingPresetId(userSetting, presets);
      setActivePreset(matched);
    }
  }, [isOpen]); // 사용자가 값을 바꿀때마다 실행시키고싶으면 배열에 [, video, audio] 추가하면 됨

  // dirty flags (사용자가 설정값을 어디 영역에서 바꿨는지 확인하는 용도)
  const [isVideoDirty, setIsVideoDirty] = useState(false);
  const [isAudioDirty, setIsAudioDirty] = useState(false); 
  
  // 토글 핸들러
    // 상태 업데이트 + 어떤 영역의 값을 바꿨는지 표시(dirty flags)
  const handleToggleVideo = (key) => {
    updateVideoCategory(key, !video.category[key]);
    setIsVideoDirty(true);
  };

  const handleToggleAudio = (key) => {
    updateAudioCategory(key, !audio.category[key]);
    setIsAudioDirty(true);
  };

  // 최종 설정값 DB에 반영 (PUT요청)
  const updateSetting = async (type, data) => {
    try {
      await axios.put(`http://i13a309.p.ssafy.io:3000/broadcast/setting/${type}`, data);
      console.log(`${type} 설정 저장 성공`);
    } catch (error) {
      console.error(`${type} 설정 저장 실패`, error);
    }
  };

  // (저장 버튼 클릭 시) 설정 저장하는 핸들러
  const handleSave = async () => {
    try {
      const requests = [];

      if (isVideoDirty) {
        requests.push(updateSetting('video', video));
      }
      if (isAudioDirty) {
        requests.push(updateSetting('audio', audio));
      }

      // 모든 요청 병렬 실행 후 대기
      await Promise.all(requests);

      // 저장 성공 시 dirty flag 초기화
      setIsVideoDirty(false);
      setIsAudioDirty(false);
      onClose(); // 모달 닫기

    } catch (err) {
      console.error('설정 저장 중 오류 발생', err);
      alert('설정 저장에 실패했어요. 다시 시도해주세요.');
    }
  };


  if (!isOpen) return null
  
  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-900/90 flex items-center justify-center"
      // onClick={onClose}
    >
      {/* 실제 모달 영역 */}
      <div className="w-[1120px] px-8 py-7 relative bg-zinc-800 rounded-3xl overflow-hidden">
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