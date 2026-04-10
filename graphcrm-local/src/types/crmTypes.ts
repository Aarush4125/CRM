export type DealStage = 
  | 'New Lead' 
  | 'Qualified' 
  | 'Demo Scheduled' 
  | 'Proposal Sent' 
  | 'Negotiation' 
  | 'Closed Won' 
  | 'Closed Lost';

export type ActivityType = 
  | 'email' 
  | 'call' 
  | 'meeting' 
  | 'webinar' 
  | 'demo' 
  | 'download';

export type AutomationTrigger = 
  | 'lead_created' 
  | 'lead_score_changed' 
  | 'activity_logged' 
  | 'deal_stage_changed';

export type AutomationActionType = 
  | 'create_task' 
  | 'send_email' 
  | 'assign_sales_rep' 
  | 'move_pipeline_stage'
  | 'update_lead_status';

export type LeadStatus = 
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'nurture'
  | 'lost';

export interface Lead {
  id: string;
  name: string;
  email: string;
  company: string;
  title: string;
  industry: string;
  phone?: string;
  leadSource: string;
  createdAt: any;
  updatedAt?: any;
  leadScore: number;
  status: LeadStatus | string;
  accountId?: string;
  assignedRep?: string;
  embedding?: number[];
  tags?: string[];
}

export interface Account {
  id: string;
  companyName: string;
  industry: string;
  companySize: string;
  location: string;
  revenueEstimate: number;
  website?: string;
  createdAt?: any;
}

export interface Contact {
  id: string;
  name: string;
  email: string;
  accountId: string;
  title: string;
  phone?: string;
}

export interface Deal {
  id: string;
  accountId: string;
  leadId?: string;
  title?: string;
  value: number;
  stage: DealStage;
  probability: number;
  createdAt: any;
  closeDate: any;
}

export interface Activity {
  id: string;
  leadId: string;
  type: ActivityType;
  timestamp: any;
  notes?: string;
}

export interface Task {
  id: string;
  leadId: string;
  taskType: string;
  description?: string;
  dueDate: any;
  status: 'pending' | 'completed';
  createdBy?: string;
  automationRuleId?: string;
  createdAt?: any;
}

export interface Note {
  id: string;
  leadId: string;
  content: string;
  createdAt: any;
  createdBy?: string;
}

export interface Campaign {
  id: string;
  name: string;
  type: string;
  status: 'active' | 'paused' | 'completed';
}

export interface AutomationRule {
  id: string;
  name: string;
  trigger: {
    type: string;
    conditions: any;
  };
  action: {
    type: string;
    payload: any;
  };
  isActive: boolean;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  leadId?: string;
  read: boolean;
  createdAt: any;
}
