import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Share2, Download, Info } from 'lucide-react';
import LeadGraph from '../components/network/LeadGraph';
import GraphLegend from '../components/network/GraphLegend';
import GraphControls from '../components/network/GraphControls';
import { fetchGraphData, GraphData } from '../services/graphService';

const NetworkPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<GraphData | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState<string[]>(['lead', 'company', 'campaign', 'event']);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const graphData = await fetchGraphData();
        setData(graphData);
      } catch (error) {
        console.error('Failed to load graph data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  const handleToggleFilter = (type: string) => {
    setActiveFilters(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  return (
    <div className="h-screen flex flex-col bg-[#E4E3E0] overflow-hidden">
      {/* Header */}
      <header className="h-16 border-b border-black/10 flex items-center justify-between px-6 bg-white/50 backdrop-blur-md z-10">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/')}
            className="p-2 hover:bg-black/5 rounded-full transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-bold tracking-tight">Lead Relationship Network</h1>
            <p className="text-[10px] font-mono uppercase opacity-50">GNN Relationship Analysis Engine</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button className="flex items-center gap-2 px-3 py-1.5 bg-black/5 hover:bg-black/10 rounded-lg text-[10px] font-mono uppercase transition-colors">
            <Share2 className="w-3 h-3" />
            Export
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 bg-black text-white rounded-lg text-[10px] font-mono uppercase transition-colors shadow-lg shadow-black/10">
            <Download className="w-3 h-3" />
            Download Data
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 relative">
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center font-mono text-[10px] uppercase tracking-widest">
            Initializing Neural Graph...
          </div>
        ) : data ? (
          <>
            <LeadGraph 
              data={data} 
              searchTerm={searchTerm} 
              activeFilters={activeFilters} 
            />
            
            {/* Overlays */}
            <div className="absolute left-6 top-6 w-64 z-10 space-y-4">
              <GraphControls 
                onSearch={setSearchTerm}
                onZoomIn={() => {}} // Handled inside LeadGraph via ref if needed, or just zoom in UI
                onZoomOut={() => {}}
                onFit={() => {}}
                onToggleFilter={handleToggleFilter}
                activeFilters={activeFilters}
              />
              <GraphLegend />
            </div>

            <div className="absolute left-6 bottom-6 max-w-xs z-10">
              <div className="bg-black/80 backdrop-blur-md p-4 rounded-xl text-white border border-white/10 shadow-2xl">
                <div className="flex items-center gap-2 mb-2">
                  <Info className="w-4 h-4 text-indigo-400" />
                  <span className="text-[10px] font-mono uppercase font-bold">Network Insight</span>
                </div>
                <p className="text-[11px] leading-relaxed opacity-80">
                  This graph represents the high-dimensional relationship space used by our GNN. 
                  Nodes are colored by type, and edge thickness represents referral strength.
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-red-500 font-mono text-[10px] uppercase">
            Failed to load relationship data.
          </div>
        )}
      </main>
    </div>
  );
};

export default NetworkPage;
