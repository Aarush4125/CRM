import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Share2, BrainCircuit, LogOut, User,
  ChevronLeft, ChevronRight, Menu, X, Circle,
  BarChart3, Building2, Settings
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import NotificationBell from './NotificationBell';

function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }

interface LayoutProps {
  children: React.ReactNode;
  user: { email: string; displayName: string };
  onLogout: () => void;
}

const NAV_ITEMS = [
  { path: '/',          label: 'Dashboard',      icon: LayoutDashboard, group: 'main' },
  { path: '/analytics', label: 'Analytics',      icon: BarChart3,       group: 'main' },
  { path: '/accounts',  label: 'Accounts',       icon: Building2,       group: 'main' },
  { path: '/network',   label: 'Network',         icon: Share2,          group: 'explore' },
  { path: '/gnn',       label: 'GNN Simulation',  icon: BrainCircuit,    group: 'explore' },
  { path: '/settings',  label: 'Settings',        icon: Settings,        group: 'bottom' },
];

const BREADCRUMB_MAP: Record<string, string> = {
  '/':          'Dashboard',
  '/analytics': 'Analytics',
  '/accounts':  'Accounts',
  '/network':   'Lead Network',
  '/gnn':       'GNN Simulation',
  '/settings':  'Settings',
};

async function checkServerStatus(): Promise<boolean> {
  try {
    const res = await fetch('http://localhost:3001/api/status', { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch { return false; }
}

export default function Layout({ children, user, onLogout }: LayoutProps) {
  const location = useLocation();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem('sidebar_collapsed') === 'true'; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);

  const toggleCollapsed = () => {
    setCollapsed(c => {
      const next = !c;
      try { localStorage.setItem('sidebar_collapsed', String(next)); } catch {}
      return next;
    });
  };

  useEffect(() => {
    checkServerStatus().then(setServerOnline);
    const id = setInterval(() => checkServerStatus().then(setServerOnline), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const breadcrumb = BREADCRUMB_MAP[location.pathname] ?? 'Page';

  const mainItems = NAV_ITEMS.filter(i => i.group === 'main');
  const exploreItems = NAV_ITEMS.filter(i => i.group === 'explore');
  const bottomItems = NAV_ITEMS.filter(i => i.group === 'bottom');

  const NavLink = ({ item }: { item: typeof NAV_ITEMS[0] }) => {
    const Icon = item.icon;
    const active = location.pathname === item.path;
    return (
      <Link
        to={item.path}
        title={collapsed ? item.label : undefined}
        className={cn(
          "relative flex items-center gap-3 rounded-xl text-sm font-medium transition-all group",
          collapsed ? "px-2 py-3 justify-center" : "px-4 py-3",
          active ? "bg-zinc-900 text-white shadow-md" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
        )}
      >
        <Icon size={18} className="shrink-0" />
        {!collapsed && <span>{item.label}</span>}
        {collapsed && (
          <span className="absolute left-14 bg-zinc-900 text-white text-xs font-bold px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-50 transition-opacity shadow-lg">
            {item.label}
          </span>
        )}
      </Link>
    );
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={cn("flex items-center gap-3 border-b border-black/5 transition-all duration-200",
        collapsed ? "p-4 justify-center" : "p-6")}>
        <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center text-white shrink-0">
          <BrainCircuit size={18} />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <span className="font-bold tracking-tight text-lg leading-none block">CRM.AI</span>
            <p className="text-[9px] text-zinc-400 uppercase font-bold tracking-widest mt-0.5">Intelligence Platform</p>
          </div>
        )}
      </div>

      {/* Nav groups */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {/* Main */}
        {!collapsed && <p className="text-[8px] font-bold uppercase tracking-widest opacity-30 px-4 pt-2 pb-1">Main</p>}
        {mainItems.map(item => <NavLink key={item.path} item={item} />)}

        {/* Explore */}
        {!collapsed && <p className="text-[8px] font-bold uppercase tracking-widest opacity-30 px-4 pt-4 pb-1">Intelligence</p>}
        {collapsed && <div className="border-t border-black/5 my-2" />}
        {exploreItems.map(item => <NavLink key={item.path} item={item} />)}
      </nav>

      {/* Server status */}
      <div className={cn("px-4 py-2 flex items-center gap-2", collapsed && "justify-center px-2")}>
        <Circle size={8} className={cn("shrink-0",
          serverOnline === null ? "text-zinc-300 fill-zinc-300" :
          serverOnline ? "text-emerald-500 fill-emerald-500" : "text-rose-500 fill-rose-500"
        )} />
        {!collapsed && (
          <span className={cn("text-[9px] font-bold uppercase tracking-widest",
            serverOnline === null ? "text-zinc-400" : serverOnline ? "text-emerald-600" : "text-rose-500")}>
            {serverOnline === null ? 'Checking...' : serverOnline ? 'API Online' : 'API Offline'}
          </span>
        )}
      </div>

      {/* Bottom nav (settings) */}
      <div className="px-3 pb-2 border-t border-black/5 pt-2">
        {bottomItems.map(item => <NavLink key={item.path} item={item} />)}
      </div>

      {/* User + logout */}
      <div className="p-3 border-t border-black/5">
        <div className={cn("flex items-center gap-3 px-3 py-3 bg-zinc-50 rounded-xl",
          collapsed && "px-2 justify-center")}>
          <div className="w-8 h-8 bg-zinc-200 rounded-full flex items-center justify-center text-zinc-500 shrink-0">
            <User size={16} />
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate text-zinc-900">{user.displayName}</p>
              <p className="text-[10px] text-zinc-400 truncate">{user.email}</p>
            </div>
          )}
          <button onClick={onLogout} title="Sign out" className="text-zinc-400 hover:text-red-500 transition-colors shrink-0">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f5f5] flex">
      {/* Desktop sidebar */}
      <aside className={cn(
        "hidden md:flex flex-col bg-white border-r border-black/5 relative transition-all duration-200 shrink-0",
        collapsed ? "w-16" : "w-64"
      )}>
        <SidebarContent />
        <button
          onClick={toggleCollapsed}
          className="absolute -right-3 top-20 w-6 h-6 bg-white border border-black/10 rounded-full flex items-center justify-center shadow-sm hover:shadow-md transition-shadow z-10 text-zinc-400 hover:text-zinc-700"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
        </button>
      </aside>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 md:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Mobile drawer */}
      <aside className={cn(
        "fixed top-0 left-0 h-full w-64 bg-white border-r border-black/5 z-50 md:hidden transition-transform duration-200",
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <button onClick={() => setMobileOpen(false)} className="absolute top-4 right-4 p-1.5 hover:bg-zinc-100 rounded-lg z-10">
          <X size={16} className="text-zinc-500" />
        </button>
        <SidebarContent />
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur border-b border-black/5 px-4 md:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setMobileOpen(true)} className="md:hidden p-1.5 hover:bg-zinc-100 rounded-lg shrink-0">
              <Menu size={18} className="text-zinc-600" />
            </button>
            <nav className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-400 min-w-0">
              <span className="truncate">CRM.AI</span>
              <ChevronRight size={10} className="shrink-0" />
              <span className="text-zinc-700 truncate">{breadcrumb}</span>
            </nav>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="md:hidden flex items-center gap-1.5">
              <Circle size={7} className={cn(
                serverOnline === null ? "text-zinc-300 fill-zinc-300" :
                serverOnline ? "text-emerald-500 fill-emerald-500" : "text-rose-500 fill-rose-500"
              )} />
              <span className="text-[9px] font-bold uppercase text-zinc-400">
                {serverOnline ? 'Online' : 'Offline'}
              </span>
            </div>
            <NotificationBell />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-8 lg:p-10">
            <div className="max-w-7xl mx-auto">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
