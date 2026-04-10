import { useMemo } from 'react';
import { cn } from '../../lib/utils';
import { useCRMData } from '../../hooks/useCRMData';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend, FunnelChart, Funnel, LabelList
} from 'recharts';
import {
  TrendingUp, TrendingDown, Users, DollarSign, Activity,
  Target, Award, Zap, ArrowRight
} from 'lucide-react';

const DEAL_STAGES = ['New Lead', 'Qualified', 'Demo Scheduled', 'Proposal Sent', 'Negotiation', 'Closed Won'];
const STAGE_COLORS = ['#d1d5db', '#93c5fd', '#c4b5fd', '#fcd34d', '#fb923c', '#34d399'];

const ACTIVITY_COLORS: Record<string, string> = {
  email: '#3b82f6', call: '#10b981', meeting: '#8b5cf6',
  webinar: '#f59e0b', demo: '#ef4444', download: '#6366f1',
};

const SOURCE_COLORS = ['#141414', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

// Build last-N-days labels
function lastNDays(n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  });
}

function parseDate(ts: any): Date {
  if (!ts) return new Date(0);
  if (typeof ts === 'string') return new Date(ts);
  if (ts?.toDate) return ts.toDate();
  return new Date(ts);
}

interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  trend?: number; // percentage change
  icon: React.ReactNode;
  accent?: string;
}

