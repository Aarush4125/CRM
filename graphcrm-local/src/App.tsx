import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import NetworkPage from './pages/NetworkPage';
import GNNSimulationPage from './pages/GNNSimulationPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AccountsPage from './pages/AccountsPageRoute';
import SettingsPageRoute from './pages/SettingsPageRoute';
import Layout from './components/Layout';
import { BrainCircuit } from 'lucide-react';

interface AppUser { email: string; displayName: string; }

export default function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('crm_user');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (!parsed.expiresAt || Date.now() > parsed.expiresAt) {
          localStorage.removeItem('crm_user');
        } else {
          setUser({ email: parsed.email, displayName: parsed.displayName });
        }
      }
    } catch {
      localStorage.removeItem('crm_user');
    }
    setLoading(false);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('crm_user');
    setUser(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 bg-white rounded-2xl shadow-sm border border-black/5 flex items-center justify-center animate-pulse">
            <BrainCircuit size={24} className="text-zinc-900" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Loading...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Auth onAuth={setUser} />;
  }

  return (
    <BrowserRouter>
      <Layout user={user} onLogout={handleLogout}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/network" element={<NetworkPage />} />
          <Route path="/gnn" element={<GNNSimulationPage />} />
          <Route path="/settings" element={<SettingsPageRoute />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
