import { useState, useEffect, useCallback } from 'react';
import { Lead, Account, Activity, Deal, Task, AutomationRule, Notification } from '../types/crmTypes';
import { 
  leadService, accountService, activityService, dealService, taskService,
  automationService, notificationService, onRealtimeEvent
} from '../services/api';

export function useCRMData() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [l, a, act, d, t, r, n] = await Promise.all([
        leadService.getAll(),
        accountService.getAll(),
        activityService.getAll(),
        dealService.getAll(),
        taskService.getAll(),
        automationService.getAll(),
        notificationService.getUnread(),
      ]);
      setLeads(l);
      setAccounts(a);
      setActivities(act);
      setDeals(d);
      setTasks(t);
      setRules(r);
      setNotifications(n);
    } catch (e) {
      console.error('Failed to load CRM data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    // Subscribe to real-time WebSocket events
    const unsub = onRealtimeEvent((event) => {
      if (event.type === 'refresh') {
        refresh();
        return;
      }
      if (event.type === 'notification') {
        setNotifications(prev => [event.data, ...prev]);
        return;
      }
      // Targeted state updates for efficiency
      const [entity, action] = event.type.split(':');
      switch (entity) {
        case 'leads':
          if (action === 'created') setLeads(p => [event.data, ...p]);
          else if (action === 'updated') setLeads(p => p.map(x => x.id === event.data.id ? event.data : x));
          else if (action === 'deleted') setLeads(p => p.filter(x => x.id !== event.data.id));
          break;
        case 'accounts':
          if (action === 'created') setAccounts(p => [event.data, ...p]);
          else if (action === 'updated') setAccounts(p => p.map(x => x.id === event.data.id ? event.data : x));
          else if (action === 'deleted') setAccounts(p => p.filter(x => x.id !== event.data.id));
          break;
        case 'deals':
          if (action === 'created') setDeals(p => [event.data, ...p]);
          else if (action === 'updated') setDeals(p => p.map(x => x.id === event.data.id ? event.data : x));
          else if (action === 'deleted') setDeals(p => p.filter(x => x.id !== event.data.id));
          break;
        case 'activities':
          if (action === 'created') setActivities(p => [event.data, ...p]);
          else if (action === 'deleted') setActivities(p => p.filter(x => x.id !== event.data.id));
          break;
        case 'tasks':
          if (action === 'created') setTasks(p => [event.data, ...p]);
          else if (action === 'updated') setTasks(p => p.map(x => x.id === event.data.id ? event.data : x));
          else if (action === 'deleted') setTasks(p => p.filter(x => x.id !== event.data.id));
          break;
        case 'rules':
          if (action === 'created') setRules(p => [event.data, ...p]);
          else if (action === 'updated') setRules(p => p.map(x => x.id === event.data.id ? event.data : x));
          else if (action === 'deleted') setRules(p => p.filter(x => x.id !== event.data.id));
          break;
      }
    });
    return unsub;
  }, [refresh]);

  return { leads, accounts, activities, deals, tasks, rules, notifications, setNotifications, loading, refresh };
}
