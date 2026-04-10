import React, { useState, useEffect } from 'react';
import { Lead, Activity, Task, Note, ActivityType } from '../../types/crmTypes';
import { activityService, taskService, noteService, leadService } from '../../services/api';
import { onRealtimeEvent } from '../../services/api';
import { cn } from '../../lib/utils';
import { X, Mail, Phone, Building2, Tag, CheckCircle2, Zap, Plus, Trash2, Calendar, Edit2, Save } from 'lucide-react';

interface LeadDetailProps {
  lead: Lead;
  onClose: () => void;
  onUpdate: (updated: Lead) => void;
}

const ACTIVITY_TYPES: ActivityType[] = ['email', 'call', 'meeting', 'webinar', 'demo', 'download'];
const ACTIVITY_COLORS: Record<string, string> = {
  email:'bg-blue-100 text-blue-700', call:'bg-green-100 text-green-700',
  meeting:'bg-purple-100 text-purple-700', webinar:'bg-orange-100 text-orange-700',
  demo:'bg-rose-100 text-rose-700', download:'bg-zinc-100 text-zinc-700',
};
const SCORE_WEIGHTS: Record<string, number> = { email:2, call:5, meeting:15, webinar:10, demo:20, download:8 };

export default function LeadDetail({ lead, onClose, onUpdate }: LeadDetailProps) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [tab, setTab] = useState<'overview'|'activities'|'tasks'|'notes'>('overview');
  const [currentLead, setCurrentLead] = useState<Lead>(lead);

  const [newActivityType, setNewActivityType] = useState<ActivityType>('call');
  const [newActivityNote, setNewActivityNote] = useState('');
  const [loggingActivity, setLoggingActivity] = useState(false);

  const [newTaskType, setNewTaskType] = useState('follow_up');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [addingTask, setAddingTask] = useState(false);

  const [newNoteContent, setNewNoteContent] = useState('');
  const [addingNote, setAddingNote] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: lead.name, email: lead.email, phone: lead.phone || '',
    title: lead.title, company: lead.company, industry: lead.industry,
    status: lead.status, assignedRep: lead.assignedRep || '',
  });

  const loadData = async () => {
    const [acts, ts, ns] = await Promise.all([
      activityService.getByLead(lead.id),
      taskService.getByLead ? taskService.getByLead(lead.id) : taskService.getAll().then((all: Task[]) => all.filter(t => t.leadId === lead.id)),
      noteService.getByLead(lead.id),
    ]);
    setActivities(acts);
    setTasks(ts);
    setNotes(ns);
  };

  useEffect(() => {
    loadData();
    const unsub = onRealtimeEvent((event) => {
      if (['activities:created','activities:deleted','tasks:created','tasks:updated','tasks:deleted','notes:created','notes:deleted'].includes(event.type)) {
        loadData();
      }
      if (event.type === 'leads:updated' && event.data.id === lead.id) {
        setCurrentLead(event.data);
        onUpdate(event.data);
      }
    });
    return unsub;
  }, [lead.id]);

  const logActivity = async () => {
    setLoggingActivity(true);
    try {
      await activityService.create({ leadId: lead.id, type: newActivityType, notes: newActivityNote });
      setNewActivityNote('');
    } finally { setLoggingActivity(false); }
  };

  const addTask = async () => {
    if (!newTaskDue) return;
    setAddingTask(true);
    try {
      await taskService.create({ leadId: lead.id, taskType: newTaskType, description: newTaskDesc, dueDate: newTaskDue, status: 'pending' });
      setNewTaskDue(''); setNewTaskDesc('');
    } finally { setAddingTask(false); }
  };

  const addNote = async () => {
    if (!newNoteContent.trim()) return;
    setAddingNote(true);
    try {
      await noteService.create({ leadId: lead.id, content: newNoteContent });
      setNewNoteContent('');
    } finally { setAddingNote(false); }
  };

  const toggleTask = async (task: Task) => {
    await taskService.update(task.id, { status: task.status === 'pending' ? 'completed' : 'pending' });
  };

  const saveLeadEdits = async () => {
    const updated = await leadService.update(lead.id, editForm);
    setCurrentLead(updated);
    onUpdate(updated);
    setEditing(false);
  };

  const scoreColor = currentLead.leadScore >= 80 ? 'text-emerald-600' : currentLead.leadScore >= 50 ? 'text-amber-500' : 'text-rose-500';

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={onClose}>
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="p-6 border-b border-[#141414]/10 bg-[#f9f9f9] sticky top-0 z-10">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              {editing ? (
                <input value={editForm.name} onChange={e => setEditForm(f => ({...f,name:e.target.value}))}
                  className="text-xl font-bold border-b border-[#141414] bg-transparent w-full focus:outline-none" />
              ) : (
                <h2 className="text-xl font-bold uppercase tracking-tight">{currentLead.name}</h2>
              )}
              <p className="text-xs opacity-50 mt-0.5">{currentLead.title} @ {currentLead.company}</p>
            </div>
            <div className="flex items-center gap-2 ml-4">
              <button onClick={() => setEditing(!editing)} className="p-1.5 hover:bg-zinc-100 rounded"><Edit2 size={14} /></button>
              {editing && <button onClick={saveLeadEdits} className="p-1.5 hover:bg-emerald-100 text-emerald-600 rounded"><Save size={14} /></button>}
              <button onClick={onClose} className="p-1.5 hover:bg-rose-100 text-rose-500 rounded"><X size={16} /></button>
            </div>
          </div>
          <div className="mt-4">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[9px] uppercase font-bold opacity-40">Lead Score</span>
              <span className={cn("text-sm font-bold", scoreColor)}>{currentLead.leadScore}/100</span>
            </div>
            <div className="h-1.5 bg-zinc-100 rounded-full overflow-hidden">
              <div className={cn("h-full rounded-full transition-all duration-500", currentLead.leadScore >= 80 ? 'bg-emerald-500' : currentLead.leadScore >= 50 ? 'bg-amber-400' : 'bg-rose-400')}
                style={{width:`${currentLead.leadScore}%`}} />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="px-2 py-0.5 bg-zinc-100 text-zinc-600 text-[10px] font-bold uppercase rounded">{currentLead.status}</span>
            {currentLead.assignedRep && <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-[10px] font-bold uppercase rounded">{currentLead.assignedRep}</span>}
            <span className="px-2 py-0.5 bg-zinc-50 text-zinc-500 text-[10px] font-mono rounded">{currentLead.industry}</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-[#141414]/10 flex">
          {(['overview','activities','tasks','notes'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={cn("flex-1 py-3 text-[10px] font-bold uppercase tracking-widest transition-colors",
                tab === t ? "border-b-2 border-[#141414] text-[#141414]" : "text-zinc-400 hover:text-zinc-700")}>
              {t}
              {t === 'tasks' && tasks.filter(t => t.status === 'pending').length > 0 && (
                <span className="ml-1 bg-amber-400 text-white rounded-full text-[8px] px-1">
                  {tasks.filter(t => t.status === 'pending').length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex-1 p-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Email', icon: <Mail size={12}/>, value: editing ? <input value={editForm.email} onChange={e=>setEditForm(f=>({...f,email:e.target.value}))} className="text-xs font-mono border-b border-zinc-200 w-full focus:outline-none bg-transparent"/> : currentLead.email },
                  { label: 'Phone', icon: <Phone size={12}/>, value: editing ? <input value={editForm.phone} onChange={e=>setEditForm(f=>({...f,phone:e.target.value}))} placeholder="+1..." className="text-xs font-mono border-b border-zinc-200 w-full focus:outline-none bg-transparent"/> : (currentLead.phone || '—') },
                  { label: 'Company', icon: <Building2 size={12}/>, value: editing ? <input value={editForm.company} onChange={e=>setEditForm(f=>({...f,company:e.target.value}))} className="text-xs font-mono border-b border-zinc-200 w-full focus:outline-none bg-transparent"/> : currentLead.company },
                  { label: 'Source', icon: <Tag size={12}/>, value: currentLead.leadSource },
                  { label: 'Title', value: editing ? <input value={editForm.title} onChange={e=>setEditForm(f=>({...f,title:e.target.value}))} className="text-xs font-mono border-b border-zinc-200 w-full focus:outline-none bg-transparent"/> : currentLead.title },
                  { label: 'Assigned Rep', value: editing ? <input value={editForm.assignedRep} onChange={e=>setEditForm(f=>({...f,assignedRep:e.target.value}))} placeholder="Rep name" className="text-xs font-mono border-b border-zinc-200 w-full focus:outline-none bg-transparent"/> : (currentLead.assignedRep || 'Unassigned') },
                ].map((f, i) => (
                  <div key={i} className="space-y-1">
                    <label className="text-[9px] font-bold uppercase opacity-40 flex items-center gap-1">{f.icon}{f.label}</label>
                    <div className="text-xs font-mono">{f.value}</div>
                  </div>
                ))}
              </div>

              {/* Quick log */}
              <div className="p-4 border border-[#141414]/10 bg-[#f9f9f9]">
                <h4 className="text-[10px] font-bold uppercase tracking-widest mb-3 flex items-center gap-1">
                  <Zap size={11} className="text-amber-500"/> Log Engagement
                </h4>
                <div className="flex gap-2 flex-wrap mb-3">
                  {ACTIVITY_TYPES.map(t => (
                    <button key={t} onClick={() => setNewActivityType(t)}
                      className={cn("px-2.5 py-1 text-[10px] font-bold uppercase border transition-all",
                        newActivityType === t ? "bg-[#141414] text-white border-[#141414]" : "border-[#141414]/20 hover:border-[#141414]")}>
                      {t} +{SCORE_WEIGHTS[t]}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={newActivityNote} onChange={e=>setNewActivityNote(e.target.value)} placeholder="Optional notes..."
                    className="flex-1 border border-[#141414]/20 text-xs px-2 py-1.5 focus:outline-none focus:border-[#141414]"/>
                  <button onClick={logActivity} disabled={loggingActivity}
                    className="px-3 py-1.5 bg-[#141414] text-white text-[10px] font-bold uppercase hover:bg-[#141414]/80 disabled:opacity-40">
                    {loggingActivity ? '...' : 'Log'}
                  </button>
                </div>
              </div>

              <div>
                <h4 className="text-[10px] font-bold uppercase tracking-widest mb-2 opacity-50">Recent Activity</h4>
                {activities.slice(0, 3).length === 0 ? <p className="text-[10px] opacity-30 italic">No activity yet</p> :
                  activities.slice(0, 3).map(a => (
                    <div key={a.id} className="flex items-center gap-2 text-[10px] mb-2">
                      <span className={cn("px-1.5 py-0.5 font-bold uppercase rounded", ACTIVITY_COLORS[a.type] || 'bg-zinc-100')}>{a.type}</span>
                      <span className="opacity-40 font-mono">{a.timestamp ? new Date(a.timestamp).toLocaleDateString() : '—'}</span>
                      {a.notes && <span className="opacity-60 truncate">{a.notes}</span>}
                    </div>
                  ))
                }
              </div>
            </div>
          )}

          {tab === 'activities' && (
            <div className="space-y-4">
              <div className="p-4 border border-[#141414]/10 bg-[#f9f9f9] space-y-3">
                <div className="flex gap-2 flex-wrap">
                  {ACTIVITY_TYPES.map(t => (
                    <button key={t} onClick={() => setNewActivityType(t)}
                      className={cn("px-2.5 py-1 text-[10px] font-bold uppercase border transition-all",
                        newActivityType === t ? "bg-[#141414] text-white border-[#141414]" : "border-[#141414]/20 hover:border-[#141414]")}>{t}</button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input value={newActivityNote} onChange={e=>setNewActivityNote(e.target.value)} placeholder="Notes..."
                    className="flex-1 border border-[#141414]/20 text-xs px-2 py-1.5 focus:outline-none"/>
                  <button onClick={logActivity} disabled={loggingActivity}
                    className="px-3 py-1.5 bg-[#141414] text-white text-[10px] font-bold uppercase disabled:opacity-40">
                    {loggingActivity ? '...' : 'Log'}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {activities.length === 0 ? <p className="text-[10px] opacity-30 italic text-center py-8">No activities logged</p> :
                  activities.map(a => (
                    <div key={a.id} className="flex items-start gap-3 p-3 border border-[#141414]/5 bg-[#f9f9f9] group">
                      <span className={cn("px-2 py-0.5 text-[10px] font-bold uppercase rounded shrink-0", ACTIVITY_COLORS[a.type] || 'bg-zinc-100')}>{a.type}</span>
                      <div className="flex-1 min-w-0">
                        {a.notes && <p className="text-xs mb-1">{a.notes}</p>}
                        <p className="text-[9px] font-mono opacity-40">{a.timestamp ? new Date(a.timestamp).toLocaleString() : 'Just now'}</p>
                      </div>
                      <button onClick={() => activityService.delete(a.id)}
                        className="p-1 hover:bg-rose-100 text-rose-400 opacity-0 group-hover:opacity-100 transition-all rounded shrink-0"><Trash2 size={11}/></button>
                    </div>
                  ))
                }
              </div>
            </div>
          )}

          {tab === 'tasks' && (
            <div className="space-y-4">
              <div className="p-4 border border-[#141414]/10 bg-[#f9f9f9] space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <select value={newTaskType} onChange={e=>setNewTaskType(e.target.value)}
                    className="border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white">
                    {['follow_up','call','email','meeting','demo','proposal'].map(t=><option key={t} value={t}>{t}</option>)}
                  </select>
                  <input type="date" value={newTaskDue} onChange={e=>setNewTaskDue(e.target.value)}
                    className="border border-[#141414]/20 text-xs px-2 py-1.5 font-mono"/>
                </div>
                <div className="flex gap-2">
                  <input value={newTaskDesc} onChange={e=>setNewTaskDesc(e.target.value)} placeholder="Task description..."
                    className="flex-1 border border-[#141414]/20 text-xs px-2 py-1.5"/>
                  <button onClick={addTask} disabled={addingTask || !newTaskDue}
                    className="px-3 py-1.5 bg-[#141414] text-white text-[10px] font-bold uppercase disabled:opacity-40">
                    {addingTask ? '...' : 'Add'}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {tasks.length === 0 ? <p className="text-[10px] opacity-30 italic text-center py-8">No tasks yet</p> :
                  tasks.map(t => (
                    <div key={t.id} className={cn("flex items-center gap-3 p-3 border group",
                      t.status === 'completed' ? "border-[#141414]/5 opacity-50" : "border-[#141414]/15 bg-[#f9f9f9]")}>
                      <button onClick={() => toggleTask(t)} className="shrink-0">
                        <CheckCircle2 size={16} className={t.status === 'completed' ? 'text-emerald-500' : 'text-zinc-300'}/>
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-xs font-bold uppercase", t.status === 'completed' && "line-through")}>{t.taskType}</p>
                        {t.description && <p className="text-[10px] opacity-60 truncate">{t.description}</p>}
                        <p className="text-[9px] font-mono opacity-40 flex items-center gap-1 mt-0.5">
                          <Calendar size={9}/> Due: {t.dueDate}
                          {t.createdBy === 'automation' && <span className="ml-2 px-1 bg-amber-100 text-amber-600 rounded text-[8px] font-bold">AUTO</span>}
                        </p>
                      </div>
                      <button onClick={() => taskService.delete(t.id)}
                        className="p-1 hover:bg-rose-100 text-rose-400 opacity-0 group-hover:opacity-100 transition-all rounded shrink-0"><Trash2 size={11}/></button>
                    </div>
                  ))
                }
              </div>
            </div>
          )}

          {tab === 'notes' && (
            <div className="space-y-4">
              <div className="p-4 border border-[#141414]/10 bg-[#f9f9f9] space-y-2">
                <textarea value={newNoteContent} onChange={e=>setNewNoteContent(e.target.value)} rows={3}
                  placeholder="Add a note about this lead..."
                  className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 resize-none focus:outline-none focus:border-[#141414]"/>
                <button onClick={addNote} disabled={addingNote || !newNoteContent.trim()}
                  className="px-4 py-1.5 bg-[#141414] text-white text-[10px] font-bold uppercase disabled:opacity-40">
                  {addingNote ? '...' : 'Add Note'}
                </button>
              </div>
              <div className="space-y-3">
                {notes.length === 0 ? <p className="text-[10px] opacity-30 italic text-center py-8">No notes yet</p> :
                  notes.map(n => (
                    <div key={n.id} className="p-3 border border-[#141414]/10 bg-[#f9f9f9] group">
                      <p className="text-xs leading-relaxed">{n.content}</p>
                      <div className="flex justify-between items-center mt-2">
                        <p className="text-[9px] font-mono opacity-40">{n.createdAt ? new Date(n.createdAt).toLocaleString() : 'Just now'}</p>
                        <button onClick={() => noteService.delete(n.id)}
                          className="p-1 hover:bg-rose-100 text-rose-400 opacity-0 group-hover:opacity-100 transition-all rounded"><Trash2 size={11}/></button>
                      </div>
                    </div>
                  ))
                }
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
