import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { isEqual, cloneDeep  } from 'lodash'; // 프리셋<->사용자설정 비교용 lodash 설치
import useSettingStore from '@/stores/settingStore'; // store import

import { Button } from '@/components/ui/button';
import XIcon from '@/assets/icons/x.svg?react';
import InfoCircle from '@/assets/icons/info-circle.svg?react';
import PresetTabs from './PresetTabs';
import VideoFilterSection from './VideoFilterSection';
import AudioFilterSection from './AudioFilterSection';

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
const presets = {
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
}



// // 프리셋 <-> 사용자값 비교 전 금지어 제거 (얘 있으면 정확한 비교가 안되니까)
// function removeBannedWords(obj) {
//   const cleaned = JSON.parse(JSON.stringify(obj));
//   if (cleaned?.audio?.category?.bannedWords) {
//     cleaned.audio.category.bannedWords = []; // 항상 빈 배열로 만듦
//   }
//   return cleaned;
// }

// 객체 내에서 특정 key들(경로) 제외 (현재는 금지어 제외 하나에만 씀)
function deepOmit(obj, paths = []) {
  const result = typeof structuredClone === 'function' 
    ? structuredClone(obj)
    : JSON.parse(JSON.stringify(obj));

  for (const path of paths) {
    const keys = path.split('.');
    let temp = result; 
    for (let i = 0; i < keys.length - 1; i++) {
      if (!temp[keys[i]]) break;
      temp = temp[keys[i]];
    }
    if (temp && typeof temp === 'object') {
      delete temp[keys[keys.length - 1]];
    }
  }
  return result;
}


// 프리셋 <-> 사용자값 비교
function findMatchingPresetId(userSetting, presetsObj) {
  const cleanedUserSetting = deepOmit(userSetting, ['audio.category.bannedWords']);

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
  const { video, audio } = useSettingStore();

  // 설정값 초기화 함수 가져오기
  const initializeSetting = useSettingStore((s) => s.initializeSetting)

  // 사용자 설정값 복사 저장해둘 공간
  const originalSettingRef = useRef(null); 

  // preset 탭(버튼) 상태관리
    // kids, mild, spicy 중 하나 or null
  const [activePreset, setActivePreset] = useState(null); 

  // dirty flags (사용자가 설정값을 바꿨는지 확인하는 용도)
  const [isDirty, setIsDirty] = useState(false);

  // 모달 오픈(랜더링)시 사용자 값에 따라 프리셋 버튼 활성화 
  useEffect(() => {
    if (isOpen) {
      const userSetting = { video, audio };
      originalSettingRef.current = cloneDeep(userSetting);  // 원본 사용자 설정값 저장
      const matched = findMatchingPresetId(userSetting, presets); // 프리셋<->사용자값 비교
      setActivePreset(matched);
      setIsDirty(false);
      console.log("모달 열림")
    }
  }, [isOpen]); // 사용자가 값을 바꿀때마다 실행시키고싶으면 배열에 [, video, audio] 추가하면 됨


  // Preset 변경 시 store 전체 Preset 세팅값으로 덮어쓰기 (금지어 제외)
  useEffect(() => {
    if (!activePreset || !presets[activePreset]) return;
  
    const currentBannedWords = audio?.category?.bannedWords || [];
  
    const presetWithoutBannedWords = deepOmit(presets[activePreset], [
      'audio.category.bannedWords',
    ]);
  
    const mergedSetting = {
      ...presetWithoutBannedWords,
      audio: {
        ...presetWithoutBannedWords.audio,
        category: {
          ...presetWithoutBannedWords.audio.category,
          bannedWords: currentBannedWords,
        },
      },
    };
  
    initializeSetting(mergedSetting);
    setIsDirty(false);
  }, [activePreset]);
  


  // video OR audio 바뀔 때마다 preset 버튼 해제
  useEffect(() => {
    // 모달이 열려 있고, 사용자가 직접 건드려서 store가 변경된 경우
    if (isDirty && activePreset !== null) {
      setActivePreset(null);
    }
  }, [isDirty]);


  // 최종 설정값 DB에 반영 (PUT요청)
  const handleSave = async (data) => {
    try {
      await axios.put(`http://i13a309.p.ssafy.io:3000/broadcast/setting`, data);
      console.log(`필터링 setting 저장 성공`);
      onClose();
    } catch (error) {
      console.error(`필터링 setting 저장 실패`, error);
    }
  };


  if (!isOpen) return null
  
  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-900/90 flex items-center justify-center"
      // onClick={onClose}
    >
      {/* 실제 모달 영역 */}
      <div className="flex flex-col h-[820px] w-[1120px] gap-4 px-8 py-7 relative bg-zinc-800 rounded-3xl overflow-hidden">
        {/* 닫기 버튼 */}
        <button
          onClick={(e) => {
            stopPropagation(e);
            useSettingStore.setState(originalSettingRef.current); // 상태 복원
            onClose();
          }}
          className="absolute top-5 right-5 text-zinc-500 hover:text-zinc-400"
          aria-label="닫기"
        >
          <XIcon className="w-7 h-7" />
        </button>
  
        {/* 🔽 스크롤 가능 영역으로 감싸기 */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="self-stretch space-y-6">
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
            <div className="self-stretch items-stretch flex flex-col justify-start gap-4 ">
              {/* 탭 영역 */}
              <PresetTabs
                activePreset={activePreset}
                onSelectPreset={setActivePreset}
              />
              <div className="self-stretch flex flex-wrap justify-start items-stretch gap-4">
                {/* 영상 세팅 영역 */}
                <VideoFilterSection 
                  markDirty={() => setIsDirty(true)}
                />
                {/* 음성 세팅 영역 */}
                <AudioFilterSection
                  markDirty={() => setIsDirty(true)}
                />
              </div>
            </div>
          </div>
        </div>
  
        <Button
          variant="modalButton"
          size="modalButton"
          onClick={() => handleSave({ video, audio })}
        >
          저장하기
        </Button>
      </div>
    </div>
  )  
}

export default FilteringSettingModal


  // // dirty flags (사용자가 설정값을 어디 영역에서 바꿨는지 확인하는 용도)
  // const [isVideoDirty, setIsVideoDirty] = useState(false);
  // const [isAudioDirty, setIsAudioDirty] = useState(false); 
  

  // // PUT 요청 영상/음성에 각각 보내던 코드
  // const updateSetting = async (type, data) => {
  //   try {
  //     await axios.put(`http://i13a309.p.ssafy.io:3000/broadcast/setting/${type}`, data);
  //     console.log(`${type} 설정 저장 성공`);
  //   } catch (error) {
  //     console.error(`${type} 설정 저장 실패`, error);
  //   }
  // };

  // // (저장 버튼 클릭 시) 설정 저장하는 핸들러
  // const handleSave = async () => {
  //   try {
  //     const requests = [];

  //     if (isVideoDirty) {
  //       requests.push(updateSetting('video', video));
  //     }
  //     if (isAudioDirty) {
  //       requests.push(updateSetting('audio', audio));
  //     }

  //     // 모든 요청 병렬 실행 후 대기
  //     await Promise.all(requests);

  //     // 저장 성공 시 dirty flag 초기화
  //     setIsVideoDirty(false);
  //     setIsAudioDirty(false);
  //     onClose(); // 모달 닫기

  //   } catch (err) {
  //     console.error('설정 저장 중 오류 발생', err);
  //     alert('설정 저장에 실패했어요. 다시 시도해주세요.');
  //   }
  // };