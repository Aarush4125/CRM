import React, { useEffect, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import { GraphData, GraphNode } from '../../services/graphService';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, TrendingUp, Users, Share2 } from 'lucide-react';

interface LeadGraphProps {
  data: GraphData;
  searchTerm: string;
  activeFilters: string[];
}

const LeadGraph: React.FC<LeadGraphProps> = ({ data, searchTerm, activeFilters }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (cyRef.current) { cyRef.current.stop(); cyRef.current.destroy(); cyRef.current = null; }

    const cy = cytoscape({
      container: containerRef.current,
      elements: [
        ...data.nodes.map(node => ({ data: { ...node, label: node.label } })),
        ...data.edges.map(edge => ({
          data: {
            ...edge,
            id: `${edge.source}-${edge.target}-${edge.relationship}`,
            strength: edge.strength ?? 1.0
          }
        }))
      ],
      style: [
        {
          selector: 'node',
          style: {
            'label': 'data(label)', 'font-size': '10px',
            'font-family': 'JetBrains Mono, monospace', 'text-valign': 'bottom',
            'text-margin-y': 5, 'color': '#141414', 'text-transform': 'uppercase',
            'width': 30, 'height': 30, 'background-color': '#141414',
            'border-width': 2, 'border-color': '#fff',
            'transition-property': 'background-color, border-color, width, height',
            'transition-duration': 200
          }
        },
        { selector: 'node[type="company"]', style: { 'background-color': '#4A4A4A', 'shape': 'round-rectangle' } },
        { selector: 'node[type="campaign"]', style: { 'background-color': '#8E9299', 'shape': 'diamond' } },
        { selector: 'node[type="event"]',    style: { 'background-color': '#D1D1D1', 'shape': 'triangle' } },
        {
          selector: 'edge',
          style: {
            'width': 1, 'line-color': 'rgba(20,20,20,0.15)',
            'target-arrow-color': 'rgba(20,20,20,0.15)',
            'target-arrow-shape': 'triangle', 'curve-style': 'bezier',
            'transition-property': 'line-color, width', 'transition-duration': 200
          }
        },
        // works_at — thin gray (default above)
        {
          selector: 'edge[relationship="referred"]',
          style: { 'width': 2.5, 'line-color': '#141414', 'target-arrow-color': '#141414' }
        },
        {
          selector: 'edge[relationship="colleague_of"]',
          style: { 'width': 1.5, 'line-color': '#888', 'line-style': 'dashed', 'target-arrow-shape': 'none' }
        },
        {
          selector: 'edge[relationship="attended"]',
          style: { 'line-style': 'dashed', 'line-color': 'rgba(20,20,20,0.3)' }
        },
        {
          selector: 'edge[relationship="interacted_with"]',
          style: { 'line-style': 'dotted', 'line-color': 'rgba(20,20,20,0.25)' }
        },
        { selector: '.highlighted', style: { 'background-color': '#000', 'line-color': '#000', 'width': 4, 'z-index': 999 } },
        { selector: '.dimmed',      style: { 'opacity': 0.08, 'z-index': 0 } }
      ],
      layout: {
        name: 'cose', animate: true, padding: 50, componentSpacing: 100,
        nodeRepulsion: () => 450000, edgeElasticity: () => 100,
        nestingFactor: 5, gravity: 80, numIter: 1000,
        initialTemp: 200, coolingFactor: 0.95, minTemp: 1.0
      }
    });

    cy.on('tap', 'node', (evt) => {
      if (!cyRef.current) return;
      const node = evt.target;
      const nodeData = node.data() as GraphNode;
      setSelectedNode(nodeData);
      cy.elements().removeClass('highlighted dimmed');
      const neighbors = node.neighborhood().add(node);
      cy.elements().difference(neighbors).addClass('dimmed');
      neighbors.addClass('highlighted');
    });

    cy.on('tap', (evt) => {
      if (!cyRef.current) return;
      if (evt.target === cy) { setSelectedNode(null); cy.elements().removeClass('highlighted dimmed'); }
    });

    cyRef.current = cy;
    return () => { if (cyRef.current) { cyRef.current.stop(); cyRef.current.destroy(); cyRef.current = null; } };
  }, [data]);

  useEffect(() => {
    if (!cyRef.current) return;
    const cy = cyRef.current;
    cy.elements().removeClass('hidden');
    if (activeFilters.length > 0) {
      const hiddenNodes = cy.nodes().filter(n => !activeFilters.includes(n.data('type')));
      hiddenNodes.addClass('hidden');
      hiddenNodes.connectedEdges().addClass('hidden');
    }
    if (searchTerm) {
      const matches = cy.nodes().filter(n => n.data('label').toLowerCase().includes(searchTerm.toLowerCase()));
      if (matches.length > 0) cy.animate({ center: { eles: matches }, zoom: 1.5, duration: 500 });
    }
  }, [searchTerm, activeFilters]);

  // Count edges by relationship type for the selected node
  const getNodeEdgeCounts = (nodeId: string) => {
    const counts: Record<string, number> = {};
    data.edges.forEach(e => {
      if (e.source === nodeId || e.target === nodeId) {
        counts[e.relationship] = (counts[e.relationship] || 0) + 1;
      }
    });
    return counts;
  };

  return (
    <div className="relative w-full h-full bg-[#F5F5F5] rounded-2xl overflow-hidden border border-black/5">
      <div ref={containerRef} className="w-full h-full" />

      <AnimatePresence>
        {selectedNode && (
          <motion.div
            initial={{ x: 400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 400, opacity: 0 }}
            className="absolute right-4 top-4 bottom-4 w-80 bg-white/90 backdrop-blur-xl border border-black/10 rounded-2xl shadow-2xl p-6 overflow-y-auto z-50"
          >
            <div className="flex justify-between items-start mb-6">
              <div>
                <span className="text-[10px] font-mono uppercase opacity-50 px-2 py-0.5 bg-black/5 rounded">
                  {selectedNode.type}
                </span>
                <h2 className="text-2xl font-bold tracking-tight mt-1">{selectedNode.label}</h2>
              </div>
              <button onClick={() => setSelectedNode(null)} className="p-1 hover:bg-black/5 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedNode.type === 'lead' && (
              <div className="space-y-6">
                <div className="p-4 bg-black text-white rounded-xl">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                    <span className="text-[10px] font-mono uppercase opacity-70">Lead Score</span>
                  </div>
                  <div className="text-4xl font-bold">
                    {((selectedNode.metadata.score ?? 0) * 100).toFixed(0)}%
                  </div>
                  <div className="mt-2 h-1 w-full bg-white/20 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400" style={{ width: `${(selectedNode.metadata.score ?? 0) * 100}%` }} />
                  </div>
                </div>

                {/* Relationship summary */}
                <div className="space-y-2">
                  <h3 className="text-[10px] font-mono uppercase font-bold border-b border-black/10 pb-1">Connections</h3>
                  {Object.entries(getNodeEdgeCounts(selectedNode.id)).map(([rel, count]) => (
                    <div key={rel} className="flex justify-between items-center py-1">
                      <span className="text-[10px] font-mono opacity-50 uppercase">{rel.replace('_', ' ')}</span>
                      <span className="text-[11px] font-bold">{count}</span>
                    </div>
                  ))}
                  {Object.keys(getNodeEdgeCounts(selectedNode.id)).length === 0 && (
                    <p className="text-[10px] opacity-40 font-mono">No connections yet</p>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-[10px] font-mono uppercase font-bold border-b border-black/10 pb-1">Profile</h3>
                  {selectedNode.metadata.status && (
                    <div className="flex justify-between"><span className="text-[10px] font-mono opacity-50 uppercase">Status</span><span className="text-[11px] font-bold capitalize">{selectedNode.metadata.status}</span></div>
                  )}
                  {selectedNode.metadata.industry && (
                    <div className="flex justify-between"><span className="text-[10px] font-mono opacity-50 uppercase">Industry</span><span className="text-[11px] font-bold">{selectedNode.metadata.industry}</span></div>
                  )}
                  {selectedNode.metadata.assignedRep && (
                    <div className="flex justify-between"><span className="text-[10px] font-mono opacity-50 uppercase">Rep</span><span className="text-[11px] font-bold">{selectedNode.metadata.assignedRep}</span></div>
                  )}
                </div>

                <div className="flex items-start gap-3">
                  <Users className="w-4 h-4 mt-1 opacity-40 shrink-0" />
                  <div>
                    <p className="text-[11px] font-bold">Network Position</p>
                    <p className="text-[10px] opacity-60">Colleague and referral edges enable GNN message passing between co-workers and referred leads.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Share2 className="w-4 h-4 mt-1 opacity-40 shrink-0" />
                  <div>
                    <p className="text-[11px] font-bold">Referral Strength</p>
                    <p className="text-[10px] opacity-60">Referred edges carry a 0–1 strength weight used in Phase 4 GNN feature propagation.</p>
                  </div>
                </div>

                <button className="w-full py-3 bg-black/5 hover:bg-black/10 rounded-xl flex items-center justify-center gap-2 text-[11px] font-mono uppercase transition-colors">
                  <ExternalLink className="w-4 h-4" />
                  View Full Profile
                </button>
              </div>
            )}

            {selectedNode.type !== 'lead' && (
              <div className="space-y-4">
                <h3 className="text-[10px] font-mono uppercase font-bold border-b border-black/10 pb-1">Metadata</h3>
                <div className="grid grid-cols-1 gap-3">
                  {Object.entries(selectedNode.metadata).map(([key, value]) => (
                    <div key={key} className="flex justify-between items-center py-1 border-b border-black/5">
                      <span className="text-[10px] font-mono uppercase opacity-50">{key}</span>
                      <span className="text-[11px] font-bold">{String(value)}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 mt-4">
                  <h3 className="text-[10px] font-mono uppercase font-bold border-b border-black/10 pb-1">Connections</h3>
                  {Object.entries(getNodeEdgeCounts(selectedNode.id)).map(([rel, count]) => (
                    <div key={rel} className="flex justify-between items-center py-1">
                      <span className="text-[10px] font-mono opacity-50 uppercase">{rel.replace('_', ' ')}</span>
                      <span className="text-[11px] font-bold">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LeadGraph;
