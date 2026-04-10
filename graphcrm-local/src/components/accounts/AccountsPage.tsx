import { useState } from 'react';
import { useCRMData } from '../../hooks/useCRMData';
import { accountService, dealService } from '../../services/api';
import { cn } from '../../lib/utils';
import {
  Building2, Plus, Search, Trash2, ChevronRight, X, Save,
  Users, DollarSign, Globe, MapPin, TrendingUp, Edit2
} from 'lucide-react';
import { Account, Lead, Deal } from '../../types/crmTypes';
import { motion, AnimatePresence } from 'framer-motion';

const INDUSTRIES = ['Technology', 'Finance', 'Healthcare', 'Retail', 'Manufacturing', 'Education', 'Media', 'Real Estate', 'Other'];
const SIZES = ['1-10', '10-50', '50-200', '200-1000', '1000+'];

interface AccountFormState {
  companyName: string;
  industry: string;
  companySize: string;
  location: string;
  revenueEstimate: string;
  website: string;
}

const emptyForm = (): AccountFormState => ({
  companyName: '', industry: 'Technology', companySize: '10-50',
  location: '', revenueEstimate: '', website: '',
});

function accountToForm(a: Account): AccountFormState {
  return {
    companyName: a.companyName,
    industry: a.industry || 'Technology',
    companySize: a.companySize || '10-50',
    location: a.location || '',
    revenueEstimate: a.revenueEstimate ? String(a.revenueEstimate) : '',
    website: a.website || '',
  };
}

