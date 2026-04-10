import React from 'react';
import { Search, ZoomIn, ZoomOut, Maximize, Filter } from 'lucide-react';

interface GraphControlsProps {
  onSearch: (term: string) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onToggleFilter: (type: string) => void;
  activeFilters: string[];
}

const GraphControls: React.FC<GraphControlsProps> = ({
  onSearch,
  onZoomIn,
  onZoomOut,
  onFit,
  onToggleFilter,
  activeFilters
}) => {
  const nodeTypes = ['lead', 'company', 'campaign', 'event'];

  return (
    <div className="flex flex-col gap-2">
      <div className="bg-white/80 backdrop-blur-md p-2 rounded-xl border border-black/5 shadow-sm flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 opacity-40" />
          <input 
            type="text" 
            placeholder="Search leads..." 
            className="w-full pl-7 pr-2 py-1 bg-black/5 rounded-md text-[10px] font-mono uppercase focus:outline-none focus:ring-1 focus:ring-black/10"
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>
        <div className="h-4 w-[1px] bg-black/10 mx-1" />
        <button onClick={onZoomIn} className="p-1 hover:bg-black/5 rounded transition-colors">
          <ZoomIn className="w-4 h-4" />
        </button>
        <button onClick={onZoomOut} className="p-1 hover:bg-black/5 rounded transition-colors">
          <ZoomOut className="w-4 h-4" />
        </button>
        <button onClick={onFit} className="p-1 hover:bg-black/5 rounded transition-colors">
          <Maximize className="w-4 h-4" />
        </button>
      </div>

      <div className="bg-white/80 backdrop-blur-md p-2 rounded-xl border border-black/5 shadow-sm flex flex-wrap gap-2">
        <div className="flex items-center gap-1 px-2 text-[8px] font-mono uppercase opacity-50">
          <Filter className="w-3 h-3" />
          <span>Filter:</span>
        </div>
        {nodeTypes.map((type) => (
          <button
            key={type}
            onClick={() => onToggleFilter(type)}
            className={`px-2 py-1 rounded-md text-[9px] font-mono uppercase transition-all ${
              activeFilters.includes(type)
                ? 'bg-black text-white shadow-md'
                : 'bg-black/5 text-black/60 hover:bg-black/10'
            }`}
          >
            {type}s
          </button>
        ))}
      </div>
    </div>
  );
};

export default GraphControls;
