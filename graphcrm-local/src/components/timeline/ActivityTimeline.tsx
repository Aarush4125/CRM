import React from 'react';
import { Activity, Lead } from '../../types/crmTypes';
import { cn } from '../../lib/utils';
import { motion } from 'framer-motion';
import { 
  Mail, 
  Phone, 
  Users, 
  Video, 
  Monitor, 
  Download, 
  Clock,
  ExternalLink
} from 'lucide-react';

interface ActivityTimelineProps {
  activities: Activity[];
  leads: Lead[];
}

const getActivityIcon = (type: string) => {
  switch (type) {
    case 'email': return <Mail size={14} />;
    case 'call': return <Phone size={14} />;
    case 'meeting': return <Users size={14} />;
    case 'webinar': return <Monitor size={14} />;
    case 'demo': return <Video size={14} />;
    case 'download': return <Download size={14} />;
    default: return <Clock size={14} />;
  }
};

const getActivityColor = (type: string) => {
  switch (type) {
    case 'email': return 'bg-blue-500';
    case 'call': return 'bg-emerald-500';
    case 'meeting': return 'bg-purple-500';
    case 'webinar': return 'bg-amber-500';
    case 'demo': return 'bg-rose-500';
    case 'download': return 'bg-indigo-500';
    default: return 'bg-slate-500';
  }
};

export default function ActivityTimeline({ activities, leads }: ActivityTimelineProps) {
  return (
    <div className="bg-white border border-[#141414] shadow-[8px_8px_0px_0px_rgba(20,20,20,1)] overflow-hidden">
      <div className="p-4 border-b border-[#141414] bg-[#f9f9f9] flex justify-between items-center">
        <h3 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
          <Clock size={14} />
          Activity Stream
        </h3>
        <div className="text-[10px] font-bold uppercase opacity-40">
          Real-time Feed
        </div>
      </div>

      <div className="p-6 max-h-[600px] overflow-y-auto scrollbar-hide">
        <div className="relative space-y-8">
          {/* Vertical Line */}
          <div className="absolute left-[11px] top-2 bottom-2 w-[1px] bg-[#141414]/10" />

          {activities.length === 0 ? (
            <div className="py-20 text-center opacity-40 italic text-sm">
              No activities recorded yet.
            </div>
          ) : (
            activities.map((activity, index) => {
              const lead = leads.find(l => l.id === activity.leadId);
              const timestamp = activity.timestamp?.toDate ? activity.timestamp.toDate() : new Date();

              return (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="relative pl-10 group"
                >
                  {/* Dot */}
                  <div className={cn(
                    "absolute left-0 top-1 h-6 w-6 rounded-full border border-[#141414] flex items-center justify-center text-white z-10 transition-transform group-hover:scale-110",
                    getActivityColor(activity.type)
                  )}>
                    {getActivityIcon(activity.type)}
                  </div>

                  <div className="bg-[#f9f9f9] border border-[#141414]/10 p-4 hover:border-[#141414] transition-colors">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-widest opacity-40 block mb-1">
                          {activity.type}
                        </span>
                        <h4 className="text-sm font-bold uppercase">
                          {lead ? lead.name : 'Unknown Contact'}
                        </h4>
                      </div>
                      <time className="text-[10px] font-mono opacity-40">
                        {timestamp.toLocaleString()}
                      </time>
                    </div>

                    <p className="text-xs font-serif italic text-[#141414]/70 mb-3">
                      "{activity.notes}"
                    </p>

                    <div className="flex items-center justify-between pt-3 border-t border-[#141414]/5">
                      <div className="flex items-center gap-2">
                        <div className="h-4 w-4 rounded-full bg-[#141414] text-white flex items-center justify-center text-[8px] font-bold">
                          {lead?.name.charAt(0)}
                        </div>
                        <span className="text-[9px] font-bold uppercase opacity-60">
                          {lead?.title || 'Lead'}
                        </span>
                      </div>
                      <button className="flex items-center gap-1 text-[9px] font-bold uppercase hover:underline">
                        View Details
                        <ExternalLink size={10} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