export default function AccountsPage() {
  const { accounts, leads, deals, loading } = useCRMData();
  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('all');
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [form, setForm] = useState<AccountFormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const openCreate = () => {
    setEditingAccount(null);
    setForm(emptyForm());
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (a: Account, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingAccount(a);
    setForm(accountToForm(a));
    setFormError('');
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.companyName.trim()) { setFormError('Company name is required'); return; }
    setSaving(true); setFormError('');
    try {
      const payload = {
        companyName: form.companyName.trim(),
        industry: form.industry,
        companySize: form.companySize,
        location: form.location.trim(),
        revenueEstimate: form.revenueEstimate ? parseFloat(form.revenueEstimate) : 0,
        website: form.website.trim(),
      };
      if (editingAccount) {
        await accountService.update(editingAccount.id, payload);
      } else {
        await accountService.create(payload);
      }
      setShowModal(false);
    } catch (e: any) {
      setFormError(e.message || 'Failed to save account');
    } finally { setSaving(false); }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Delete this account? Linked leads will not be deleted.')) return;
    await accountService.delete(id);
    if (selectedAccount?.id === id) setSelectedAccount(null);
  };

  const uniqueIndustries = Array.from(new Set(accounts.map(a => a.industry).filter(Boolean)));

  const filteredAccounts = accounts.filter(a => {
    const s = search.toLowerCase();
    const matchSearch = !s || a.companyName?.toLowerCase().includes(s) || a.industry?.toLowerCase().includes(s) || a.location?.toLowerCase().includes(s);
    const matchIndustry = industryFilter === 'all' || a.industry === industryFilter;
    return matchSearch && matchIndustry;
  });

  const getAccountLeads = (id: string) => leads.filter(l => l.accountId === id);
  const getAccountDeals = (id: string) => deals.filter(d => d.accountId === id);
  const getAccountPipeline = (id: string) => getAccountDeals(id).reduce((s, d) => s + d.value, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap gap-3 justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold uppercase tracking-tighter">Accounts</h1>
          <p className="text-[10px] opacity-40 font-mono uppercase mt-0.5">{accounts.length} companies in CRM</p>
        </div>
        <button onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-[#141414] text-white text-[10px] font-bold uppercase hover:bg-[#141414]/80 transition-all">
          <Plus size={12} /> Add Account
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative">
          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-40" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search accounts..."
            className="border border-[#141414]/20 pl-8 pr-4 py-2 text-[10px] font-bold uppercase focus:outline-none focus:border-[#141414] w-52" />
        </div>
        <select value={industryFilter} onChange={e => setIndustryFilter(e.target.value)}
          className="border border-[#141414]/20 text-[10px] font-bold uppercase px-3 py-2 bg-white focus:outline-none">
          <option value="all">All Industries</option>
          {uniqueIndustries.map(i => <option key={i} value={i}>{i}</option>)}
        </select>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredAccounts.length === 0 ? (
          <div className="col-span-3 py-20 text-center border-2 border-dashed border-[#141414]/10">
            <Building2 size={32} className="mx-auto mb-3 opacity-20" />
            <p className="text-[10px] font-bold uppercase opacity-40">
              {search ? 'No accounts match your search' : 'No accounts yet — click Add Account'}
            </p>
          </div>
        ) : filteredAccounts.map(account => {
          const accountLeads = getAccountLeads(account.id);
          const pipeline = getAccountPipeline(account.id);

          return (
            <div key={account.id}
              onClick={() => setSelectedAccount(account)}
              className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-5 cursor-pointer hover:shadow-[6px_6px_0px_0px_rgba(20,20,20,1)] hover:translate-x-[-2px] hover:translate-y-[-2px] transition-all group">
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 bg-[#141414] text-white flex items-center justify-center font-bold text-sm shrink-0">
                    {account.companyName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold uppercase">{account.companyName}</h3>
                    <p className="text-[9px] opacity-50 font-mono">{account.industry}</p>
                  </div>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={e => openEdit(account, e)}
                    className="p-1.5 hover:bg-zinc-100 rounded"><Edit2 size={12} /></button>
                  <button onClick={e => handleDelete(account.id, e)}
                    className="p-1.5 hover:bg-rose-100 text-rose-500 rounded"><Trash2 size={12} /></button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div>
                  <div className="text-[9px] opacity-40 uppercase font-bold mb-0.5">Leads</div>
                  <div className="text-lg font-bold font-mono flex items-center gap-1">
                    <Users size={12} className="opacity-40" />
                    {accountLeads.length}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] opacity-40 uppercase font-bold mb-0.5">Pipeline</div>
                  <div className="text-lg font-bold font-mono">
                    ${pipeline > 0 ? (pipeline / 1000).toFixed(0) + 'k' : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] opacity-40 uppercase font-bold mb-0.5">Size</div>
                  <div className="text-xs font-mono">{account.companySize || '—'}</div>
                </div>
                <div>
                  <div className="text-[9px] opacity-40 uppercase font-bold mb-0.5">Revenue</div>
                  <div className="text-xs font-mono">
                    {account.revenueEstimate > 0 ? '$' + (account.revenueEstimate / 1000000).toFixed(1) + 'M' : '—'}
                  </div>
                </div>
              </div>

              {account.location && (
                <div className="mt-3 pt-3 border-t border-[#141414]/10 flex items-center gap-1 text-[9px] opacity-40">
                  <MapPin size={10} />{account.location}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Account detail drawer */}
      <AnimatePresence>
        {selectedAccount && (
          <AccountDetail
            account={selectedAccount}
            leads={getAccountLeads(selectedAccount.id)}
            deals={getAccountDeals(selectedAccount.id)}
            onClose={() => setSelectedAccount(null)}
            onEdit={e => openEdit(selectedAccount, e)}
            onDelete={e => handleDelete(selectedAccount.id, e)}
          />
        )}
      </AnimatePresence>

      {/* Create/Edit modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setShowModal(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-white border border-[#141414] shadow-[8px_8px_0px_0px_rgba(20,20,20,1)]"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-4 border-b border-[#141414] bg-[#f9f9f9] flex justify-between items-center">
                <h3 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                  <Building2 size={14} /> {editingAccount ? 'Edit Account' : 'Add Account'}
                </h3>
                <button onClick={() => setShowModal(false)} className="p-1 hover:bg-rose-100 text-rose-500 rounded"><X size={16} /></button>
              </div>
              <div className="p-6 space-y-4">
                {formError && (
                  <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2">{formError}</div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Company Name *</label>
                    <input value={form.companyName} onChange={e => setForm(f => ({ ...f, companyName: e.target.value }))}
                      placeholder="Acme Corp"
                      className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono focus:outline-none focus:border-[#141414]" />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Industry</label>
                    <select value={form.industry} onChange={e => setForm(f => ({ ...f, industry: e.target.value }))}
                      className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white focus:outline-none">
                      {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Company Size</label>
                    <select value={form.companySize} onChange={e => setForm(f => ({ ...f, companySize: e.target.value }))}
                      className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono bg-white focus:outline-none">
                      {SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Location</label>
                    <input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                      placeholder="San Francisco, CA"
                      className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono focus:outline-none focus:border-[#141414]" />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Revenue Estimate ($)</label>
                    <input type="number" value={form.revenueEstimate} onChange={e => setForm(f => ({ ...f, revenueEstimate: e.target.value }))}
                      placeholder="5000000"
                      className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono focus:outline-none focus:border-[#141414]" />
                  </div>
                  <div className="col-span-2">
                    <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Website</label>
                    <input value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))}
                      placeholder="https://acmecorp.com"
                      className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono focus:outline-none focus:border-[#141414]" />
                  </div>
                </div>
                <div className="flex gap-3 pt-2">
                  <button onClick={() => setShowModal(false)}
                    className="flex-1 py-2 border border-[#141414]/20 text-xs font-bold uppercase hover:bg-zinc-50">Cancel</button>
                  <button onClick={handleSave} disabled={saving}
                    className="flex-1 py-2 bg-[#141414] text-white text-xs font-bold uppercase hover:bg-[#141414]/80 disabled:opacity-40 flex items-center justify-center gap-2">
                    {saving
                      ? <><div className="w-3 h-3 border border-white/40 border-t-white rounded-full animate-spin" />Saving...</>
                      : <><Save size={12} />{editingAccount ? 'Update' : 'Create'}</>}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Account Detail slide-out ──────────────────────────────────────────────────

interface AccountDetailProps {
  account: Account;
  leads: Lead[];
  deals: Deal[];
  onClose: () => void;
  onEdit: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
}

const STAGE_BADGE: Record<string, string> = {
  'New Lead': 'bg-zinc-100 text-zinc-600',
  'Qualified': 'bg-blue-100 text-blue-700',
  'Demo Scheduled': 'bg-purple-100 text-purple-700',
  'Proposal Sent': 'bg-amber-100 text-amber-700',
  'Negotiation': 'bg-orange-100 text-orange-700',
  'Closed Won': 'bg-emerald-100 text-emerald-700',
  'Closed Lost': 'bg-rose-100 text-rose-700',
};

function AccountDetail({ account, leads, deals, onClose, onEdit, onDelete }: AccountDetailProps) {
  const pipeline = deals.reduce((s, d) => s + d.value, 0);
  const won = deals.filter(d => d.stage === 'Closed Won').reduce((s, d) => s + d.value, 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={onClose}>
      <motion.div
        initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        className="w-full max-w-lg bg-white h-full overflow-y-auto shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-[#141414]/10 bg-[#f9f9f9] sticky top-0 z-10">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-[#141414] text-white flex items-center justify-center font-bold text-lg">
                {account.companyName.charAt(0)}
              </div>
              <div>
                <h2 className="text-lg font-bold uppercase tracking-tight">{account.companyName}</h2>
                <p className="text-[10px] opacity-50 font-mono">{account.industry} · {account.companySize}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={onEdit} className="p-1.5 hover:bg-zinc-100 rounded"><Edit2 size={14} /></button>
              <button onClick={onDelete} className="p-1.5 hover:bg-rose-100 text-rose-500 rounded"><Trash2 size={14} /></button>
              <button onClick={onClose} className="p-1.5 hover:bg-rose-100 text-rose-500 rounded"><X size={16} /></button>
            </div>
          </div>

          {/* Quick stats */}
          <div className="grid grid-cols-3 gap-3 mt-4">
            {[
              { label: 'Leads', value: leads.length },
              { label: 'Pipeline', value: `$${(pipeline / 1000).toFixed(0)}k` },
              { label: 'Won', value: `$${(won / 1000).toFixed(0)}k` },
            ].map((s, i) => (
              <div key={i} className="text-center py-2 border border-[#141414]/10 bg-white">
                <div className="text-xl font-bold font-mono">{s.value}</div>
                <div className="text-[9px] uppercase font-bold opacity-40 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Account info */}
          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: <MapPin size={12} />, label: 'Location', value: account.location || '—' },
              { icon: <DollarSign size={12} />, label: 'Revenue Est.', value: account.revenueEstimate > 0 ? '$' + (account.revenueEstimate / 1000000).toFixed(1) + 'M' : '—' },
              { icon: <Users size={12} />, label: 'Company Size', value: account.companySize || '—' },
              { icon: <Globe size={12} />, label: 'Website', value: account.website
                ? <a href={account.website} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline truncate block">{account.website}</a>
                : '—' },
            ].map((f, i) => (
              <div key={i}>
                <label className="text-[9px] font-bold uppercase opacity-40 flex items-center gap-1 mb-1">{f.icon}{f.label}</label>
                <div className="text-xs font-mono">{f.value}</div>
              </div>
            ))}
          </div>

          {/* Leads */}
          <div>
            <h4 className="text-[9px] font-bold uppercase opacity-40 mb-3 flex items-center gap-1">
              <Users size={10} /> {leads.length} Linked Leads
            </h4>
            {leads.length === 0 ? (
              <p className="text-[10px] opacity-30 italic">No leads linked to this account</p>
            ) : (
              <div className="space-y-2">
                {leads.map(l => (
                  <div key={l.id} className="flex items-center gap-3 p-3 border border-[#141414]/10 bg-[#f9f9f9]">
                    <div className="w-7 h-7 bg-zinc-200 flex items-center justify-center text-[10px] font-bold shrink-0">
                      {l.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold uppercase truncate">{l.name}</div>
                      <div className="text-[9px] opacity-50">{l.title}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={cn("text-xs font-bold font-mono",
                        l.leadScore >= 80 ? "text-emerald-600" : l.leadScore >= 50 ? "text-blue-600" : "text-zinc-400")}>
                        {l.leadScore}
                      </div>
                      <div className="text-[8px] opacity-40">{l.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Deals */}
          <div>
            <h4 className="text-[9px] font-bold uppercase opacity-40 mb-3 flex items-center gap-1">
              <TrendingUp size={10} /> {deals.length} Deals
            </h4>
            {deals.length === 0 ? (
              <p className="text-[10px] opacity-30 italic">No deals linked to this account</p>
            ) : (
              <div className="space-y-2">
                {deals.map(d => (
                  <div key={d.id} className="flex items-center gap-3 p-3 border border-[#141414]/10 bg-[#f9f9f9]">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold uppercase truncate">{d.title || 'Deal'}</div>
                      <div className="text-[9px] font-mono opacity-50">Close: {d.closeDate || '—'}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold font-mono">${d.value.toLocaleString()}</div>
                      <span className={cn("text-[8px] font-bold px-1.5 py-0.5 rounded", STAGE_BADGE[d.stage] || 'bg-zinc-100 text-zinc-600')}>
                        {d.stage}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
