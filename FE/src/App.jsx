import { useEffect } from 'react';
import { useNavigate, Routes, Route } from 'react-router-dom';
import Header from '@/components/common/Header';
import Footer from '@/components/common/Footer';
import HomePage from '@/pages/Home';
import PricingPage from '@/pages/pricing/Pricing';
import LoginPage from '@/pages/Login';
import Studio from '@/pages/studio/Studio';
import OAuthCallback from '@/pages/oauth/OAuthCallback';
import Nopage from '@/pages/Nopage';
import useAuthStore from '@/stores/authStore';
import useSettingStore from '@/stores/settingStore';

function App() {
  const navigate = useNavigate();

  const { isHydrated, isLoggedIn, video: authVideo, audio: authAudio } = useAuthStore();
  const initializeSetting = useSettingStore((state) => state.initializeSetting);

  useEffect(() => {
    if (!isHydrated) return; // 🛑 복원 완료 전에는 아무것도 하지 않음

    if (!isLoggedIn || !authVideo || !authAudio) {
      navigate('/login');
    } else {
      initializeSetting({ video: authVideo, audio: authAudio });
    }
  }, [isHydrated, isLoggedIn, authVideo, authAudio, initializeSetting, navigate]);

  return (
    <Routes>
      {/* 홈 페이지 */}
      <Route
        path="/"
        element={
          <>
            <Header />
            <HomePage />
            <Footer />
          </>
        }
      />

      {/* 요금제 페이지 */}
      <Route
        path="/pricing"
        element={
          <>
            <Header />
            <PricingPage />
            <Footer />
          </>
        }
      />

      {/* 로그인 페이지 */}
      <Route
        path="/login"
        element={
          <>
            <Header />
            <LoginPage />
            <Footer />
          </>
        }
      />

      {/* 스튜디오 페이지 */}
      <Route
        path="/studio/*"
        element={
          <>
            <Studio />
          </>
        }
      />

      {/* OAuth 콜백 */}
      <Route
        path="/oauth/callback"
        element={
          <>
            <OAuthCallback />
          </>
        }
      />

      {/* 명시적 404 페이지 */}
      <Route
        path="/nopage"
        element={
          <>
            <Header />
            <Nopage />
            <Footer />
          </>
        }
      />

      {/* 모든 기타 경로 대응 */}
      <Route
        path="*"
        element={
          <>
            <Header />
            <Nopage />
            <Footer />
          </>
        }
      />
    </Routes>
  );
}

export default App;
