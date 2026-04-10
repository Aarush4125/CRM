import React, { useState } from 'react';
import { AutomationRule } from '../../types/crmTypes';
import { cn } from '../../lib/utils';
import { automationService } from '../../services/api';
import { Zap, Plus, Trash2, ToggleLeft, ToggleRight, Settings, X, Save } from 'lucide-react';

interface Props { rules: AutomationRule[]; }

const TRIGGER_TYPES = [
  { value:'lead_created', label:'Lead Created' },
  { value:'lead_score_changed', label:'Lead Score Changed' },
  { value:'activity_logged', label:'Activity Logged' },
  { value:'deal_stage_changed', label:'Deal Stage Changed' },
];
const ACTION_TYPES = [
  { value:'create_task', label:'Create Task' },
  { value:'send_email', label:'Queue Email' },
  { value:'assign_sales_rep', label:'Assign Sales Rep' },
  { value:'move_pipeline_stage', label:'Move Pipeline Stage' },
  { value:'update_lead_status', label:'Update Lead Status' },
];
const OPERATORS = ['>','<','>=','<=','==','!=','contains'];
const CONDITION_FIELDS: Record<string,string[]> = {
  lead_score_changed:['leadScore'], activity_logged:['type'],
  lead_created:['industry','leadSource'], deal_stage_changed:['stage'],
};

const emptyRule = (): Omit<AutomationRule,'id'> => ({
  name:'', trigger:{type:'lead_created', conditions:{field:'',operator:'==',value:''}},
  action:{type:'create_task', payload:{}}, isActive:true
});

