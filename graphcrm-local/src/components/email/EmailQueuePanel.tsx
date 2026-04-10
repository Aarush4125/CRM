import { useState, useEffect } from 'react';
import { Mail, Send, X, RefreshCw, CheckCircle2, Clock, AlertTriangle, Settings, Eye, EyeOff } from 'lucide-react';
import { emailQueueService } from '../../services/api';
import { Lead } from '../../types/crmTypes';
import { cn } from '../../lib/utils';

interface EmailQueueItem {
  id: string;
  leadId: string | null;
  subject: string;
  body: string;
  status: 'queued' | 'sent' | 'failed' | 'cancelled';
  automationRuleId: string | null;
  scheduledAt: string;
  createdAt: string;
}

interface Props {
  leads: Lead[];
}

const STATUS_STYLES: Record<string, string> = {
  queued: 'bg-amber-100 text-amber-700',
  sent: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-rose-100 text-rose-700',
  cancelled: 'bg-zinc-100 text-zinc-500',
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  queued: <Clock size={10} />,
  sent: <CheckCircle2 size={10} />,
  failed: <AlertTriangle size={10} />,
  cancelled: <X size={10} />,
};

export default function EmailQueuePanel({ leads }: Props) {
  const [emails, setEmails] = useState<EmailQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);

  // Test email form
  const [showTestForm, setShowTestForm] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [testSubject, setTestSubject] = useState('Test from GraphCRM');
  const [testBody, setTestBody] = useState('Hello! This is a test email from your GraphCRM installation.');
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await emailQueueService.getAll();
      setEmails(data || []);
    } catch {
      setEmails([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSend = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSending(id);
    try {
      await emailQueueService.send(id);
      await load();
    } catch (err: any) {
      alert(err.message || 'Failed to send. Check SMTP config in .env');
    } finally { setSending(null); }
  };

  const handleCancel = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCancelling(id);
    try {
      await emailQueueService.cancel(id);
      await load();
    } finally { setCancelling(null); }
  };

  const handleSendTest = async () => {
    if (!testTo.trim()) return;
    setSendingTest(true);
    setTestResult(null);
    try {
      await emailQueueService.sendTest({ to: testTo, subject: testSubject, body: testBody });
      setTestResult({ ok: true, message: `Test email sent to ${testTo}` });
    } catch (err: any) {
      setTestResult({ ok: false, message: err.message || 'Failed — check SMTP config in .env' });
    } finally { setSendingTest(false); }
  };

  const filtered = emails.filter(e => statusFilter === 'all' || e.status === statusFilter);

  const counts = {
    all: emails.length,
    queued: emails.filter(e => e.status === 'queued').length,
    sent: emails.filter(e => e.status === 'sent').length,
    failed: emails.filter(e => e.status === 'failed').length,
    cancelled: emails.filter(e => e.status === 'cancelled').length,
  };

  return (
    <div className="bg-white border border-[#141414] shadow-[8px_8px_0px_0px_rgba(20,20,20,1)] overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[#141414] bg-[#f9f9f9] flex flex-wrap gap-3 justify-between items-center">
        <h3 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
          <Mail size={14} /> Email Queue
          {counts.queued > 0 && (
            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 text-[9px] font-bold rounded">{counts.queued} pending</span>
          )}
        </h3>
        <div className="flex gap-2">
          <button onClick={() => setShowTestForm(s => !s)}
            className="flex items-center gap-1 px-3 py-1.5 border border-[#141414]/20 text-[10px] font-bold uppercase hover:border-[#141414] transition-all">
            <Settings size={11} /> Test SMTP
          </button>
          <button onClick={load} disabled={loading}
            className="flex items-center gap-1 px-3 py-1.5 border border-[#141414]/20 text-[10px] font-bold uppercase hover:border-[#141414] transition-all">
            <RefreshCw size={11} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* SMTP config notice */}
      <div className="px-4 py-2 bg-blue-50 border-b border-blue-100 flex items-start gap-2 text-[10px]">
        <AlertTriangle size={12} className="text-blue-500 mt-0.5 shrink-0" />
        <span className="text-blue-700">
          <strong>SMTP required</strong> to send emails. Set <code className="bg-blue-100 px-1 rounded">SMTP_HOST</code>, <code className="bg-blue-100 px-1 rounded">SMTP_USER</code>, <code className="bg-blue-100 px-1 rounded">SMTP_PASS</code>, <code className="bg-blue-100 px-1 rounded">SMTP_FROM</code> in your <code className="bg-blue-100 px-1 rounded">.env</code> file.
          Without SMTP, emails are queued but not sent — you can still view and manage them here.
        </span>
      </div>

      {/* Test SMTP form */}
      {showTestForm && (
        <div className="p-4 border-b border-[#141414]/10 bg-[#fffbf0] space-y-3">
          <h4 className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
            <Send size={11} /> Send Test Email
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">To *</label>
              <input value={testTo} onChange={e => setTestTo(e.target.value)} placeholder="you@example.com" type="email"
                className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono focus:outline-none focus:border-[#141414]" />
            </div>
            <div>
              <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Subject</label>
              <input value={testSubject} onChange={e => setTestSubject(e.target.value)}
                className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono focus:outline-none focus:border-[#141414]" />
            </div>
          </div>
          <div>
            <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">Body</label>
            <textarea value={testBody} onChange={e => setTestBody(e.target.value)} rows={2}
              className="w-full border border-[#141414]/20 text-xs px-2 py-1.5 font-mono resize-none focus:outline-none focus:border-[#141414]" />
          </div>
          {testResult && (
            <div className={cn("text-xs px-3 py-2 flex items-center gap-2", testResult.ok ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-600 border border-rose-200")}>
              {testResult.ok ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              {testResult.message}
            </div>
          )}
          <button onClick={handleSendTest} disabled={sendingTest || !testTo.trim()}
            className="flex items-center gap-2 px-4 py-1.5 bg-[#141414] text-white text-[10px] font-bold uppercase hover:bg-[#141414]/80 disabled:opacity-40">
            {sendingTest ? <><div className="w-3 h-3 border border-white/40 border-t-white rounded-full animate-spin" />Sending...</> : <><Send size={11} />Send Test</>}
          </button>
        </div>
      )}

      {/* Status filter tabs */}
      <div className="flex border-b border-[#141414]/10 px-4 pt-1">
        {(['all', 'queued', 'sent', 'failed', 'cancelled'] as const).map(s => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={cn("px-3 py-2 text-[9px] font-bold uppercase tracking-widest transition-colors mr-1",
              statusFilter === s ? "border-b-2 border-[#141414] text-[#141414]" : "text-zinc-400 hover:text-zinc-700")}>
            {s} ({counts[s] ?? 0})
          </button>
        ))}
      </div>

      {/* Email list */}
      <div className="divide-y divide-[#141414]/10 max-h-[500px] overflow-y-auto">
        {loading ? (
          <div className="p-8 text-center">
            <div className="w-6 h-6 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-[10px] opacity-40 uppercase font-bold">Loading queue...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center opacity-40">
            <Mail size={32} className="mx-auto mb-3 opacity-20" />
            <p className="text-[10px] font-bold uppercase">
              {statusFilter === 'all' ? 'No emails in queue yet' : `No ${statusFilter} emails`}
            </p>
            <p className="text-[9px] mt-1">Emails are queued when automation rules run the "Queue Email" action.</p>
          </div>
        ) : filtered.map(email => {
          const lead = leads.find(l => l.id === email.leadId);
          const isExpanded = expandedId === email.id;

          return (
            <div key={email.id} className="group">
              <div
                onClick={() => setExpandedId(isExpanded ? null : email.id)}
                className="px-4 py-3 hover:bg-zinc-50 transition-colors cursor-pointer flex items-start gap-3"
              >
                {/* Status badge */}
                <span className={cn("mt-0.5 shrink-0 flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold uppercase rounded", STATUS_STYLES[email.status])}>
                  {STATUS_ICONS[email.status]} {email.status}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase truncate">{email.subject}</span>
                    {lead && (
                      <span className="text-[9px] font-mono opacity-50 shrink-0">→ {lead.name} ({lead.email})</span>
                    )}
                    {email.automationRuleId && (
                      <span className="text-[8px] bg-amber-100 text-amber-600 px-1 rounded font-bold shrink-0">AUTO</span>
                    )}
                  </div>
                  <p className="text-[9px] font-mono opacity-40 mt-0.5">{new Date(email.createdAt).toLocaleString()}</p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                  {email.status === 'queued' && (
                    <>
                      <button onClick={e => handleSend(email.id, e)} disabled={sending === email.id}
                        className="px-2 py-1 bg-[#141414] text-white text-[9px] font-bold uppercase hover:bg-[#141414]/80 disabled:opacity-40 flex items-center gap-1">
                        {sending === email.id
                          ? <div className="w-2.5 h-2.5 border border-white/40 border-t-white rounded-full animate-spin" />
                          : <Send size={9} />}
                        Send
                      </button>
                      <button onClick={e => handleCancel(email.id, e)} disabled={cancelling === email.id}
                        className="px-2 py-1 border border-[#141414]/20 text-[9px] font-bold uppercase hover:border-rose-400 hover:text-rose-500 transition-all disabled:opacity-40">
                        <X size={9} />
                      </button>
                    </>
                  )}
                  <button className="p-1 opacity-40 hover:opacity-80 transition-opacity">
                    {isExpanded ? <EyeOff size={12} /> : <Eye size={12} />}
                  </button>
                </div>
              </div>

              {/* Expanded body */}
              {isExpanded && (
                <div className="px-4 pb-4 bg-zinc-50 border-t border-[#141414]/5">
                  <label className="text-[9px] font-bold uppercase opacity-40 block mt-3 mb-1">Email Body</label>
                  <div className="bg-white border border-[#141414]/10 p-3 text-xs font-mono whitespace-pre-wrap leading-relaxed">
                    {email.body}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
