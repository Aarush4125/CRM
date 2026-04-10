import React from 'react';

const GraphLegend: React.FC = () => {
  const nodeTypes = [
    { type: 'Lead', color: '#141414', icon: '👤' },
    { type: 'Company', color: '#4A4A4A', icon: '🏢' },
    { type: 'Campaign', color: '#8E9299', icon: '📣' },
    { type: 'Event', color: '#D1D1D1', icon: '📅' },
  ];

  const edgeTypes = [
    { label: 'Works At', style: 'solid' },
    { label: 'Attended', style: 'dashed' },
    { label: 'Interacted With', style: 'dotted' },
    { label: 'Referred', style: 'solid-thick' },
  ];

  return (
    <div className="bg-white/80 backdrop-blur-md p-4 rounded-xl border border-black/5 shadow-sm font-mono text-[10px] uppercase tracking-wider">
      <h3 className="mb-3 font-bold border-b border-black/10 pb-1">Network Legend</h3>
      
      <div className="space-y-4">
        <div>
          <p className="opacity-50 mb-2">Node Types</p>
          <div className="grid grid-cols-2 gap-2">
            {nodeTypes.map((node) => (
              <div key={node.type} className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full flex items-center justify-center text-[6px]"
                  style={{ backgroundColor: node.color, color: 'white' }}
                >
                  {node.icon}
                </div>
                <span>{node.type}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="opacity-50 mb-2">Relationships</p>
          <div className="space-y-2">
            {edgeTypes.map((edge) => (
              <div key={edge.label} className="flex items-center gap-2">
                <div className={`w-8 h-[1px] bg-black/40 ${
                  edge.style === 'dashed' ? 'border-t border-dashed border-black/40 bg-transparent' : 
                  edge.style === 'dotted' ? 'border-t border-dotted border-black/40 bg-transparent' : 
                  edge.style === 'solid-thick' ? 'h-[2px]' : ''
                }`} />
                <span>{edge.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GraphLegend;
