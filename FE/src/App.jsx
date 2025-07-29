import { Routes, Route } from 'react-router-dom';
import Header from './Components/common/Header';
import Footer from './Components/common/Footer';
import HomePage from './pages/Home';
import PricingPage from './pages/Pricing';
import LoginPage from './pages/Login';
import StudioHeader from './Components/common/Studio-Header';
import Studio from './pages/Studio/Studio';
import StudioFooter from './Components/common/Studio-Footer';
import Nopage from './pages/Nopage';

function App() {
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
            <StudioHeader />
            <Studio />
            <StudioFooter />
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

      {/* 모든 기타 경로 대응 (catch-all) */}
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
