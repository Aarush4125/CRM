import { Sparkles, X, TrendingUp, AlertTriangle, CheckCircle2, Zap } from 'lucide-react';
import { Lead } from '../../types/crmTypes';
import { cn } from '../../lib/utils';
import { motion } from 'framer-motion';

interface ScoreFactor {
  label: string;
  points: number;
  note: string;
}

interface ScoreExplanation {
  score: number;
  factors: ScoreFactor[];
  recommendation: string;
}

interface Props {
  lead: Lead;
  explanation: ScoreExplanation | null;
  loading: boolean;
  onClose: () => void;
}

const SCORE_WEIGHTS_DISPLAY = [
  { type: 'Demo', points: 20, color: 'bg-rose-400' },
  { type: 'Meeting', points: 15, color: 'bg-purple-400' },
  { type: 'Webinar', points: 10, color: 'bg-orange-400' },
  { type: 'Download', points: 8, color: 'bg-indigo-400' },
  { type: 'Call', points: 5, color: 'bg-green-400' },
  { type: 'Email', points: 2, color: 'bg-blue-400' },
];

export default function ScoreExplainer({ lead, explanation, loading, onClose }: Props) {
  const scoreColor = lead.leadScore >= 80 ? 'text-emerald-600' : lead.leadScore >= 50 ? 'text-amber-500' : 'text-rose-500';
  const scoreBarColor = lead.leadScore >= 80 ? 'bg-emerald-500' : lead.leadScore >= 50 ? 'bg-amber-400' : 'bg-rose-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-lg bg-white border border-[#141414] shadow-[12px_12px_0px_0px_rgba(20,20,20,1)] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-[#141414]/10 bg-[#f9f9f9] flex justify-between items-start">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={14} className="text-amber-500" />
              <h3 className="text-xs font-bold uppercase tracking-widest">AI Score Explainer</h3>
            </div>
            <p className="text-sm font-bold uppercase">{lead.name}</p>
            <p className="text-[10px] opacity-50">{lead.title} @ {lead.company}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-rose-100 text-rose-500 rounded">
            <X size={16} />
          </button>
        </div>

        {/* Score big display */}
        <div className="p-5 border-b border-[#141414]/10">
          <div className="flex items-end gap-4 mb-3">
            <div>
              <div className="text-[9px] font-bold uppercase opacity-40 mb-1">Current Score</div>
              <div className={cn("text-5xl font-bold font-mono", scoreColor)}>{lead.leadScore}</div>
            </div>
            <div className="flex-1 pb-2">
              <div className="h-3 bg-zinc-100 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${lead.leadScore}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  className={cn("h-full rounded-full", scoreBarColor)}
                />
              </div>
              <div className="flex justify-between text-[9px] font-mono opacity-30 mt-1">
                <span>0</span><span>100</span>
              </div>
            </div>
          </div>

          {/* Score tier label */}
          <div className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase rounded",
            lead.leadScore >= 80 ? "bg-emerald-100 text-emerald-700" :
            lead.leadScore >= 50 ? "bg-amber-100 text-amber-700" :
            "bg-rose-100 text-rose-600")}>
            {lead.leadScore >= 80 ? <CheckCircle2 size={10} /> : lead.leadScore >= 50 ? <TrendingUp size={10} /> : <AlertTriangle size={10} />}
            {lead.leadScore >= 80 ? 'Hot Lead' : lead.leadScore >= 50 ? 'Warm Lead' : 'Cold Lead'}
          </div>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="p-8 text-center">
            <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">Analyzing score factors...</p>
          </div>
        )}

        {/* Explanation */}
        {!loading && explanation && (
          <div className="p-5 space-y-5">
            {/* Factors breakdown */}
            <div>
              <h4 className="text-[9px] font-bold uppercase opacity-40 mb-3 flex items-center gap-1">
                <Zap size={9} className="text-amber-500" /> Score Breakdown
              </h4>
              <div className="space-y-2">
                {explanation.factors.map((f, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-32 text-[10px] font-bold uppercase opacity-60 shrink-0">{f.label}</div>
                    <div className="flex-1 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min((f.points / 40) * 100, 100)}%` }}
                        transition={{ duration: 0.5, delay: i * 0.1 }}
                        className="h-full bg-[#141414] rounded-full"
                      />
                    </div>
                    <div className="text-[11px] font-mono font-bold w-10 text-right">+{f.points}</div>
                    <div className="text-[9px] opacity-40 font-mono w-20 truncate">{f.note}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recommendation */}
            <div className="p-4 bg-[#f9f9f9] border border-[#141414]/10">
              <h4 className="text-[9px] font-bold uppercase opacity-40 mb-2 flex items-center gap-1">
                <Sparkles size={9} className="text-amber-500" /> Recommendation
              </h4>
              <p className="text-xs leading-relaxed italic font-serif">{explanation.recommendation}</p>
            </div>
          </div>
        )}

        {/* Static activity scoring reference */}
        <div className="p-5 border-t border-[#141414]/10 bg-[#141414] text-white">
          <h4 className="text-[9px] font-bold uppercase tracking-widest opacity-50 mb-3">Activity Score Weights</h4>
          <div className="grid grid-cols-3 gap-2">
            {SCORE_WEIGHTS_DISPLAY.map(w => (
              <div key={w.type} className="flex items-center gap-2">
                <div className={cn("w-2 h-2 rounded-full shrink-0", w.color)} />
                <span className="text-[9px] font-mono opacity-70">{w.type}</span>
                <span className="text-[9px] font-bold ml-auto">+{w.points}</span>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
