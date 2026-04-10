import React from 'react';
import { Deal, DealStage, Account } from '../../types/crmTypes';
import { dealService } from '../../services/api';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Building2, DollarSign, Calendar, MoreVertical } from 'lucide-react';

const STAGES: DealStage[] = [
  'New Lead',
  'Qualified',
  'Demo Scheduled',
  'Proposal Sent',
  'Negotiation',
  'Closed Won',
  'Closed Lost'
];

interface PipelineBoardProps {
  deals: Deal[];
  accounts: Account[];
}

export default function PipelineBoard({ deals, accounts }: PipelineBoardProps) {
  const handleDragStart = (e: any, dealId: string) => {
    if (e.dataTransfer) {
      e.dataTransfer.setData('dealId', dealId);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, stage: DealStage) => {
    e.preventDefault();
    const dealId = e.dataTransfer.getData('dealId');
    if (dealId) {
      await dealService.update(dealId, { stage });
    }
  };

  const getStageColor = (stage: DealStage) => {
    switch (stage) {
      case 'Closed Won': return 'border-t-emerald-500';
      case 'Closed Lost': return 'border-t-rose-500';
      case 'Negotiation': return 'border-t-amber-500';
      default: return 'border-t-[#141414]';
    }
  };

  return (
    <div className="flex gap-4 overflow-x-auto pb-6 min-h-[600px] scrollbar-hide">
      {STAGES.map((stage) => {
        const stageDeals = deals.filter((d) => d.stage === stage);
        const stageValue = stageDeals.reduce((acc, d) => acc + d.value, 0);

        return (
          <div
            key={stage}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, stage)}
            className="flex-shrink-0 w-72 flex flex-col gap-4"
          >
            <div className="bg-white border border-[#141414] p-3 shadow-[2px_2px_0px_0px_rgba(20,20,20,1)]">
              <div className="flex justify-between items-center mb-1">
                <h3 className="text-[10px] font-bold uppercase tracking-widest">{stage}</h3>
                <span className="text-[10px] font-mono opacity-40">{stageDeals.length}</span>
              </div>
              <div className="text-xs font-bold font-mono">
                ${stageValue.toLocaleString()}
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-3">
              <AnimatePresence>
                {stageDeals.map((deal) => {
                  const account = accounts.find((a) => a.id === deal.accountId);
                  return (
                    <motion.div
                      key={deal.id}
                      layoutId={deal.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, deal.id)}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className={cn(
                        "bg-white border border-[#141414] p-4 shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] cursor-grab active:cursor-grabbing hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(20,20,20,1)] transition-all border-t-4",
                        getStageColor(stage)
                      )}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-2 text-[10px] font-bold uppercase opacity-60">
                          <Building2 size={12} />
                          {account?.companyName || 'Unknown Account'}
                        </div>
                        <button className="opacity-20 hover:opacity-100 transition-opacity">
                          <MoreVertical size={14} />
                        </button>
                      </div>

                      <div className="text-sm font-bold mb-3 flex items-center gap-1">
                        <DollarSign size={14} className="opacity-40" />
                        {deal.value.toLocaleString()}
                      </div>

                      <div className="flex justify-between items-center pt-3 border-t border-[#141414]/5">
                        <div className="flex items-center gap-1 text-[9px] font-bold uppercase opacity-40">
                          <Calendar size={10} />
                          {new Date(deal.closeDate).toLocaleDateString()}
                        </div>
                        <div className="text-[9px] font-mono font-bold bg-[#141414]/5 px-1.5 py-0.5">
                          {deal.probability}%
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              
              {stageDeals.length === 0 && (
                <div className="h-24 border-2 border-dashed border-[#141414]/10 flex items-center justify-center">
                  <span className="text-[10px] font-bold uppercase opacity-20 tracking-widest">Drop Here</span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
