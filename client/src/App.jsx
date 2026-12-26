import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { RoomProvider } from './context/RoomContext.jsx';
import { AchievementProvider } from './context/AchievementContext.jsx';
import { GuestOnly, RequireAuth, RequireOnboarding } from './components/Guards.jsx';
import Layout from './components/Layout.jsx';
import SplashScreen from './components/SplashScreen.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import GoalsPage from './pages/GoalsPage.jsx';
import RoomsPage from './pages/RoomsPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import JoinRoomPage from './pages/JoinRoomPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export default function App() {
  const [showSplash, setShowSplash] = useState(() => !sessionStorage.getItem('byl_splash_seen'));

  function finishSplash() {
    sessionStorage.setItem('byl_splash_seen', '1');
    setShowSplash(false);
  }

  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <RoomProvider>
            <AchievementProvider>
              {showSplash && <SplashScreen onFinish={finishSplash} />}
              <Routes>
                <Route element={<GuestOnly />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                </Route>
                <Route path="/join/:code" element={<JoinRoomPage />} />
                <Route element={<RequireAuth />}>
                  <Route path="/onboarding" element={<OnboardingPage />} />
                  <Route element={<RequireOnboarding />}>
                    <Route element={<Layout />}>
                      <Route index element={<DashboardPage />} />
                      <Route path="goals" element={<GoalsPage />} />
                      <Route path="rooms" element={<RoomsPage />} />
                      <Route path="leaderboard" element={<LeaderboardPage />} />
                      <Route path="profile" element={<ProfilePage />} />
                    </Route>
                  </Route>
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </AchievementProvider>
          </RoomProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
