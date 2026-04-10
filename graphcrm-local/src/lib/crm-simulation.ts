import { v4 as uuidv4 } from 'uuid';

export interface Company {
  id: string;
  name: string;
  industry: string;
  size: number;
}

export interface Lead {
  id: string;
  name: string;
  companyId: string;
  seniority: 'Junior' | 'Senior' | 'Director' | 'VP' | 'C-Level';
  department: 'Engineering' | 'Sales' | 'Marketing' | 'Finance' | 'HR';
  engagementScore: number;
  converted: boolean;
  baseProb: number;
}

export interface Relationship {
  source: string;
  target: string;
  type: 'works_at' | 'colleague_of' | 'referred' | 'interacted_with' | 'attended';
}

export interface Campaign {
  id: string;
  name: string;
  type: 'Email' | 'Social' | 'Search' | 'Webinar';
  targetIndustry: string;
}

export class CRMSimulator {
  companies: Company[] = [];
  leads: Lead[] = [];
  relationships: Relationship[] = [];
  campaigns: Campaign[] = [];

  private industries = ['Tech', 'Finance', 'Healthcare', 'Retail', 'Manufacturing'];
  private departments = ['Engineering', 'Sales', 'Marketing', 'Finance', 'HR'] as const;
  private seniorities = ['Junior', 'Senior', 'Director', 'VP', 'C-Level'] as const;

  generate(numCompanies = 20, numLeads = 150) {
    this.companies = [];
    this.leads = [];
    this.relationships = [];
    this.campaigns = [];

    // 1. Generate Companies
    for (let i = 0; i < numCompanies; i++) {
      this.companies.push({
        id: `comp_${i}`,
        name: `Corp ${i}`,
        industry: this.industries[Math.floor(Math.random() * this.industries.length)],
        size: Math.floor(Math.random() * 5000) + 100,
      });
    }

    // 2. Generate Campaigns
    const campaignTypes = ['Email', 'Social', 'Search', 'Webinar'] as const;
    for (let i = 0; i < 10; i++) {
      this.campaigns.push({
        id: `camp_${i}`,
        name: `Campaign ${i}`,
        type: campaignTypes[Math.floor(Math.random() * campaignTypes.length)],
        targetIndustry: Math.random() > 0.3 ? this.industries[Math.floor(Math.random() * this.industries.length)] : 'All',
      });
    }

    // 3. Generate Leads
    for (let i = 0; i < numLeads; i++) {
      const company = this.companies[Math.floor(Math.random() * this.companies.length)];
      const engagementScore = Math.random();
      
      const lead: Lead = {
        id: `lead_${i}`,
        name: `Lead ${i}`,
        companyId: company.id,
        seniority: this.seniorities[Math.floor(Math.random() * this.seniorities.length)],
        department: this.departments[Math.floor(Math.random() * this.departments.length)],
        engagementScore,
        baseProb: engagementScore * 0.3,
        converted: false,
      };

      this.leads.push(lead);

      // Relationship: works_at
      this.relationships.push({ source: lead.id, target: company.id, type: 'works_at' });

      // Relationship: interacted_with (Marketing)
      const numInteractions = Math.floor(Math.random() * 3) + 1;
      for (let j = 0; j < numInteractions; j++) {
        const camp = this.campaigns[Math.floor(Math.random() * this.campaigns.length)];
        this.relationships.push({ source: lead.id, target: camp.id, type: 'interacted_with' });
      }
    }

    // 4. Generate Peer Relationships (colleague_of)
    this.companies.forEach(comp => {
      const companyLeads = this.leads.filter(l => l.companyId === comp.id);
      if (companyLeads.length > 1) {
        companyLeads.forEach(l1 => {
          const numColleagues = Math.floor(Math.random() * 2) + 1;
          for (let j = 0; j < numColleagues; j++) {
            const l2 = companyLeads[Math.floor(Math.random() * companyLeads.length)];
            if (l1.id !== l2.id) {
              this.relationships.push({ source: l1.id, target: l2.id, type: 'colleague_of' });
            }
          }
        });
      }
    });

    // 5. Simulate Conversions with Propagation
    // Initial conversions
    this.leads.forEach(l => {
      if (Math.random() < l.baseProb) {
        l.converted = true;
      }
    });

    // Propagation (Colleague influence)
    for (let iter = 0; iter < 2; iter++) {
      this.relationships.filter(r => r.type === 'colleague_of').forEach(rel => {
        const source = this.leads.find(l => l.id === rel.source);
        const target = this.leads.find(l => l.id === rel.target);
        if (source?.converted && target && !target.converted) {
          if (Math.random() < 0.25) {
            target.converted = true;
          }
        }
      });
    }

    return {
      companies: this.companies,
      leads: this.leads,
      relationships: this.relationships,
      campaigns: this.campaigns,
    };
  }
}
