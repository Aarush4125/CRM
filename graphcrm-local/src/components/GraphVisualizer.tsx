import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { Lead, Company, Relationship, Campaign } from '../lib/crm-simulation';

interface GraphVisualizerProps {
  data: {
    leads: Lead[];
    companies: Company[];
    relationships: Relationship[];
    campaigns: Campaign[];
  };
}

const GraphVisualizer: React.FC<GraphVisualizerProps> = ({ data }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || !data) return;

    const width = 800;
    const height = 600;

    // Clear previous render
    d3.select(svgRef.current).selectAll('*').remove();

    const svg = d3.select(svgRef.current)
      .attr('viewBox', [0, 0, width, height])
      .attr('style', 'max-width: 100%; height: auto;');

    // Prepare nodes
    const nodes: any[] = [
      ...data.companies.map(c => ({ id: c.id, type: 'company', label: c.name })),
      ...data.leads.map(l => ({ id: l.id, type: 'lead', label: l.name, converted: l.converted })),
      ...data.campaigns.map(camp => ({ id: camp.id, type: 'campaign', label: camp.name })),
    ];

    // Prepare links — only include edges where both source + target exist in nodes
    const nodeIds = new Set(nodes.map(n => n.id));
    const links: any[] = data.relationships
      .filter(r => nodeIds.has(r.source) && nodeIds.has(r.target))
      .map(r => ({ source: r.source, target: r.target, type: r.type }));

    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(links).id((d: any) => d.id).distance(50))
      .force('charge', d3.forceManyBody().strength(-30))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(15));

    const link = svg.append('g')
      .attr('stroke', '#999')
      .attr('stroke-opacity', 0.4)
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke-width', (d: any) => d.type === 'works_at' ? 2 : 1)
      .attr('stroke-dasharray', (d: any) => d.type === 'colleague_of' ? '4 2' : 'none');

    const node = svg.append('g')
      .selectAll('circle')
      .data(nodes)
      .join('circle')
      .attr('r', (d: any) => d.type === 'company' ? 8 : 5)
      .attr('fill', (d: any) => {
        if (d.type === 'company') return '#3b82f6';
        if (d.type === 'campaign') return '#10b981';
        return d.converted ? '#ef4444' : '#6b7280';
      })
      .call(drag(simulation) as any);

    node.append('title')
      .text((d: any) => `${d.label} (${d.type})`);

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node
        .attr('cx', (d: any) => d.x)
        .attr('cy', (d: any) => d.y);
    });

    function drag(sim: d3.Simulation<any, any>) {
      function dragstarted(event: any) {
        if (!event.active) sim.alphaTarget(0.3).restart();
        event.subject.fx = event.subject.x;
        event.subject.fy = event.subject.y;
      }
      function dragged(event: any) {
        event.subject.fx = event.x;
        event.subject.fy = event.y;
      }
      function dragended(event: any) {
        if (!event.active) sim.alphaTarget(0);
        event.subject.fx = null;
        event.subject.fy = null;
      }
      return d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended);
    }

    // ✅ Stop D3 simulation on unmount so RAF loop doesn't keep ticking
    return () => {
      simulation.stop();
    };
  }, [data]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-black/5 overflow-hidden">
      <div className="p-4 border-b border-black/5 flex justify-between items-center">
        <h3 className="font-medium text-sm text-zinc-900">Ecosystem Visualization</h3>
        <div className="flex gap-4 text-[10px] uppercase tracking-wider font-semibold text-zinc-400">
          <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Company</div>
          <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Campaign</div>
          <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500"></span> Converted</div>
          <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-zinc-500"></span> Lead</div>
        </div>
      </div>
      <svg ref={svgRef} className="w-full h-[500px]"></svg>
    </div>
  );
};

export default GraphVisualizer;
