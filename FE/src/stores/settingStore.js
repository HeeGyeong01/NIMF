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
