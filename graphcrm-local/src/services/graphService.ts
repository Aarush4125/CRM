export interface GraphNode {
  id: string;
  type: 'lead' | 'company' | 'campaign' | 'event';
  label: string;
  metadata: {
    score?: number;
    industry?: string;
    size?: number | string;
    revenue?: string | number;
    type?: string;
    engagement?: number;
    attendance?: number;
    status?: string;
    assignedRep?: string;
    [key: string]: any;
  };
}

export interface GraphEdge {
  source: string;
  target: string;
  relationship: 'works_at' | 'attended' | 'interacted_with' | 'referred' | 'colleague_of';
  strength?: number;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export const fetchGraphData = async (): Promise<GraphData> => {
  try {
    const res = await fetch('http://localhost:3001/api/graph');
    const json = await res.json();
    if (json.ok) return json.data;
  } catch (e) {
    console.warn('Could not fetch graph data from API, using mock data');
  }

  // Fallback mock data
  return {
    nodes: [
      { id: 'l1', type: 'lead', label: 'Alex Rivera', metadata: { score: 0.85, industry: 'Tech' } },
      { id: 'l2', type: 'lead', label: 'Jordan Smith', metadata: { score: 0.42, industry: 'Finance' } },
      { id: 'l3', type: 'lead', label: 'Casey Chen', metadata: { score: 0.91, industry: 'Tech' } },
      { id: 'c1', type: 'company', label: 'TechCorp', metadata: { size: 500, revenue: '$50M' } },
      { id: 'c2', type: 'company', label: 'FinSolutions', metadata: { size: 200, revenue: '$20M' } },
    ],
    edges: [
      { source: 'l1', target: 'c1', relationship: 'works_at' },
      { source: 'l3', target: 'c1', relationship: 'works_at' },
      { source: 'l2', target: 'c2', relationship: 'works_at' },
      { source: 'l1', target: 'l3', relationship: 'colleague_of' },
      { source: 'l1', target: 'l2', relationship: 'referred', strength: 0.8 },
    ]
  };
};
