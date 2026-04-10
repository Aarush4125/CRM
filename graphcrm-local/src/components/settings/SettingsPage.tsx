import { useState, useEffect } from 'react';
import { useCRMData } from '../../hooks/useCRMData';
import { getStatus, seedData } from '../../services/api';
import {
  Settings, Database, Mail, Download, Trash2, RefreshCw,
  CheckCircle2, AlertTriangle, Shield, Server, FileText,
  User, ChevronRight
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Lead, Account, Deal, Activity } from '../../types/crmTypes';

interface ServerStatus {
  leads: number;
  automationRules: number;
  dbReady: boolean;
  smtpConfigured: boolean;
}

function toCSV(headers: string[], rows: string[][]): string {
  const escape = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [headers.map(escape), ...rows.map(r => r.map(escape))].map(r => r.join(',')).join('\n');
}

function downloadCSV(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportLeads(leads: Lead[]) {
  const headers = ['ID', 'Name', 'Email', 'Phone', 'Title', 'Company', 'Industry', 'Source', 'Status', 'Score', 'Assigned Rep', 'Tags', 'Created At'];
  const rows = leads.map(l => [
    l.id, l.name, l.email, l.phone || '', l.title || '', l.company || '',
    l.industry || '', l.leadSource || '', l.status || '', String(l.leadScore),
    l.assignedRep || '', (l.tags || []).join(';'), l.createdAt ? new Date(l.createdAt).toISOString() : '',
  ]);
  downloadCSV(`leads-${new Date().toISOString().split('T')[0]}.csv`, toCSV(headers, rows));
}

function exportAccounts(accounts: Account[]) {
  const headers = ['ID', 'Company Name', 'Industry', 'Size', 'Location', 'Revenue Estimate', 'Website', 'Created At'];
  const rows = accounts.map(a => [
    a.id, a.companyName, a.industry || '', a.companySize || '', a.location || '',
    String(a.revenueEstimate || 0), a.website || '', a.createdAt ? new Date(a.createdAt).toISOString() : '',
  ]);
  downloadCSV(`accounts-${new Date().toISOString().split('T')[0]}.csv`, toCSV(headers, rows));
}

function exportDeals(deals: Deal[]) {
  const headers = ['ID', 'Title', 'Value', 'Stage', 'Probability', 'Account ID', 'Lead ID', 'Close Date', 'Created At'];
  const rows = deals.map(d => [
    d.id, d.title || '', String(d.value), d.stage, String(d.probability),
    d.accountId || '', d.leadId || '', d.closeDate || '', d.createdAt ? new Date(d.createdAt).toISOString() : '',
  ]);
  downloadCSV(`deals-${new Date().toISOString().split('T')[0]}.csv`, toCSV(headers, rows));
}

function exportActivities(activities: Activity[]) {
  const headers = ['ID', 'Lead ID', 'Type', 'Notes', 'Timestamp'];
  const rows = activities.map(a => [
    a.id, a.leadId, a.type, a.notes || '', a.timestamp ? new Date(a.timestamp).toISOString() : '',
  ]);
  downloadCSV(`activities-${new Date().toISOString().split('T')[0]}.csv`, toCSV(headers, rows));
}

interface SectionProps { title: string; icon: React.ReactNode; children: React.ReactNode; }
function Section({ title, icon, children }: SectionProps) {
  return (
    <div className="bg-white border border-[#141414] shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] overflow-hidden">
      <div className="px-5 py-3 border-b border-[#141414] bg-[#f9f9f9] flex items-center gap-2">
        <span className="opacity-60">{icon}</span>
        <h3 className="text-[10px] font-bold uppercase tracking-widest">{title}</h3>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

export default function SettingsPage() {
  const { leads, accounts, deals, activities, tasks, rules } = useCRMData();
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');

  useEffect(() => {
    getStatus().then(setServerStatus).catch(() => setServerStatus(null));
  }, []);

  const handleSeed = async () => {
    setSeeding(true); setSeedMessage('');
    try {
      const result = await seedData();
      setSeedMessage(result.message || 'Done');
    } catch (e: any) {
      setSeedMessage(e.message || 'Failed');
    } finally { setSeeding(false); }
  };

  const stats = [
    { label: 'Leads', value: leads.length },
    { label: 'Accounts', value: accounts.length },
    { label: 'Deals', value: deals.length },
    { label: 'Activities', value: activities.length },
    { label: 'Tasks', value: tasks.length },
    { label: 'Automation Rules', value: rules.length },
  ];

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold uppercase tracking-tighter">Settings</h1>
        <p className="text-[10px] opacity-40 font-mono uppercase mt-0.5">System configuration and data management</p>
      </div>

      {/* System status */}
      <Section title="System Status" icon={<Server size={14} />}>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-5">
          {stats.map(s => (
            <div key={s.label} className="text-center p-3 bg-[#f9f9f9] border border-[#141414]/10">
              <div className="text-2xl font-bold font-mono">{s.value}</div>
              <div className="text-[9px] uppercase font-bold opacity-40 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <StatusRow
            label="SQLite Database"
            ok={serverStatus?.dbReady ?? null}
            okText="Connected"
            failText="Not connected — is the API server running?"
          />
          <StatusRow
            label="SMTP Email"
            ok={serverStatus?.smtpConfigured ?? null}
            okText="Configured"
            failText="Not configured — set SMTP_HOST, SMTP_USER, SMTP_PASS in .env"
          />
          <StatusRow
            label="API Server"
            ok={serverStatus !== null}
            okText={`Online · ${serverStatus?.leads ?? 0} leads, ${serverStatus?.automationRules ?? 0} rules`}
            failText="Offline — run: node server/index.js"
          />
        </div>
      </Section>

      {/* Data export */}
      <Section title="Export Data" icon={<Download size={14} />}>
        <p className="text-xs opacity-50 mb-4">Download your data as CSV files. Opens immediately — no upload to any server.</p>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Export Leads', count: leads.length, fn: () => exportLeads(leads), icon: <User size={12} /> },
            { label: 'Export Accounts', count: accounts.length, fn: () => exportAccounts(accounts), icon: <Database size={12} /> },
            { label: 'Export Deals', count: deals.length, fn: () => exportDeals(deals), icon: <FileText size={12} /> },
            { label: 'Export Activities', count: activities.length, fn: () => exportActivities(activities), icon: <ChevronRight size={12} /> },
          ].map((btn, i) => (
            <button key={i} onClick={btn.fn} disabled={btn.count === 0}
              className="flex items-center gap-3 px-4 py-3 border border-[#141414]/20 hover:border-[#141414] hover:bg-zinc-50 transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed group">
              <Download size={14} className="opacity-40 group-hover:opacity-80" />
              <div>
                <div className="text-[10px] font-bold uppercase">{btn.label}</div>
                <div className="text-[9px] opacity-40 font-mono">{btn.count} records</div>
              </div>
            </button>
          ))}
        </div>
      </Section>

      {/* SMTP config reference */}
      <Section title="Email / SMTP Configuration" icon={<Mail size={14} />}>
        <div className={cn("flex items-start gap-2 text-xs mb-4 p-3 border",
          serverStatus?.smtpConfigured ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-amber-50 border-amber-200 text-amber-700")}>
          {serverStatus?.smtpConfigured
            ? <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
            : <AlertTriangle size={14} className="shrink-0 mt-0.5" />}
          <span>{serverStatus?.smtpConfigured
            ? 'SMTP is configured. Automation email sending is enabled.'
            : 'SMTP is not configured. Emails will be queued but not sent until you add SMTP settings to .env.'}</span>
        </div>
        <div className="bg-[#141414] text-white p-4 font-mono text-[10px] leading-relaxed">
          <p className="text-emerald-400 mb-2"># Add these to your .env file in the project root</p>
          <p>SMTP_HOST=smtp.gmail.com</p>
          <p>SMTP_PORT=587</p>
          <p>SMTP_SECURE=false</p>
          <p>SMTP_USER=you@gmail.com</p>
          <p className="text-zinc-400"># For Gmail: generate at myaccount.google.com/apppasswords</p>
          <p>SMTP_PASS=your-app-specific-password</p>
          <p>SMTP_FROM=GraphCRM &lt;you@gmail.com&gt;</p>
          <p className="mt-2 text-zinc-400"># Optional: change the admin login password</p>
          <p>VITE_USERNAME=admin</p>
          <p>VITE_PASSWORD=yourpassword</p>
        </div>
      </Section>

      {/* Test data */}
      <Section title="Test Data" icon={<RefreshCw size={14} />}>
        <p className="text-xs opacity-50 mb-4">
          Populate the database with sample leads, accounts, deals, and activities. Only runs if no leads exist.
        </p>
        <button onClick={handleSeed} disabled={seeding}
          className="flex items-center gap-2 px-4 py-2 border border-[#141414] text-[10px] font-bold uppercase hover:bg-[#141414] hover:text-white transition-all disabled:opacity-40">
          <RefreshCw size={12} className={seeding ? 'animate-spin' : ''} />
          {seeding ? 'Generating...' : 'Generate Test Data'}
        </button>
        {seedMessage && (
          <p className="text-[10px] font-mono mt-2 opacity-60">{seedMessage}</p>
        )}
      </Section>

      {/* About */}
      <Section title="About GraphCRM" icon={<Shield size={14} />}>
        <div className="space-y-2 text-xs opacity-60">
          <p>GraphCRM is a fully local CRM with Graph Neural Network lead scoring. All data stays on your machine.</p>
          <p className="font-mono text-[10px]">Stack: React 19 · TypeScript · Vite · SQLite (better-sqlite3) · Express · Cytoscape.js · D3 · Recharts · Framer Motion</p>
          <div className="flex flex-wrap gap-3 mt-3">
            {[
              ['Database', 'SQLite via better-sqlite3'],
              ['API', 'Express.js on port 3001'],
              ['Frontend', 'Vite + React on port 3000'],
              ['Realtime', 'WebSocket with heartbeat'],
            ].map(([label, value], i) => (
              <div key={i} className="px-3 py-2 bg-zinc-50 border border-[#141414]/10">
                <div className="text-[9px] font-bold uppercase opacity-40">{label}</div>
                <div className="text-[10px] font-mono">{value}</div>
              </div>
            ))}
          </div>
        </div>
      </Section>
    </div>
  );
}

function StatusRow({ label, ok, okText, failText }: { label: string; ok: boolean | null; okText: string; failText: string }) {
  return (
    <div className="flex items-start gap-3 py-2 border-b border-[#141414]/5 last:border-0">
      {ok === null
        ? <div className="w-3 h-3 rounded-full bg-zinc-300 shrink-0 mt-0.5" />
        : ok
          ? <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
          : <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />}
      <div>
        <div className="text-[10px] font-bold uppercase">{label}</div>
        <div className={cn("text-[9px] font-mono mt-0.5", ok ? "text-emerald-600" : "text-amber-600 opacity-80")}>
          {ok === null ? 'Checking...' : ok ? okText : failText}
        </div>
      </div>
    </div>
  );
}
