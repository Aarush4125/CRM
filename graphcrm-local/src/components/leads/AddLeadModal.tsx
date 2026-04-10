import React, { useState } from 'react';
import { leadService } from '../../services/api';
import { X, UserPlus } from 'lucide-react';

interface AddLeadModalProps { onClose: () => void; }

const INDUSTRIES = ['Technology','Finance','Healthcare','Retail','Manufacturing','Education','Media','Real Estate','Other'];
const SOURCES = ['Website','LinkedIn','Referral','Cold Outreach','Event','Ad Campaign','Other'];

export default function AddLeadModal({ onClose }: AddLeadModalProps) {
  const [form, setForm] = useState({ name:'', email:'', phone:'', title:'', company:'', industry:'Technology', leadSource:'Website', status:'new', assignedRep:'' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (k: string, v: string) => setForm(f => ({...f, [k]: v}));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) { setError('Name and email are required'); return; }
    setSaving(true); setError('');
    try {
      await leadService.create({ ...form, leadScore: 0 });
      onClose();
    } catch (e: any) {
      setError('Failed to create lead. Is the API server running?');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-lg bg-white border border-[#141414] shadow-[8px_8px_0px_0px_rgba(20,20,20,1)]" onClick={e=>e.stopPropagation()}>
        <div className="p-4 border-b border-[#141414] bg-[#f9f9f9] flex justify-between items-center">
          <h3 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2"><UserPlus size={14}/>Add New Lead</h3>
          <button onClick={onClose} className="p-1 hover:bg-rose-100 text-rose-500 rounded"><X size={16}/></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-600 text-xs">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            {[
              { label:'Full Name *', k:'name', placeholder:'Jane Smith' },
              { label:'Email *', k:'email', placeholder:'jane@company.com', type:'email' },
              { label:'Phone', k:'phone', placeholder:'+1 (555) 000-0000' },
              { label:'Job Title', k:'title', placeholder:'VP of Engineering' },
              { label:'Company', k:'company', placeholder:'Acme Corp' },
              { label:'Assigned Rep', k:'assignedRep', placeholder:'Rep name' },
            ].map(f => (
              <div key={f.k}>
                <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">{f.label}</label>
                <input type={f.type||'text'} value={(form as any)[f.k]} onChange={e=>set(f.k,e.target.value)}
                  placeholder={f.placeholder}
                  className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono focus:outline-none focus:border-[#141414]"/>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Industry</label>
              <select value={form.industry} onChange={e=>set('industry',e.target.value)}
                className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white focus:outline-none focus:border-[#141414]">
                {INDUSTRIES.map(i=><option key={i} value={i}>{i}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Lead Source</label>
              <select value={form.leadSource} onChange={e=>set('leadSource',e.target.value)}
                className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white focus:outline-none focus:border-[#141414]">
                {SOURCES.map(s=><option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2 border border-[#141414]/20 text-xs font-bold uppercase hover:bg-zinc-50 transition-all">Cancel</button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2 bg-[#141414] text-white text-xs font-bold uppercase hover:bg-[#141414]/80 transition-all disabled:opacity-40">
              {saving ? 'Creating...' : 'Create Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