export default function AutomationManager({ rules }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingRule, setEditingRule] = useState<AutomationRule|null>(null);
  const [form, setForm] = useState<Omit<AutomationRule,'id'>>(emptyRule());
  const [saving, setSaving] = useState(false);

  const openCreate = () => { setEditingRule(null); setForm(emptyRule()); setShowForm(true); };
  const openEdit = (r: AutomationRule) => { setEditingRule(r); setForm({name:r.name,trigger:r.trigger,action:r.action,isActive:r.isActive}); setShowForm(true); };

  const handleSave = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editingRule) await automationService.update(editingRule.id, form);
      else await automationService.create(form);
      setShowForm(false);
    } finally { setSaving(false); }
  };

  const handleToggle = (r: AutomationRule) => automationService.update(r.id, {isActive: !r.isActive});
  const handleDelete = (id: string) => { if (window.confirm('Delete this rule?')) automationService.delete(id); };
  const setTT = (type: string) => setForm(f => ({...f, trigger:{type, conditions:{field:CONDITION_FIELDS[type]?.[0]||'',operator:'==',value:''}}}));
  const setP = (k: string, v: string) => setForm(f => ({...f, action:{...f.action, payload:{...f.action.payload,[k]:v}}}));

  const renderPayload = () => {
    const t = form.action.type; const p = form.action.payload;
    if (t === 'create_task') return (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <select value={p.taskType||'follow_up'} onChange={e=>setP('taskType',e.target.value)} className="border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white">
            {['follow_up','call','email','meeting'].map(x=><option key={x} value={x}>{x}</option>)}
          </select>
          <input type="number" value={p.dueDays||1} onChange={e=>setP('dueDays',e.target.value)} placeholder="Due days" className="border border-[#141414]/20 text-xs px-2 py-1.5 font-mono"/>
        </div>
        <input value={p.description||''} onChange={e=>setP('description',e.target.value)} placeholder="Description..." className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono"/>
      </div>
    );
    if (t === 'send_email') return (
      <div className="space-y-2">
        <input value={p.subject||''} onChange={e=>setP('subject',e.target.value)} placeholder="Subject..." className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono"/>
        <textarea value={p.body||''} onChange={e=>setP('body',e.target.value)} rows={2} placeholder="Body..." className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono resize-none"/>
      </div>
    );
    if (t === 'assign_sales_rep') return (
      <input value={p.repName||''} onChange={e=>setP('repName',e.target.value)} placeholder="Rep name" className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono"/>
    );
    if (t === 'move_pipeline_stage') return (
      <select value={p.stage||'Qualified'} onChange={e=>setP('stage',e.target.value)} className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white">
        {['New Lead','Qualified','Demo Scheduled','Proposal Sent','Negotiation','Closed Won','Closed Lost'].map(s=><option key={s} value={s}>{s}</option>)}
      </select>
    );
    if (t === 'update_lead_status') return (
      <select value={p.status||'contacted'} onChange={e=>setP('status',e.target.value)} className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white">
        {['new','contacted','qualified','nurture','lost'].map(s=><option key={s} value={s}>{s}</option>)}
      </select>
    );
    return null;
  };

  return (
    <div className="bg-white border border-[#141414] shadow-[8px_8px_0px_0px_rgba(20,20,20,1)] overflow-hidden">
      <div className="p-4 border-b border-[#141414] bg-[#f9f9f9] flex justify-between items-center">
        <h3 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
          <Zap size={14} className="text-amber-500"/>Automation Engine
          <span className="ml-2 px-1.5 py-0.5 bg-emerald-100 text-emerald-700 text-[9px] font-bold uppercase rounded">
            {rules.filter(r=>r.isActive).length} active
          </span>
        </h3>
        <button onClick={openCreate} className="px-3 py-1 border border-[#141414] text-[10px] font-bold uppercase hover:bg-[#141414] hover:text-white transition-all flex items-center gap-1">
          <Plus size={12}/>New Rule
        </button>
      </div>

      {showForm && (
        <div className="border-b border-[#141414] p-6 bg-[#fffbf0]">
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-xs font-bold uppercase tracking-widest">{editingRule ? 'Edit Rule' : 'Create New Rule'}</h4>
            <button onClick={() => setShowForm(false)} className="p-1 hover:bg-rose-100 rounded"><X size={14}/></button>
          </div>
          <div className="space-y-4">
            <div>
              <label className="text-[9px] uppercase font-bold opacity-50 block mb-1">Rule Name *</label>
              <input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Auto-qualify hot leads"
                className="w-full border border-[#141414]/30 text-xs px-3 py-2 font-mono focus:outline-none focus:border-[#141414]"/>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 border border-[#141414]/10 bg-white space-y-3">
                <span className="text-[9px] font-bold uppercase opacity-60 block">WHEN (Trigger)</span>
                <select value={form.trigger.type} onChange={e=>setTT(e.target.value)} className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white">
                  {TRIGGER_TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                {form.trigger.type !== 'lead_created' && (
                  <div className="space-y-2">
                    <span className="text-[9px] font-bold uppercase opacity-40 block">Condition (optional)</span>
                    <div className="grid grid-cols-3 gap-1">
                      <select value={form.trigger.conditions?.field||''} onChange={e=>setForm(f=>({...f,trigger:{...f.trigger,conditions:{...f.trigger.conditions,field:e.target.value}}}))}
                        className="border border-[#141414]/20 text-[10px] px-1.5 py-1 font-mono bg-white">
                        {(CONDITION_FIELDS[form.trigger.type]||[]).map(f=><option key={f} value={f}>{f}</option>)}
                      </select>
                      <select value={form.trigger.conditions?.operator||'=='} onChange={e=>setForm(f=>({...f,trigger:{...f.trigger,conditions:{...f.trigger.conditions,operator:e.target.value}}}))}
                        className="border border-[#141414]/20 text-[10px] px-1.5 py-1 font-mono bg-white">
                        {OPERATORS.map(op=><option key={op} value={op}>{op}</option>)}
                      </select>
                      <input value={form.trigger.conditions?.value||''} onChange={e=>setForm(f=>({...f,trigger:{...f.trigger,conditions:{...f.trigger.conditions,value:e.target.value}}}))}
                        placeholder="value" className="border border-[#141414]/20 text-[10px] px-1.5 py-1 font-mono"/>
                    </div>
                  </div>
                )}
              </div>
              <div className="p-3 border border-[#141414]/10 bg-white space-y-3">
                <span className="text-[9px] font-bold uppercase opacity-60 block">THEN (Action)</span>
                <select value={form.action.type} onChange={e=>setForm(f=>({...f,action:{type:e.target.value,payload:{}}}))}
                  className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white">
                  {ACTION_TYPES.map(a=><option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
                {renderPayload()}
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={form.isActive} onChange={e=>setForm(f=>({...f,isActive:e.target.checked}))} className="w-3.5 h-3.5"/>
              <span className="text-[10px] font-bold uppercase opacity-60">Active immediately</span>
            </label>
            <button onClick={handleSave} disabled={saving||!form.name.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-[#141414] text-white text-[10px] font-bold uppercase hover:bg-[#141414]/80 disabled:opacity-40">
              <Save size={12}/>{saving ? 'Saving...' : editingRule ? 'Update Rule' : 'Create Rule'}
            </button>
          </div>
        </div>
      )}

      <div className="p-6">
        <div className="space-y-4">
          {rules.length === 0 ? (
            <div className="py-12 border-2 border-dashed border-[#141414]/10 flex flex-col items-center justify-center gap-4">
              <Settings size={32} className="opacity-10"/>
              <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">No automation rules yet</p>
            </div>
          ) : rules.map(rule => (
            <div key={rule.id} onClick={() => openEdit(rule)}
              className={cn("p-4 border bg-[#f9f9f9] group hover:border-[#141414] transition-all cursor-pointer",
                rule.isActive ? "border-[#141414]/20" : "border-[#141414]/5 opacity-60")}>
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h4 className="text-sm font-bold uppercase mb-1">{rule.name}</h4>
                  <p className="text-[10px] opacity-60 font-mono">WHEN: {rule.trigger.type} → DO: {rule.action.type}</p>
                </div>
                <div className="flex items-center gap-2" onClick={e=>e.stopPropagation()}>
                  <button onClick={()=>handleToggle(rule)} className="opacity-60 hover:opacity-100 transition-opacity">
                    {rule.isActive ? <ToggleRight size={24} className="text-emerald-500"/> : <ToggleLeft size={24}/>}
                  </button>
                  <button onClick={()=>handleDelete(rule.id)} className="p-1.5 hover:bg-rose-500 hover:text-white transition-all opacity-0 group-hover:opacity-100">
                    <Trash2 size={14}/>
                  </button>
                </div>
              </div>
              {rule.trigger.conditions?.field && (
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#141414]/5">
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold uppercase opacity-40">Condition</span>
                    <div className="text-[10px] font-mono bg-white p-1.5 border border-[#141414]/5">
                      {rule.trigger.conditions.field} {rule.trigger.conditions.operator} {rule.trigger.conditions.value}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold uppercase opacity-40">Action Config</span>
                    <div className="text-[10px] font-mono bg-white p-1.5 border border-[#141414]/5 truncate">{JSON.stringify(rule.action.payload)}</div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="mt-8 p-4 bg-[#141414] text-white">
          <div className="flex items-center gap-2 mb-2"><Zap size={14} className="text-amber-400"/><h4 className="text-[10px] font-bold uppercase tracking-widest">Lead Scoring Logic</h4></div>
          <p className="text-[10px] leading-relaxed opacity-70 italic font-serif">
            Scores update automatically on every activity: Demo +20, Meeting +15, Webinar +10, Call +5, Download +8, Email +2. Leads reaching 80+ are auto-qualified and a follow-up task is created instantly.
          </p>
        </div>
      </div>
    </div>
  );
}
