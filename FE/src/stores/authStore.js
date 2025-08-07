import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// ✅ 1. 디폴트 세팅 정의
const defaultSetting = {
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
      profanity: 'low',
      hateSpeech: false,
      bannedWords: [],
    },
    action: {
      filtering: false,
      alert: false,
      logging: false,
    },
  },
};

export const useAuthStore = create(
  persist(
    (set) => ({
      isLoggedIn: false,
      isNewUser: true,
      user: null,

      login: (userData) =>
        set({
          isLoggedIn: true,
          isNewUser: userData.is_new_user ?? true,
          user: {
            email: userData.result.email,
            name: userData.result.name,
            first_name: userData.result.first_name,
            last_name: userData.result.last_name,
            picture: userData.result.picture,
            pricing: userData.result.pricing,
            access_token: userData.token,
            // ✅ 2. defaultSetting 병합 적용
            setting: {
              video: {
                category: {
                  ...defaultSetting.video.category,
                  ...(userData.result.setting?.video?.category || {}),
                },
                action: {
                  ...defaultSetting.video.action,
                  ...(userData.result.setting?.video?.action || {}),
                },
              },
              audio: {
                category: {
                  ...defaultSetting.audio.category,
                  ...(userData.result.setting?.audio?.category || {}),
                },
                action: {
                  ...defaultSetting.audio.action,
                  ...(userData.result.setting?.audio?.action || {}),
                },
              },
            },
          },
        }),

      logout: () =>
        set({
          isLoggedIn: false,
          isNewUser: false,
          user: null,
        }),

      setIsNewUser: (value) => set({ isNewUser: value }),
    }),
    {
      name: 'auth-storage',
      getStorage: () => localStorage,
    },
  ),
);
