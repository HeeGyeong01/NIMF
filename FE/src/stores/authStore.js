import { create } from 'zustand';
import { persist } from 'zustand/middleware';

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
            setting: {
              video: {
                category: {
                  smoke: userData.result.setting?.video?.category?.smoke ?? false,
                  drink: userData.result.setting?.video?.category?.drink ?? false,
                  sharpObjects: userData.result.setting?.video?.category?.sharpObjects ?? false,
                  flammables: userData.result.setting?.video?.category?.flammables ?? false,
                  firearms: userData.result.setting?.video?.category?.firearms ?? false,
                  exposure: userData.result.setting?.video?.category?.exposure ?? false,
                },
                action: {
                  filtering: userData.result.setting?.video?.action?.filtering ?? false,
                  alert: userData.result.setting?.video?.action?.alert ?? false,
                  logging: userData.result.setting?.video?.action?.logging ?? false,
                },
              },
              audio: {
                category: {
                  profanity: userData.result.setting?.audio?.category?.profanity ?? 'low',
                  hateSpeech: userData.result.setting?.audio?.category?.hateSpeech ?? false,
                  bannedWords: userData.result.setting?.audio?.category?.bannedWords ?? [],
                },
                action: {
                  filtering: userData.result.setting?.audio?.action?.filtering ?? false,
                  alert: userData.result.setting?.audio?.action?.alert ?? false,
                  logging: userData.result.setting?.audio?.action?.logging ?? false,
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