function StatCard({ label, value, sub, trend, icon, accent = 'bg-[#141414]' }: StatCardProps) {
  return (
    <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-5">
      <div className="flex justify-between items-start mb-3">
        <span className="text-[9px] font-bold uppercase tracking-widest opacity-50">{label}</span>
        <div className={cn("p-1.5 text-white rounded", accent)}>{icon}</div>
      </div>
      <div className="text-3xl font-bold font-mono mb-1">{value}</div>
      <div className="flex items-center gap-2">
        {trend !== undefined && (
          <span className={cn("flex items-center gap-0.5 text-[10px] font-bold",
            trend >= 0 ? "text-emerald-600" : "text-rose-500")}>
            {trend >= 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
            {Math.abs(trend).toFixed(1)}%
          </span>
        )}
        {sub && <span className="text-[9px] opacity-40">{sub}</span>}
      </div>
    </div>
  );
}

export default function AnalyticsDashboard() {
  const { leads, accounts, activities, deals, tasks } = useCRMData();

  // ── KPI calculations ──────────────────────────────────────────────────────

  const totalPipeline = deals.reduce((s, d) => s + d.value, 0);
  const closedWon = deals.filter(d => d.stage === 'Closed Won');
  const closedRevenue = closedWon.reduce((s, d) => s + d.value, 0);
  const conversionRate = leads.length > 0
    ? (leads.filter(l => l.status === 'qualified').length / leads.length) * 100 : 0;
  const avgDealSize = closedWon.length > 0 ? closedRevenue / closedWon.length : 0;
  const hotLeads = leads.filter(l => l.leadScore >= 80).length;

  // ── Revenue trend (last 14 days from deals created_at) ───────────────────
  const days14 = lastNDays(14);
  const revenueTrend = useMemo(() => {
    return days14.map(day => {
      const dayDeals = deals.filter(d => {
        const created = parseDate(d.createdAt);
        return created.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) === day;
      });
      const value = dayDeals.reduce((s, d) => s + d.value, 0);
      return { day, value, deals: dayDeals.length };
    });
  }, [deals, days14]);

  // ── Activity trend (last 14 days) ─────────────────────────────────────────
  const activityTrend = useMemo(() => {
    return days14.map(day => {
      const dayActs = activities.filter(a => {
        const ts = parseDate(a.timestamp);
        return ts.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) === day;
      });
      const byType: Record<string, number> = {};
      for (const a of dayActs) {
        byType[a.type] = (byType[a.type] || 0) + 1;
      }
      return { day, total: dayActs.length, ...byType };
    });
  }, [activities, days14]);

  // ── Conversion funnel ─────────────────────────────────────────────────────
  const funnelData = useMemo(() => {
    const stageCounts = DEAL_STAGES.map((stage, i) => ({
      name: stage,
      value: deals.filter(d => {
        const stageIdx = DEAL_STAGES.indexOf(d.stage);
        return stageIdx >= i;
      }).length,
      fill: STAGE_COLORS[i],
    }));
    return stageCounts;
  }, [deals]);

  // ── Lead source breakdown ─────────────────────────────────────────────────
  const sourceData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const l of leads) {
      const src = l.leadSource || 'Unknown';
      counts[src] = (counts[src] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name, value }));
  }, [leads]);

  // ── Activity mix ──────────────────────────────────────────────────────────
  const activityMix = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of activities) {
      counts[a.type] = (counts[a.type] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [activities]);

  // ── Rep leaderboard ───────────────────────────────────────────────────────
  const repLeaderboard = useMemo(() => {
    const repMap: Record<string, { leads: number; qualified: number; score: number }> = {};
    for (const l of leads) {
      const rep = l.assignedRep || 'Unassigned';
      if (!repMap[rep]) repMap[rep] = { leads: 0, qualified: 0, score: 0 };
      repMap[rep].leads++;
      repMap[rep].score += l.leadScore;
      if (l.status === 'qualified') repMap[rep].qualified++;
    }
    return Object.entries(repMap)
      .map(([name, d]) => ({
        name,
        leads: d.leads,
        qualified: d.qualified,
        avgScore: d.leads > 0 ? Math.round(d.score / d.leads) : 0,
        convRate: d.leads > 0 ? Math.round((d.qualified / d.leads) * 100) : 0,
      }))
      .sort((a, b) => b.qualified - a.qualified)
      .slice(0, 6);
  }, [leads]);

  // ── Industry breakdown ────────────────────────────────────────────────────
  const industryData = useMemo(() => {
    const counts: Record<string, { count: number; avgScore: number; total: number }> = {};
    for (const l of leads) {
      const ind = l.industry || 'Unknown';
      if (!counts[ind]) counts[ind] = { count: 0, avgScore: 0, total: 0 };
      counts[ind].count++;
      counts[ind].total += l.leadScore;
    }
    return Object.entries(counts)
      .map(([name, d]) => ({ name, count: d.count, avgScore: Math.round(d.total / d.count) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [leads]);

  // ── Tooltip styles ────────────────────────────────────────────────────────
  const tooltipStyle = {
    contentStyle: {
      backgroundColor: '#141414', border: 'none', color: '#fff',
      fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' as const,
      borderRadius: '0',
    },
    cursor: { fill: '#14141408' },
  };

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold uppercase tracking-tighter">Analytics</h1>
        <p className="text-[10px] font-mono opacity-40 mt-0.5 uppercase tracking-widest">
          Live data from your SQLite database
        </p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Pipeline Value" value={`$${(totalPipeline / 1000).toFixed(0)}k`}
          sub={`${deals.length} deals`} icon={<DollarSign size={14} />} />
        <StatCard label="Closed Revenue" value={`$${(closedRevenue / 1000).toFixed(0)}k`}
          sub={`${closedWon.length} won`} icon={<TrendingUp size={14} />} accent="bg-emerald-600" />
        <StatCard label="Lead Conversion" value={`${conversionRate.toFixed(1)}%`}
          sub={`${leads.filter(l => l.status === 'qualified').length} qualified`}
          icon={<Target size={14} />} accent="bg-blue-600" />
        <StatCard label="Hot Leads" value={hotLeads}
          sub="score ≥ 80" icon={<Zap size={14} />} accent="bg-amber-500" />
      </div>

      {/* Revenue trend + Activity trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-5">
          <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-50 mb-4">
            Pipeline Created — Last 14 Days
          </h3>
          <div style={{ width: '100%', height: 200, minWidth: 0 }}>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={revenueTrend} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#141414" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#141414" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#14141410" />
                <XAxis dataKey="day" tick={{ fontSize: 9, fontFamily: 'monospace' }} tickLine={false} axisLine={false} interval={2} />
                <YAxis tick={{ fontSize: 9 }} tickLine={false} axisLine={false} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => [`$${v.toLocaleString()}`, 'Value']} />
                <Area type="monotone" dataKey="value" stroke="#141414" strokeWidth={2} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-5">
          <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-50 mb-4">
            Activity Volume — Last 14 Days
          </h3>
          <div style={{ width: '100%', height: 200, minWidth: 0 }}>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={activityTrend} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#14141410" />
                <XAxis dataKey="day" tick={{ fontSize: 9, fontFamily: 'monospace' }} tickLine={false} axisLine={false} interval={2} />
                <YAxis tick={{ fontSize: 9 }} tickLine={false} axisLine={false} />
                <Tooltip {...tooltipStyle} />
                {['email', 'call', 'meeting', 'demo', 'webinar', 'download'].map(type => (
                  <Bar key={type} dataKey={type} stackId="a" fill={ACTIVITY_COLORS[type]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          {/* Activity type legend */}
          <div className="flex flex-wrap gap-3 mt-3">
            {Object.entries(ACTIVITY_COLORS).map(([type, color]) => (
              <div key={type} className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                <span className="text-[9px] font-mono uppercase opacity-60">{type}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Deal funnel + Lead source */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-5">
          <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-50 mb-5">
            Deal Pipeline Funnel
          </h3>
          <div className="space-y-2">
            {funnelData.map((stage, i) => {
              const pct = funnelData[0].value > 0 ? (stage.value / funnelData[0].value) * 100 : 0;
              const stageValue = deals.filter(d => d.stage === stage.name).reduce((s, d) => s + d.value, 0);
              return (
                <div key={stage.name}>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] font-bold uppercase">{stage.name}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-[9px] font-mono opacity-50">${(stageValue / 1000).toFixed(0)}k</span>
                      <span className="text-[10px] font-mono font-bold w-8 text-right">{stage.value}</span>
                    </div>
                  </div>
                  <div className="h-2 bg-zinc-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${pct}%`, backgroundColor: STAGE_COLORS[i] }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-5 pt-4 border-t border-[#141414]/10 flex justify-between text-[9px] font-mono">
            <span className="opacity-40 uppercase">Win Rate</span>
            <span className="font-bold">
              {funnelData[0].value > 0
                ? `${((closedWon.length / funnelData[0].value) * 100).toFixed(1)}%`
                : '—'}
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-5">
          <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-50 mb-4">
            Lead Source Breakdown
          </h3>
          {sourceData.length === 0 ? (
            <div className="flex items-center justify-center h-40 opacity-30 italic text-sm">No lead data</div>
          ) : (
            <>
              <div style={{ width: '100%', height: 180, minWidth: 0 }}>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={sourceData} cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                      paddingAngle={3} dataKey="value">
                      {sourceData.map((_, i) => (
                        <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip {...tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-2">
                {sourceData.map((s, i) => (
                  <div key={s.name} className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: SOURCE_COLORS[i % SOURCE_COLORS.length] }} />
                    <span className="text-[9px] font-mono uppercase truncate opacity-70">{s.name}</span>
                    <span className="text-[9px] font-bold ml-auto">{s.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Rep leaderboard + Industry breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] overflow-hidden">
          <div className="p-4 border-b border-[#141414] bg-[#f9f9f9] flex items-center gap-2">
            <Award size={14} />
            <h3 className="text-[10px] font-bold uppercase tracking-widest">Rep Leaderboard</h3>
          </div>
          <div className="divide-y divide-[#141414]/10">
            {repLeaderboard.length === 0 ? (
              <div className="p-6 text-center opacity-30 italic text-xs">No rep data yet</div>
            ) : repLeaderboard.map((rep, i) => (
              <div key={rep.name} className="flex items-center gap-3 px-4 py-3">
                <div className={cn("w-6 h-6 flex items-center justify-center text-[10px] font-bold shrink-0",
                  i === 0 ? "bg-amber-400 text-white" : i === 1 ? "bg-zinc-300 text-zinc-700" : i === 2 ? "bg-amber-700/30 text-amber-800" : "bg-zinc-100 text-zinc-500")}>
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold uppercase truncate">{rep.name}</div>
                  <div className="text-[9px] opacity-50 font-mono">{rep.leads} leads · {rep.qualified} qualified</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold font-mono">{rep.convRate}%</div>
                  <div className="text-[9px] opacity-40 font-mono">conv. rate</div>
                </div>
                <div className="w-16">
                  <div className="text-[9px] font-mono opacity-40 mb-0.5 text-right">avg {rep.avgScore}</div>
                  <div className="h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#141414] rounded-full" style={{ width: `${rep.avgScore}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-5">
          <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-50 mb-5">
            Industry Performance
          </h3>
          <div className="space-y-4">
            {industryData.map((ind, i) => (
              <div key={ind.name}>
                <div className="flex justify-between items-baseline mb-1">
                  <span className="text-[10px] font-bold uppercase">{ind.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[9px] opacity-40 font-mono">{ind.count} leads</span>
                    <span className={cn("text-[10px] font-bold font-mono",
                      ind.avgScore >= 70 ? "text-emerald-600" : ind.avgScore >= 50 ? "text-blue-600" : "text-zinc-500")}>
                      {ind.avgScore} avg
                    </span>
                  </div>
                </div>
                <div className="h-2 bg-zinc-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${(ind.count / Math.max(...industryData.map(x => x.count))) * 100}%`,
                      backgroundColor: ['#141414', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'][i],
                    }} />
                </div>
              </div>
            ))}
          </div>

          {/* Quick stats */}
          <div className="mt-6 pt-4 border-t border-[#141414]/10 grid grid-cols-3 gap-4">
            {[
              { label: 'Avg Score', value: leads.length > 0 ? Math.round(leads.reduce((s, l) => s + l.leadScore, 0) / leads.length) : 0 },
              { label: 'Avg Deal', value: `$${avgDealSize > 0 ? (avgDealSize / 1000).toFixed(0) + 'k' : '—'}` },
              { label: 'Activities', value: activities.length },
            ].map((s, i) => (
              <div key={i} className="text-center">
                <div className="text-xl font-bold font-mono">{s.value}</div>
                <div className="text-[9px] uppercase font-bold opacity-40 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity mix donut */}
      <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] p-5">
        <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-50 mb-4">
          Engagement Activity Mix
        </h3>
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div style={{ width: 200, height: 180, flexShrink: 0, minWidth: 0 }}>
            <ResponsiveContainer width={200} height={180}>
              <PieChart>
                <Pie data={activityMix} cx="50%" cy="50%" innerRadius={45} outerRadius={75}
                  paddingAngle={3} dataKey="value">
                  {activityMix.map((entry, i) => (
                    <Cell key={i} fill={ACTIVITY_COLORS[entry.name] || '#ccc'} />
                  ))}
                </Pie>
                <Tooltip {...tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex-1 grid grid-cols-2 md:grid-cols-3 gap-4">
            {activityMix.map(a => {
              const pct = activities.length > 0 ? ((a.value / activities.length) * 100).toFixed(0) : 0;
              return (
                <div key={a.name} className="flex items-center gap-3 p-3 bg-zinc-50 border border-[#141414]/5">
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: ACTIVITY_COLORS[a.name] || '#ccc' }} />
                  <div>
                    <div className="text-[10px] font-bold uppercase">{a.name}</div>
                    <div className="text-[9px] font-mono opacity-50">{a.value} ({pct}%)</div>
                  </div>
                </div>
              );
            })}
            {activityMix.length === 0 && (
              <div className="col-span-3 text-center opacity-30 italic text-xs py-4">
                No activities logged yet. Log activities from Lead Details to see your engagement mix.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
