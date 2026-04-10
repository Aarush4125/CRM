import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta

def generate_leads(companies_df, num_leads=5000):
    departments = ['Engineering', 'Marketing', 'Sales', 'Product', 'Finance', 'HR', 'Operations']
    seniority_levels = ['Junior', 'Mid-Level', 'Senior', 'Director', 'VP', 'C-Level']
    lead_sources = ['LinkedIn', 'Inbound', 'Referral', 'Webinar', 'Cold Outreach', 'Conference']
    
    # Weights for seniority to make it realistic (more juniors than VPs)
    seniority_weights = [0.4, 0.3, 0.15, 0.08, 0.05, 0.02]
    
    # Distribute leads across companies based on company size
    # We use company_size as a weight for lead distribution
    company_ids = companies_df['company_id'].values
    company_sizes = companies_df['company_size'].values
    company_probs = company_sizes / company_sizes.sum()
    
    lead_data = []
    
    for i in range(num_leads):
        # Assign to a company
        company_idx = np.random.choice(len(company_ids), p=company_probs)
        company = companies_df.iloc[company_idx]
        
        seniority = np.random.choice(seniority_levels, p=seniority_weights)
        dept = random.choice(departments)
        
        # Engagement score is influenced by the company's base interest
        # Plus a personal modifier
        personal_interest = random.uniform(-0.1, 0.3)
        initial_engagement = min(1.0, max(0.0, company['base_interest_score'] + personal_interest))
        
        # Create a realistic creation date within the last year
        days_ago = random.randint(0, 365)
        created_at = datetime.now() - timedelta(days=days_ago)
        
        lead_data.append({
            'lead_id': i,
            'name': f"Lead_Name_{i}",
            'email': f"lead_{i}@company_{company['company_id']}.com",
            'job_title': f"{seniority} {dept} Manager" if seniority not in ['Junior', 'Mid-Level'] else f"{seniority} {dept} Associate",
            'department': dept,
            'company_id': company['company_id'],
            'seniority_level': seniority,
            'lead_source': random.choice(lead_sources),
            'engagement_score': initial_engagement,
            'created_at': created_at.strftime('%Y-%m-%d %H:%M:%S'),
            'personal_interest_modifier': personal_interest # Hidden variable for simulation
        })
    
    df = pd.DataFrame(lead_data)
    return df

if __name__ == "__main__":
    # Mock companies for standalone testing
    from generate_companies import generate_companies
    c_df = generate_companies(100)
    leads_df = generate_leads(c_df, 1000)
    leads_df.to_csv('leads.csv', index=False)
    print(f"Generated {len(leads_df)} leads across {len(c_df)} companies.")
