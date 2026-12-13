import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { GameProvider, useGame } from './context/GameContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import GachaPage from './pages/GachaPage';
import InventoryPage from './pages/InventoryPage';
import DeckBuilderPage from './pages/DeckBuilderPage';
import LobbyPage from './pages/LobbyPage';
import BattlePage from './pages/BattlePage';
import HistoryPage from './pages/HistoryPage';
import LeaderboardPage from './pages/LeaderboardPage';
import ProfilePage from './pages/ProfilePage';
import UiKitPage from './pages/UiKitPage';
import { AdminLayout } from './pages/admin/adminKit';
import { BackgroundMusic } from './components/BackgroundMusic';
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminSummaryPage from './pages/admin/AdminSummaryPage';
import AdminCardsPage from './pages/admin/AdminCardsPage';
import AdminQuestionsPage from './pages/admin/AdminQuestionsPage';
import AdminPlayersPage from './pages/admin/AdminPlayersPage';
import AdminInboxPage from './pages/admin/AdminInboxPage';

function ProtectedRoutes() {
  const { user, ready } = useGame();
  if (!ready) return <div className="min-h-screen bg-[#070910] text-[#00F0FF] flex items-center justify-center font-mono">CONNECTING TO DEVARENA API...</div>;
  return user ? <Outlet /> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <GameProvider>
      <BrowserRouter>
        <BackgroundMusic />
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/ui-kit" element={<UiKitPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminSummaryPage />} />
            <Route path="cards" element={<AdminCardsPage />} />
            <Route path="questions" element={<AdminQuestionsPage />} />
            <Route path="players" element={<AdminPlayersPage />} />
            <Route path="inbox" element={<AdminInboxPage />} />
          </Route>
          <Route element={<ProtectedRoutes />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/gacha" element={<GachaPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/deck" element={<DeckBuilderPage />} />
            <Route path="/lobby" element={<LobbyPage />} />
            <Route path="/battle" element={<BattlePage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </GameProvider>
  );
}