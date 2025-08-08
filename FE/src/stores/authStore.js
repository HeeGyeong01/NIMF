import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import useSettingStore from '@/stores/settingStore';

const useAuthStore = create(
  persist(
    (set) => ({
      isHydrated: false, // ✅ 복원 여부

      isLoggedIn: false,
      isNewUser: true,

      userInfo: null, // user 프로필
      video: null,    // 평탄화된 세팅값
      audio: null,

      login: (userData) => {
        const videoSetting = userData.result.setting?.video || {};
        const audioSetting = userData.result.setting?.audio || {};

        set({
          isLoggedIn: true,
          isNewUser: userData.is_new_user ?? true,
          userInfo: {
            email: userData.result.email,
            name: userData.result.name,
            first_name: userData.result.first_name,
            last_name: userData.result.last_name,
            picture: userData.result.picture,
            pricing: userData.result.pricing,
          },
          video: videoSetting,
          audio: audioSetting,
        });
      },

      logout: () =>
        set({
          isLoggedIn: false,
          isNewUser: false,
          userInfo: null,
          video: null,
          audio: null,
        }),

      setIsNewUser: (value) => set({ isNewUser: value }),
    }),
    {
      name: 'auth-storage',
      getStorage: () => localStorage,

      // ✅ 복원 완료시 Setting 초기화 + isHydrated 설정
      onRehydrateStorage: () => (state) => {
        const { video, audio } = state ?? {};
        const { initializeSetting } = useSettingStore.getState();
        if (video && audio) {
          initializeSetting({ video, audio });
        }
        // ✅ 복원 완료 플래그 ON
        setTimeout(() => {
          useAuthStore.setState({ isHydrated: true });
        }, 0);
      },
    }
  )
);

export default useAuthStore;
