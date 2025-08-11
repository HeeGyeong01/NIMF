import { create } from 'zustand'

// video, audio 값들 상태 관리
const useSettingStore = create((set) => ({
  video: {
    category: {
      smoke: false,
      drink: false,
      sharpObjects: false,
      flammables: false,
      firearms: false,
      exposure: false,
    },
    action: {
      filtering: false,
      alert: false,
      logging: false,
    },
  },

  audio: {
    category: {
      profanity: null,
      hateSpeech: false,
      bannedWords: [],
    },
    action: {
      filtering: false,
      alert: false,
      logging: false,
    },
  },

  // ✅ 초기화 함수 (로그인 후 setting 전체 넣기)
  initializeSetting: (setting) => {
    const { video, audio } = setting
    set({ video, audio })
  },

  // 개별 업데이트 (선택)
  // setVideo: (video) => set({ video }),
  // setAudio: (audio) => set({ audio }),

  updateVideoCategory: (key) =>
    set((state) => ({
      video: {
        ...state.video,
        category: {
          ...state.video.category,
          [key]: !state.video.category[key],
        },
      },
    })),

  updateVideoAction: (key) =>
    set((state) => ({
      video: {
        ...state.video,
        action: {
          ...state.video.action,
          [key]: !state.video.action[key],
        },
      },
    })),

  // audio.category 전체 토글 (profanity는 null⇄'low')
  updateAudioCategory: (key) =>
    set((state) => {
      if (key === 'profanity') {
        const cur = state.audio.category.profanity
        return {
          audio: {
            ...state.audio,
            category: {
              ...state.audio.category,
              profanity: cur ? null : 'low',
            },
          },
        }
      }
      return {
        audio: {
          ...state.audio,
          category: {
            ...state.audio.category,
            [key]: !state.audio.category[key],
          },
        },
      }
    }),

  // profanity 레벨 직접 설정
  updateAudioProfanity: (level) =>
    set((state) => ({
      audio: {
        ...state.audio,
        category: {
          ...state.audio.category,
          profanity: level,
        },
      },
    })),
  
  // 금지어 추가
  addBannedWord: (word) => {
    set((state) => {
      const current = state.audio.category.bannedWords || [];
      if (current.includes(word)) return state;
  
      const updated = [...current, word];
      console.log('추가됨:', updated); // ✅ 확인용 로그
  
      return {
        audio: {
          ...state.audio,
          category: {
            ...state.audio.category,
            bannedWords: updated,
          },
        },
      };
    });
  },

  // 금지어 제거
  removeBannedWord: (word) =>
    set((state) => {
      const current = state.audio.category.bannedWords || [];
      const updated = current.filter((w) => w !== word);
      console.log('삭제 후 금지어 목록:', updated);
  
      return {
        audio: {
          ...state.audio,
          category: {
            ...state.audio.category,
            bannedWords: updated,
          },
        },
      };
    }),
  
  updateAudioAction: (key) =>
    set((state) => ({
      audio: {
        ...state.audio,
        action: {
          ...state.audio.action,
          [key]: !state.audio.action[key],
        },
      },
    })),
}))

export default useSettingStore
