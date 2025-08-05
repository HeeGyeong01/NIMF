import { create } from 'zustand'

// 프리셋 정의
const videoPresets = {
  kids: {
    category: {
      smoke: false,
      drink: false,
      sharp_objects: false,
      flammables: false,
      firearms: false,
      exposure: false
    },
    action: {
      filtering: true,
      alert: true,
      logging: true
    }
  },
  mild: {
    category: {
      smoke: false,
      drink: false,
      sharp_objects: true,
      flammables: false,
      firearms: false,
      exposure: true
    },
    action: {
      filtering: true,
      alert: true,
      logging: true
    }
  },
  spicy: {
    category: {
      smoke: true,
      drink: true,
      sharp_objects: true,
      flammables: true,
      firearms: true,
      exposure: true
    },
    action: {
      filtering: true,
      alert: true,
      logging: true
    }
  }
}

// video, audio 값들 상태 관리
const useSettingStore = create((set) => ({
  video: {
    category: {
      smoke: false,
      drink: false,
      sharp_objects: false,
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
      profanity: 'low',
      // religious_expression: false,
      // political_expression: false,
      hate_speech: false,
      banned_words: [],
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
  setVideo: (video) => set({ video }),
  setAudio: (audio) => set({ audio }),

  updateVideoCategory: (key, value) =>
    set((state) => ({
      video: {
        ...state.video,
        category: {
          ...state.video.category,
          [key]: value,
        },
      },
    })),

  updateAudioCategory: (key, value) =>
    set((state) => ({
      audio: {
        ...state.audio,
        category: {
          ...state.audio.category,
          [key]: value,
        },
      },
    })),
}))

export default useSettingStore
