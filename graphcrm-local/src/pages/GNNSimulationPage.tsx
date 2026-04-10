import React, { useState, useEffect, useMemo } from 'react';
import { CRMSimulator, Lead, Company, Relationship, Campaign } from '../lib/crm-simulation';
import GraphVisualizer from '../components/GraphVisualizer';
import { 
  Network, 
  Target, 
  TrendingUp, 
  Activity, 
  BrainCircuit,
  RefreshCw,
  BarChart3
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function GNNSimulationPage() {
  const [simData, setSimData] = useState<{
    leads: Lead[];
    companies: Company[];
    relationships: Relationship[];
    campaigns: Campaign[];
  } | null>(null);

  const [isTraining, setIsTraining] = useState(false);
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [metrics, setMetrics] = useState({ accuracy: 0, loss: 1.0 });

  const simulator = useMemo(() => new CRMSimulator(), []);

  const generateData = () => {
    const data = simulator.generate(15, 120);
    setSimData(data);
    setTrainingProgress(0);
    setMetrics({ accuracy: 0, loss: 1.0 });
  };

  useEffect(() => {
    generateData();
  }, []);

  const startTraining = () => {
    setIsTraining(true);
    setTrainingProgress(0);
    
    let progress = 0;
    const interval = setInterval(() => {
      progress += 2;
      setTrainingProgress(progress);
      
      // Simulate learning curve
      setMetrics(prev => ({
        accuracy: Math.min(0.92, 0.4 + (progress / 100) * 0.5 + Math.random() * 0.05),
        loss: Math.max(0.12, 1.0 - (progress / 100) * 0.85 - Math.random() * 0.05)
      }));

      if (progress >= 100) {
        clearInterval(interval);
        setIsTraining(false);
      }
    }, 50);
  };

  const stats = useMemo(() => {
    if (!simData) return null;
    const conversionRate = (simData.leads.filter(l => l.converted).length / simData.leads.length) * 100;
    const avgConnections = simData.relationships.length / (simData.leads.length + simData.companies.length);
    
    return {
      totalNodes: simData.leads.length + simData.companies.length + simData.campaigns.length,
      totalEdges: simData.relationships.length,
      conversionRate: conversionRate.toFixed(1),
      avgConnections: avgConnections.toFixed(2),
      colleagueEdges: simData.relationships.filter(r => r.type === 'colleague_of').length,
      marketingEdges: simData.relationships.filter(r => r.type === 'interacted_with').length
    };
  }, [simData]);

  return (
    <div className="space-y-10">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-zinc-500 mb-2">
            <BrainCircuit size={18} />
            <span className="text-xs font-bold uppercase tracking-widest">GNN Latent Interest Model</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-light tracking-tight">CRM Ecosystem <span className="text-zinc-400">Simulation</span></h1>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={generateData}
            className="flex items-center gap-2 px-5 py-2.5 bg-white border border-black/5 rounded-full text-sm font-medium hover:bg-zinc-50 transition-colors shadow-sm"
          >
            <RefreshCw size={16} className={cn(isTraining && "animate-spin")} />
            Regenerate Graph
          </button>
          <button 
            onClick={startTraining}
            disabled={isTraining}
            className="flex items-center gap-2 px-6 py-2.5 bg-zinc-900 text-white rounded-full text-sm font-medium hover:bg-zinc-800 transition-colors shadow-md disabled:opacity-50"
          >
            <Target size={16} />
            {isTraining ? 'Training GNN...' : 'Train Model'}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Stats Column */}
        <div className="lg:col-span-3 space-y-6">
          <section>
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-4 px-1">Graph Statistics</h2>
            <div className="grid grid-cols-1 gap-4">
              <StatCard 
                icon={<Network size={18} />} 
                label="Total Nodes" 
                value={stats?.totalNodes || 0} 
                subtext="Entities in graph"
              />
              <StatCard 
                icon={<Activity size={18} />} 
                label="Total Edges" 
                value={stats?.totalEdges || 0} 
                subtext="Relationships"
              />
              <StatCard 
                icon={<TrendingUp size={18} />} 
                label="Conversion Rate" 
                value={`${stats?.conversionRate}%`} 
                subtext="Global average"
              />
              <StatCard 
                icon={<BarChart3 size={18} />} 
                label="Avg Degree" 
                value={stats?.avgConnections || 0} 
                subtext="Edges per node"
              />
            </div>
          </section>

          <section className="bg-white p-6 rounded-2xl border border-black/5 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-4">Edge Distribution</h3>
            <div className="space-y-4">
              <ProgressBar label="Works At" value={100} color="bg-blue-500" />
              <ProgressBar label="Colleague" value={(stats?.colleagueEdges || 0) / (stats?.totalEdges || 1) * 100} color="bg-zinc-400" />
              <ProgressBar label="Marketing" value={(stats?.marketingEdges || 0) / (stats?.totalEdges || 1) * 100} color="bg-emerald-500" />
            </div>
          </section>
        </div>

        {/* Main Visualization */}
        <div className="lg:col-span-6">
          {simData && <GraphVisualizer data={simData} />}
          
          <div className="mt-6 bg-white p-6 rounded-2xl border border-black/5 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-medium">Model Training Status</h3>
              <div className="flex gap-4">
                <div className="text-center">
                  <div className="text-[10px] uppercase font-bold text-zinc-400">Accuracy</div>
                  <div className="text-xl font-light">{(metrics.accuracy * 100).toFixed(1)}%</div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] uppercase font-bold text-zinc-400">Loss</div>
                  <div className="text-xl font-light">{metrics.loss.toFixed(3)}</div>
                </div>
              </div>
            </div>
            
            <div className="relative h-2 w-full bg-zinc-100 rounded-full overflow-hidden mb-4">
              <div 
                className="absolute top-0 left-0 h-full bg-zinc-900 transition-all duration-300 ease-out"
                style={{ width: `${trainingProgress}%` }}
              />
            </div>
            <p className="text-xs text-zinc-500 italic">
              {isTraining ? 'Propagating latent interest through graph neighbors...' : 'Model idle. Ready for training.'}
            </p>
          </div>
        </div>

        {/* Details Column */}
        <div className="lg:col-span-3 space-y-6">
          <section className="bg-zinc-900 text-white p-6 rounded-2xl shadow-xl">
            <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-4">Latent Factors</h3>
            <div className="space-y-6">
              <div>
                <div className="text-sm font-medium mb-1">Industry Homophily</div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Leads in the same industry share baseline conversion probabilities.
                </p>
              </div>
              <div>
                <div className="text-sm font-medium mb-1">Peer Influence</div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Conversion signals propagate through 'colleague_of' edges (Message Passing).
                </p>
              </div>
              <div>
                <div className="text-sm font-medium mb-1">Marketing Synergy</div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Campaign interactions act as multi-modal node features.
                </p>
              </div>
            </div>
          </section>

          <section className="bg-white p-6 rounded-2xl border border-black/5 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-4">Recent Conversions</h3>
            <div className="space-y-3">
              {simData?.leads.filter(l => l.converted).slice(0, 5).map(lead => (
                <div key={lead.id} className="flex items-center justify-between py-2 border-b border-zinc-50 last:border-0">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-red-500"></div>
                    <span className="text-xs font-medium">{lead.name}</span>
                  </div>
                  <span className="text-[10px] text-zinc-400 uppercase font-bold">{lead.seniority}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, subtext }: { icon: React.ReactNode, label: string, value: string | number, subtext: string }) {
  return (
    <div className="bg-white p-5 rounded-2xl border border-black/5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center gap-3 text-zinc-400 mb-3">
        {icon}
        <span className="text-[10px] font-bold uppercase tracking-widest">{label}</span>
      </div>
      <div className="text-3xl font-light tracking-tight mb-1">{value}</div>
      <div className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">{subtext}</div>
    </div>
  );
}

function ProgressBar({ label, value, color }: { label: string, value: number, color: string }) {
  return (
    <div>
      <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest mb-1.5">
        <span>{label}</span>
        <span className="text-zinc-400">{value.toFixed(0)}%</span>
      </div>
      <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
        <div 
          className={cn("h-full rounded-full", color)}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
