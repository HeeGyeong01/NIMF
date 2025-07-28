import { Routes, Route } from "react-router-dom";
import Header from "./components/common/Header";
import HomePage from "./pages/Home";
import PricingPage from "./pages/Pricing";
import LoginPage from "./pages/Login";
import StudioPage from "./pages/Studio/Studio";

function App() {
  return (
    <>
      <Routes>
        <Route
          path="/"
          element={
            <>
              <Header />
              <HomePage />
            </>
          }
        />
        <Route
          path="/pricing"
          element={
            <>
              <Header />
              <PricingPage />
            </>
          }
        />
        <Route
          path="/login"
          element={
            <>
              <Header />
              <LoginPage />
            </>
          }
        />
        <Route
          path="/Studio"
          element={
            <>
              <StudioPage />
            </>
          }
        />
      </Routes>
    </>
  );
}

export default App;
