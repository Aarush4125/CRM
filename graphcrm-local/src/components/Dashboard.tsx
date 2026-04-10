import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useCRMData } from '../hooks/useCRMData';
import { leadService, dealService, seedData, aiService } from '../services/api';
import { getGraphInsights } from '../services/gemini';
import {
  Users, Building2, TrendingUp, Search, RefreshCw, ChevronRight,
  BrainCircuit, Target, Kanban, Zap, Clock, Share2, Plus, Trash2,
  CheckSquare, Square, Tag, Mail, Sparkles, X, ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import PipelineBoard from './pipeline/PipelineBoard';
import ActivityTimeline from './timeline/ActivityTimeline';
import AutomationManager from './automation/AutomationManager';
import EmailQueuePanel from './email/EmailQueuePanel';
import LeadDetail from './leads/LeadDetail';
import AddLeadModal from './leads/AddLeadModal';
import ScoreExplainer from './intelligence/ScoreExplainer';
import { Lead } from '../types/crmTypes';

const getScoreColor = (s: number) => s > 80 ? 'text-emerald-600' : s > 50 ? 'text-blue-600' : 'text-zinc-400';
const getStatusBadge = (s: string) => ({
  qualified: 'bg-emerald-100 text-emerald-700',
  new: 'bg-blue-100 text-blue-700',
  contacted: 'bg-purple-100 text-purple-700',
  nurture: 'bg-amber-100 text-amber-700',
  lost: 'bg-rose-100 text-rose-700',
}[s] || 'bg-zinc-100 text-zinc-600');

const ALL_STATUSES = ['new', 'contacted', 'qualified', 'nurture', 'lost'];

export default function Dashboard() {
  const navigate = useNavigate();
  const { leads, accounts, activities, deals, tasks, rules, loading, refresh } = useCRMData();

  const [insights, setInsights] = useState<any>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [activeTab, setActiveTab] = useState<'leads' | 'pipeline' | 'activities' | 'automation' | 'email' | 'intelligence'>('leads');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showAddLead, setShowAddLead] = useState(false);

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Score explainer
  const [explainerLead, setExplainerLead] = useState<Lead | null>(null);
  const [scoreExplanation, setScoreExplanation] = useState<any>(null);
  const [loadingExplain, setLoadingExplain] = useState(false);

  const handleSeedData = async () => {
    setSeeding(true);
    try { await seedData(); } catch (e) { console.error(e); } finally { setSeeding(false); }
  };

  const handleGetInsights = async () => {
    setLoadingInsights(true);
    try { setInsights(await getGraphInsights(leads, accounts, activities)); }
    catch (e) { console.error(e); } finally { setLoadingInsights(false); }
  };

  const handleDeleteLead = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (window.confirm('Delete this lead?')) await leadService.delete(id);
  };

  const handleBulkDelete = async () => {
    if (!window.confirm(`Delete ${selectedIds.size} leads? This cannot be undone.`)) return;
    setBulkDeleting(true);
    try {
      await Promise.all([...selectedIds].map(id => leadService.delete(id)));
      setSelectedIds(new Set());
    } catch (e) { console.error(e); }
    finally { setBulkDeleting(false); }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredLeads.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredLeads.map(l => l.id)));
    }
  };

  const handleExplainScore = async (lead: Lead, e: React.MouseEvent) => {
    e.stopPropagation();
    setExplainerLead(lead);
    setScoreExplanation(null);
    setLoadingExplain(true);
    try {
      const result = await aiService.explainScore(lead.id);
      setScoreExplanation(result);
    } catch {
      // Fallback to local explanation
      const activityCount = activities.filter(a => a.leadId === lead.id).length;
      setScoreExplanation({
        score: lead.leadScore,
        factors: [
          { label: 'Activity engagement', points: Math.min(activityCount * 5, 40), note: `${activityCount} logged activities` },
          { label: 'Lead status', points: lead.status === 'qualified' ? 20 : lead.status === 'contacted' ? 10 : 5, note: lead.status },
          { label: 'Source quality', points: lead.leadSource === 'Referral' ? 15 : lead.leadSource === 'LinkedIn' ? 12 : 8, note: lead.leadSource },
        ],
        recommendation: lead.leadScore >= 80
          ? 'Hot lead — prioritize with a call or demo this week.'
          : lead.leadScore >= 50
          ? 'Warm lead — schedule a follow-up and log more touchpoints.'
          : 'Cold lead — add to nurture sequence or reassign.',
      });
    } finally { setLoadingExplain(false); }
  };

  // Collect all unique tags from leads
  const allTags = Array.from(new Set(leads.flatMap(l => l.tags || [])));

  const filteredLeads = leads.filter(l => {
    const s = searchTerm.toLowerCase();
    const matchesSearch = !s || l.name?.toLowerCase().includes(s) || l.email?.toLowerCase().includes(s) || l.company?.toLowerCase().includes(s);
    const matchesStatus = statusFilter === 'all' || l.status === statusFilter;
    const matchesTag = !tagFilter || (l.tags || []).includes(tagFilter);
    return matchesSearch && matchesStatus && matchesTag;
  });

  const pendingTasks = tasks.filter(t => t.status === 'pending');
  const pipelineValue = deals.reduce((a, d) => a + d.value, 0);

  const tabs = [
    { id: 'leads', label: 'Leads', icon: <Users size={14} /> },
    { id: 'pipeline', label: 'Pipeline', icon: <Kanban size={14} /> },
    { id: 'activities', label: 'Activities', icon: <Clock size={14} /> },
    { id: 'automation', label: 'Automation', icon: <Zap size={14} />, badge: rules.filter(r => r.isActive).length },
    { id: 'email', label: 'Email Queue', icon: <Mail size={14} /> },
    { id: 'intelligence', label: 'Intelligence', icon: <BrainCircuit size={14} /> },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">Loading CRM data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Leads', value: leads.length, sub: `${leads.filter(l => l.leadScore >= 70).length} hot`, icon: <Users size={16} /> },
          { label: 'Pipeline Value', value: `$${(pipelineValue / 1000).toFixed(0)}k`, sub: `${deals.length} deals`, icon: <TrendingUp size={16} /> },
          { label: 'Pending Tasks', value: pendingTasks.length, sub: 'needs attention', icon: <Clock size={16} /> },
          { label: 'Active Rules', value: rules.filter(r => r.isActive).length, sub: `${rules.length} total`, icon: <Zap size={16} /> },
        ].map((s, i) => (
          <div key={i} className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-4">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[9px] font-bold uppercase tracking-widest opacity-50">{s.label}</span>
              <span className="opacity-20">{s.icon}</span>
            </div>
            <div className="text-2xl font-bold font-mono">{s.value}</div>
            <div className="text-[9px] opacity-40 mt-1">{s.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Sidebar */}
        <div className="col-span-12 lg:col-span-3 space-y-4">
          <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-4">
            <h3 className="text-[9px] font-bold uppercase tracking-widest opacity-50 mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <button onClick={() => setShowAddLead(true)}
                className="w-full flex items-center gap-2 px-3 py-2 border border-[#141414] text-[10px] font-bold uppercase hover:bg-[#141414] hover:text-white transition-all">
                <Plus size={12} /> Add Lead
              </button>
              <button onClick={handleSeedData} disabled={seeding}
                className="w-full flex items-center gap-2 px-3 py-2 border border-[#141414]/20 text-[10px] font-bold uppercase hover:border-[#141414] transition-all disabled:opacity-40">
                <RefreshCw size={12} className={seeding ? 'animate-spin' : ''} /> {seeding ? 'Generating...' : 'Generate Test Data'}
              </button>
              <button onClick={() => navigate('/network')}
                className="w-full flex items-center gap-2 px-3 py-2 border border-[#141414]/20 text-[10px] font-bold uppercase hover:border-[#141414] transition-all">
                <Share2 size={12} /> View Network
              </button>
              <button onClick={() => setActiveTab('email')}
                className="w-full flex items-center gap-2 px-3 py-2 border border-[#141414]/20 text-[10px] font-bold uppercase hover:border-[#141414] transition-all">
                <Mail size={12} /> Email Queue
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-4 space-y-3">
            <h3 className="text-[9px] font-bold uppercase tracking-widest opacity-50">Metrics</h3>
            {[
              { label: 'Active Leads', value: leads.length },
              { label: 'Accounts', value: accounts.length },
              { label: 'Open Deals', value: deals.length },
              { label: 'Pipeline Value', value: `$${pipelineValue.toLocaleString()}` },
            ].map((m, i) => (
              <div key={i} className="flex justify-between items-end">
                <span className="text-sm font-medium">{m.label}</span>
                <span className="text-xl font-bold font-mono">{m.value}</span>
              </div>
            ))}
          </div>

          {/* AI Engine */}
          <div className="bg-[#141414] text-white p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[9px] font-bold uppercase tracking-widest opacity-60 font-mono italic">AI Engine</h2>
              <BrainCircuit size={14} className="text-emerald-400" />
            </div>
            <button onClick={handleGetInsights} disabled={loadingInsights}
              className="w-full py-2.5 border border-white/20 text-[10px] font-bold uppercase tracking-widest hover:bg-white hover:text-[#141414] transition-all flex items-center justify-center gap-2">
              {loadingInsights
                ? <><div className="w-3 h-3 border border-white/40 border-t-white rounded-full animate-spin" />Analyzing...</>
                : <><Sparkles size={11} />Run Graph Analysis</>}
            </button>
            <button onClick={() => setActiveTab('intelligence')} className="w-full mt-2 py-2 text-[9px] font-bold uppercase tracking-widest opacity-40 hover:opacity-80 transition-opacity">
              View Intelligence →
            </button>
          </div>

          {/* Tags filter */}
          {allTags.length > 0 && (
            <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-4">
              <h3 className="text-[9px] font-bold uppercase tracking-widest opacity-50 mb-3 flex items-center gap-1">
                <Tag size={11} /> Filter by Tag
              </h3>
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => setTagFilter('')}
                  className={cn("px-2 py-0.5 text-[9px] font-bold uppercase border transition-all",
                    !tagFilter ? "bg-[#141414] text-white border-[#141414]" : "border-[#141414]/20 hover:border-[#141414]")}>
                  All
                </button>
                {allTags.map(tag => (
                  <button key={tag} onClick={() => setTagFilter(tag === tagFilter ? '' : tag)}
                    className={cn("px-2 py-0.5 text-[9px] font-bold uppercase border transition-all",
                      tagFilter === tag ? "bg-[#141414] text-white border-[#141414]" : "border-[#141414]/20 hover:border-[#141414]")}>
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Pending tasks */}
          {pendingTasks.length > 0 && (
            <div className="bg-white border border-amber-300 shadow-[4px_4px_0px_0px_rgba(251,191,36,0.5)] p-4">
              <h3 className="text-[9px] font-bold uppercase tracking-widest text-amber-600 mb-3 flex items-center gap-1">
                <Clock size={11} /> {pendingTasks.length} Pending Tasks
              </h3>
              <div className="space-y-2">
                {pendingTasks.slice(0, 3).map(t => {
                  const lead = leads.find(l => l.id === t.leadId);
                  return (
                    <div key={t.id} className="text-[10px] border-b border-amber-100 pb-2 last:border-0 last:pb-0">
                      <div className="font-bold uppercase">{t.taskType}</div>
                      <div className="opacity-50 truncate">{lead?.name || 'Lead'}</div>
                      {t.createdBy === 'automation' && (
                        <span className="text-[8px] bg-amber-100 text-amber-600 px-1 rounded font-bold">AUTO</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Main content */}
        <div className="col-span-12 lg:col-span-9 space-y-6">
          {/* Tabs */}
          <div className="flex gap-1 border-b border-[#141414]/10 overflow-x-auto">
            {tabs.map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                  activeTab === tab.id ? "border-b-2 border-[#141414] text-[#141414]" : "text-zinc-400 hover:text-zinc-700"
                )}>
                {tab.icon}{tab.label}
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="bg-emerald-500 text-white text-[8px] px-1.5 py-0.5 rounded-full font-bold">{tab.badge}</span>
                )}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'leads' && (
              <motion.div key="leads" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                className="bg-white border border-[#141414] shadow-[8px_8px_0px_0px_rgba(20,20,20,1)] overflow-hidden">

                {/* Toolbar */}
                <div className="p-4 border-b border-[#141414] flex flex-wrap gap-2 justify-between items-center bg-[#f9f9f9]">
                  <h3 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                    <Users size={14} /> Lead Management
                    <span className="text-zinc-400 font-mono">({filteredLeads.length})</span>
                  </h3>
                  <div className="flex gap-2 flex-wrap items-center">
                    {/* Bulk actions */}
                    {selectedIds.size > 0 && (
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-rose-50 border border-rose-200">
                        <span className="text-[10px] font-bold text-rose-600">{selectedIds.size} selected</span>
                        <button onClick={handleBulkDelete} disabled={bulkDeleting}
                          className="flex items-center gap-1 px-2 py-0.5 bg-rose-500 text-white text-[9px] font-bold uppercase hover:bg-rose-600 disabled:opacity-40">
                          <Trash2 size={10} /> {bulkDeleting ? 'Deleting...' : 'Delete All'}
                        </button>
                        <button onClick={() => setSelectedIds(new Set())} className="text-rose-400 hover:text-rose-600">
                          <X size={12} />
                        </button>
                      </div>
                    )}

                    {/* Status filter */}
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
                      className="border border-[#141414]/20 text-[10px] font-bold uppercase px-2 py-1.5 bg-white focus:outline-none">
                      <option value="all">All Status</option>
                      {ALL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>

                    {/* Search */}
                    <div className="relative">
                      <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-40" />
                      <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                        placeholder="Search leads..."
                        className="bg-transparent border border-[#141414]/20 pl-8 pr-4 py-1.5 text-[10px] font-bold uppercase focus:outline-none focus:border-[#141414] w-44" />
                    </div>

                    <button onClick={() => setShowAddLead(true)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-[#141414] text-white text-[10px] font-bold uppercase hover:bg-[#141414]/80 transition-all">
                      <Plus size={11} /> Add Lead
                    </button>
                  </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#141414] text-white text-[10px] font-bold uppercase tracking-widest">
                        <th className="p-4 w-10">
                          <button onClick={toggleSelectAll} className="text-white/60 hover:text-white transition-colors">
                            {selectedIds.size === filteredLeads.length && filteredLeads.length > 0
                              ? <CheckSquare size={14} />
                              : <Square size={14} />}
                          </button>
                        </th>
                        <th className="p-4 border-r border-white/10">Lead</th>
                        <th className="p-4 border-r border-white/10">Company</th>
                        <th className="p-4 border-r border-white/10">Status</th>
                        <th className="p-4 border-r border-white/10">Source</th>
                        <th className="p-4 border-r border-white/10">Score</th>
                        <th className="p-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs">
                      {filteredLeads.length === 0 ? (
                        <tr><td colSpan={7} className="p-8 text-center text-[10px] opacity-40 italic">
                          {searchTerm ? 'No leads match your search' : 'No leads yet — click Add Lead or Generate Test Data'}
                        </td></tr>
                      ) : filteredLeads.map(lead => (
                        <tr key={lead.id}
                          onClick={() => setSelectedLead(lead)}
                          className={cn(
                            "border-b border-[#141414]/10 hover:bg-[#141414]/5 transition-colors group cursor-pointer",
                            selectedIds.has(lead.id) && "bg-blue-50"
                          )}>
                          {/* Checkbox */}
                          <td className="p-4 w-10" onClick={e => { e.stopPropagation(); toggleSelect(lead.id); }}>
                            <span className="text-zinc-400 hover:text-zinc-700">
                              {selectedIds.has(lead.id) ? <CheckSquare size={14} className="text-blue-600" /> : <Square size={14} />}
                            </span>
                          </td>
                          <td className="p-4 border-r border-[#141414]/10">
                            <div className="font-bold uppercase">{lead.name}</div>
                            <div className="text-[10px] opacity-50 font-mono">{lead.email}</div>
                            {(lead.tags || []).length > 0 && (
                              <div className="flex gap-1 mt-1 flex-wrap">
                                {(lead.tags || []).map(tag => (
                                  <span key={tag} className="px-1.5 py-0.5 bg-zinc-100 text-zinc-600 text-[8px] font-bold uppercase rounded">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="p-4 border-r border-[#141414]/10">
                            <div className="flex items-center gap-1.5">
                              <Building2 size={11} className="opacity-40" />
                              <span>{accounts.find(a => a.id === lead.accountId)?.companyName || lead.company}</span>
                            </div>
                            <div className="text-[9px] opacity-40 mt-0.5">{lead.industry}</div>
                          </td>
                          <td className="p-4 border-r border-[#141414]/10">
                            <span className={cn("px-2 py-0.5 text-[9px] font-bold uppercase rounded", getStatusBadge(lead.status))}>
                              {lead.status}
                            </span>
                          </td>
                          <td className="p-4 border-r border-[#141414]/10">
                            <span className="uppercase font-bold text-[10px] opacity-60">{lead.leadSource}</span>
                          </td>
                          <td className="p-4 border-r border-[#141414]/10">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-1.5 bg-[#141414]/10 rounded-full overflow-hidden w-16">
                                <motion.div initial={{ width: 0 }} animate={{ width: `${lead.leadScore}%` }}
                                  className={cn("h-full", lead.leadScore > 80 ? "bg-emerald-500" : lead.leadScore > 50 ? "bg-blue-500" : "bg-zinc-300")} />
                              </div>
                              <span className={cn("font-mono font-bold text-sm", getScoreColor(lead.leadScore))}>{lead.leadScore}</span>
                              {/* Score explain button */}
                              <button
                                onClick={e => handleExplainScore(lead, e)}
                                title="Explain score"
                                className="p-1 hover:bg-amber-100 text-amber-500 opacity-0 group-hover:opacity-100 transition-all rounded"
                              >
                                <Sparkles size={11} />
                              </button>
                            </div>
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-1">
                              <button onClick={() => setSelectedLead(lead)}
                                className="p-1.5 hover:bg-[#141414] hover:text-white transition-all">
                                <ChevronRight size={13} />
                              </button>
                              <button onClick={e => handleDeleteLead(e, lead.id)}
                                className="p-1.5 hover:bg-rose-500 hover:text-white transition-all opacity-0 group-hover:opacity-100">
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {activeTab === 'pipeline' && <PipelineBoard deals={deals} accounts={accounts} />}
            {activeTab === 'activities' && <ActivityTimeline activities={activities} leads={leads} />}
            {activeTab === 'automation' && <AutomationManager rules={rules} />}
            {activeTab === 'email' && <EmailQueuePanel leads={leads} />}

            {activeTab === 'intelligence' && (
              <motion.div key="intelligence" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#141414] p-6 shadow-[8px_8px_0px_0px_rgba(20,20,20,1)]">
                  <h3 className="text-xs font-bold uppercase tracking-widest mb-6 flex items-center gap-2">
                    <Target size={14} /> Strategic Recommendations
                  </h3>
                  <div className="space-y-4">
                    {insights?.recommendations ? insights.recommendations.map((rec: string, i: number) => (
                      <div key={i} className="p-4 border border-[#141414]/10 bg-[#f9f9f9] flex gap-4">
                        <div className="h-6 w-6 bg-[#141414] text-white flex items-center justify-center text-[10px] font-bold shrink-0">0{i + 1}</div>
                        <p className="text-xs leading-relaxed italic font-serif">{rec}</p>
                      </div>
                    )) : (
                      <div className="py-12 text-center opacity-40 italic text-sm">
                        <Sparkles size={24} className="mx-auto mb-3 opacity-30" />
                        Run analysis to generate strategic insights.
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-[#141414] p-6 shadow-[8px_8px_0px_0px_rgba(20,20,20,1)]">
                  <h3 className="text-xs font-bold uppercase tracking-widest mb-6 flex items-center gap-2">
                    <TrendingUp size={14} /> Lead Score Distribution
                  </h3>
                  <div style={{ width: '100%', height: 300, minWidth: 0 }}>
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={leads.slice(0, 15)}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#14141410" />
                        <XAxis dataKey="name" hide />
                        <YAxis stroke="#14141440" fontSize={10} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#141414', border: 'none', color: '#fff', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }}
                          formatter={(val, _, props) => [val, props.payload.name]}
                        />
                        <Bar dataKey="leadScore" fill="#141414">
                          {leads.map((e, i) => <Cell key={i} fill={e.leadScore > 80 ? '#10b981' : e.leadScore > 50 ? '#3b82f6' : '#d1d5db'} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {insights?.clusters && (
                  <div className="md:col-span-2 bg-white border border-[#141414] p-6 shadow-[8px_8px_0px_0px_rgba(20,20,20,1)]">
                    <h3 className="text-xs font-bold uppercase tracking-widest mb-4">High-Value Clusters</h3>
                    <div className="flex flex-wrap gap-2">
                      {insights.clusters.map((c: string, i: number) => (
                        <span key={i} className="px-3 py-1 border border-[#141414]/20 text-[10px] font-mono bg-[#f9f9f9]">{c}</span>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Lead detail drawer */}
      {selectedLead && (
        <LeadDetail
          lead={selectedLead}
          onClose={() => setSelectedLead(null)}
          onUpdate={(updated) => setSelectedLead(updated)}
        />
      )}

      {/* Add lead modal */}
      {showAddLead && <AddLeadModal onClose={() => setShowAddLead(false)} />}

      {/* Score explainer panel */}
      {explainerLead && (
        <ScoreExplainer
          lead={explainerLead}
          explanation={scoreExplanation}
          loading={loadingExplain}
          onClose={() => { setExplainerLead(null); setScoreExplanation(null); }}
        />
      )}
    </div>
  );
}
