import { useState } from 'react';
import { Network, Database, Zap, Lock, User, Eye, EyeOff, ShieldCheck } from 'lucide-react';

const DEFAULT_USER = import.meta.env.VITE_USERNAME || 'admin';
const DEFAULT_PASS = import.meta.env.VITE_PASSWORD || 'crm2024';

// Session expires after 8 hours by default; 30 days if "remember me" checked
const SESSION_DURATION_DEFAULT = 8 * 60 * 60 * 1000;
const SESSION_DURATION_REMEMBER = 30 * 24 * 60 * 60 * 1000;

interface AuthProps {
  onAuth: (user: { email: string; displayName: string }) => void;
}

export default function Auth({ onAuth }: AuthProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempts, setAttempts] = useState(0);

  // Lock out after 5 failed attempts
  const isLockedOut = attempts >= 5;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedOut) return;

    setLoading(true);
    setError('');

    // Simulate a small network delay so the UI feels responsive
    setTimeout(() => {
      if (username === DEFAULT_USER && password === DEFAULT_PASS) {
        const expiresAt = Date.now() + (rememberMe ? SESSION_DURATION_REMEMBER : SESSION_DURATION_DEFAULT);
        const session = {
          email: `${username}@localhost`,
          displayName: username,
          expiresAt,
        };
        localStorage.setItem('crm_user', JSON.stringify(session));
        setAttempts(0);
        onAuth({ email: session.email, displayName: session.displayName });
      } else {
        const next = attempts + 1;
        setAttempts(next);
        if (next >= 5) {
          setError('Too many failed attempts. Refresh the page to try again.');
        } else {
          setError(`Invalid username or password. ${5 - next} attempt${5 - next === 1 ? '' : 's'} remaining.`);
        }
      }
      setLoading(false);
    }, 400);
  };

  return (
    <div className="min-h-screen bg-[#E4E3E0] flex items-center justify-center p-4 font-sans">
      <div className="max-w-md w-full">
        {/* Card */}
        <div className="bg-white border border-[#141414] shadow-[8px_8px_0px_0px_rgba(20,20,20,1)] p-8">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-[#141414] text-white">
              <Network size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tighter uppercase italic leading-none">GraphCRM</h1>
              <p className="text-[9px] font-bold uppercase tracking-widest opacity-40 mt-0.5">Intelligence Platform</p>
            </div>
          </div>

          <p className="text-xs text-[#141414]/50 mt-4 mb-8 leading-relaxed">
            Local CRM Intelligence Platform. All data stored on your machine.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            {/* Username */}
            <div>
              <label className="text-[9px] font-bold uppercase opacity-50 block mb-1.5">Username</label>
              <div className="relative">
                <User size={13} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" />
                <input
                  value={username}
                  onChange={e => { setUsername(e.target.value); setError(''); }}
                  placeholder="admin"
                  autoComplete="username"
                  disabled={isLockedOut || loading}
                  className="w-full pl-9 pr-4 py-3 border border-[#141414]/20 text-sm font-mono focus:outline-none focus:border-[#141414] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="text-[9px] font-bold uppercase opacity-50 block mb-1.5">Password</label>
              <div className="relative">
                <Lock size={13} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-30" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  disabled={isLockedOut || loading}
                  className="w-full pl-9 pr-10 py-3 border border-[#141414]/20 text-sm font-mono focus:outline-none focus:border-[#141414] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 opacity-30 hover:opacity-70 transition-opacity"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {/* Remember me */}
            <div className="flex items-center gap-2">
              <input
                id="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={e => setRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#141414] cursor-pointer"
              />
              <label htmlFor="rememberMe" className="text-[10px] font-bold uppercase opacity-50 cursor-pointer select-none">
                Remember me for 30 days
              </label>
            </div>

            {/* Error */}
            {error && (
              <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 flex items-start gap-2">
                <span className="mt-0.5 shrink-0">⚠</span>
                <span>{error}</span>
              </div>
            )}

            {/* Lockout progress */}
            {attempts > 0 && attempts < 5 && (
              <div className="flex gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className={`h-1 flex-1 rounded-full ${i < attempts ? 'bg-rose-400' : 'bg-zinc-100'}`} />
                ))}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading || !username || !password || isLockedOut}
              className="w-full flex items-center justify-center gap-3 bg-[#141414] text-white py-4 px-6 hover:bg-[#141414]/90 transition-all font-bold uppercase tracking-widest text-xs disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Signing in...
                </>
              ) : 'Sign In'}
            </button>
          </form>

          {/* Feature badges */}
          <div className="mt-8 pt-8 border-t border-[#141414]/10 grid grid-cols-3 gap-4">
            {[
              { icon: <Database size={16} />, label: 'SQLite' },
              { icon: <Zap size={16} />, label: 'Local API' },
              { icon: <ShieldCheck size={16} />, label: 'Offline' },
            ].map((b, i) => (
              <div key={i} className="text-center">
                <div className="mx-auto mb-2 opacity-30 flex justify-center">{b.icon}</div>
                <span className="text-[10px] uppercase font-bold opacity-30">{b.label}</span>
              </div>
            ))}
          </div>

          <p className="text-center text-[9px] opacity-25 mt-6 font-mono">
            Default: admin / crm2024 · Change via .env VITE_USERNAME / VITE_PASSWORD
          </p>
        </div>

        {/* Session info below card */}
        <p className="text-center text-[9px] opacity-30 mt-4 font-mono">
          Sessions expire after {rememberMe ? '30 days' : '8 hours'} of inactivity
        </p>
      </div>
    </div>
  );
}
