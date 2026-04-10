export interface Lead {
  id: string;
  name: string;
  email: string;
  companyId?: string;
  jobTitle?: string;
  status: 'new' | 'contacted' | 'qualified' | 'lost' | 'converted';
  score: number;
  embedding?: number[];
  createdAt: any;
  lastInteractionAt?: any;
}

export interface Company {
  id: string;
  name: string;
  industry?: string;
  size?: string;
  website?: string;
}

export interface Campaign {
  id: string;
  name: string;
  type: 'email' | 'webinar' | 'ads' | 'social';
  status: 'active' | 'paused' | 'completed';
}

export interface Interaction {
  id: string;
  leadId: string;
  targetId: string;
  targetType: 'campaign' | 'event' | 'product';
  type: string;
  timestamp: any;
}
