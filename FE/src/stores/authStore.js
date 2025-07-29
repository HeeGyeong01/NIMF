import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(
  persist(
    (set) => ({
      isLoggedIn: false,
      user: null,

      login: (userData) =>
        set({
          isLoggedIn: true,
          user: {
            user_id: userData.user_id,
            name: userData.name,
            first_name: userData.first_name,
            last_name: userData.last_name,
            picture: userData.picture,
            pricing: userData.pricing,
            access_token: userData.access_token,
            expires_in: userData.expires_in,
            setting: {
              video: {
                category: {
                  smoke: userData.setting?.video?.category?.smoke ?? false,
                  drink: userData.setting?.video?.category?.drink ?? false,
                  sharp_objects: userData.setting?.video?.category?.sharp_objects ?? false,
                  flammables: userData.setting?.video?.category?.flammables ?? false,
                  firearms: userData.setting?.video?.category?.firearms ?? false,
                  exposure: userData.setting?.video?.category?.exposure ?? false,
                },
                action: {
                  filtering: userData.setting?.video?.action?.filtering ?? false,
                  alert: userData.setting?.video?.action?.alert ?? false,
                  logging: userData.setting?.video?.action?.logging ?? false,
                },
              },
              audio: {
                category: {
                  profanity: userData.setting?.audio?.category?.profanity ?? 'low',
                  religious_expression:
                    userData.setting?.audio?.category?.religious_expression ?? false,
                  political_expression:
                    userData.setting?.audio?.category?.political_expression ?? false,
                  hate_speech: userData.setting?.audio?.category?.hate_speech ?? false,
                  banned_words: userData.setting?.audio?.category?.banned_words ?? [],
                },
                action: {
                  filtering: userData.setting?.audio?.action?.filtering ?? false,
                  alert: userData.setting?.audio?.action?.alert ?? false,
                  logging: userData.setting?.audio?.action?.logging ?? false,
                },
              },
            },
          },
        }),

      logout: () => set({ isLoggedIn: false, user: null }),
    }),
    {
      name: 'auth-storage',
      getStorage: () => localStorage,
    },
  ),
);
