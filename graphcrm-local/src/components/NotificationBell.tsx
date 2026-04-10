import React, { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck, X, Zap, Info, AlertTriangle } from 'lucide-react';
import { notificationService, onRealtimeEvent } from '../services/api';
import { Notification } from '../types/crmTypes';
import { cn } from '../lib/utils';

export default function NotificationBell() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    notificationService.getUnread().then(setNotifications).catch(() => {});
    const unsub = onRealtimeEvent((event) => {
      if (event.type === 'notification') {
        setNotifications(prev => [event.data, ...prev]);
      }
      if (event.type === 'refresh') {
        notificationService.getUnread().then(setNotifications).catch(() => {});
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const markRead = async (id: string) => {
    await notificationService.markRead(id);
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const markAll = async () => {
    await notificationService.markAllRead();
    setNotifications([]);
    setOpen(false);
  };

  const getIcon = (type: string) => {
    if (type === 'success') return <Zap size={12} className="text-emerald-500" />;
    if (type === 'warning') return <AlertTriangle size={12} className="text-amber-500" />;
    return <Info size={12} className="text-blue-500" />;
  };
  const getBg = (type: string) => {
    if (type === 'success') return 'bg-emerald-50 border-emerald-100';
    if (type === 'warning') return 'bg-amber-50 border-amber-100';
    return 'bg-blue-50 border-blue-100';
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="relative p-2 hover:bg-zinc-100 rounded-lg transition-colors">
        <Bell size={18} className="text-zinc-500" />
        {notifications.length > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center">
            {notifications.length > 9 ? '9+' : notifications.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] z-50">
          <div className="p-3 border-b border-[#141414]/10 flex justify-between items-center bg-[#f9f9f9]">
            <span className="text-[10px] font-bold uppercase tracking-widest">Notifications</span>
            {notifications.length > 0 && (
              <button onClick={markAll} className="text-[9px] font-bold uppercase text-zinc-400 hover:text-zinc-700 flex items-center gap-1">
                <CheckCheck size={11} /> Clear all
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-[10px] opacity-40 italic">No new notifications</div>
            ) : notifications.map(n => (
              <div key={n.id} className={cn("flex gap-3 p-3 border-b border-[#141414]/5 group", getBg(n.type))}>
                <div className="mt-0.5 shrink-0">{getIcon(n.type)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold">{n.title}</p>
                  <p className="text-[9px] opacity-60 mt-0.5 leading-relaxed">{n.message}</p>
                  <p className="text-[8px] font-mono opacity-30 mt-1">
                    {n.createdAt ? new Date(n.createdAt).toLocaleTimeString() : 'just now'}
                  </p>
                </div>
                <button onClick={() => markRead(n.id)}
                  className="p-1 opacity-0 group-hover:opacity-100 hover:bg-white/80 rounded transition-all shrink-0">
                  <X size={10} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
