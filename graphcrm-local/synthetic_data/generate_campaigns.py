import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta

def generate_campaigns(num_campaigns=50):
    industries = ['SaaS', 'FinTech', 'HealthTech', 'E-commerce', 'Manufacturing', 'Cybersecurity', 'All']
    campaign_types = ['Email', 'Social Media', 'PPC', 'Content Marketing', 'Webinar Series', 'Direct Mail']
    
    campaign_data = []
    start_base = datetime.now() - timedelta(days=365)
    
    for i in range(num_campaigns):
        campaign_type = random.choice(campaign_types)
        target_industry = random.choice(industries)
        
        # Duration between 30 and 90 days
        duration = random.randint(30, 90)
        start_date = start_base + timedelta(days=random.randint(0, 270))
        end_date = start_date + timedelta(days=duration)
        
        # Budget correlates with type
        if campaign_type in ['PPC', 'Social Media']:
            budget = random.randint(5000, 50000)
        else:
            budget = random.randint(1000, 15000)

        campaign_data.append({
            'campaign_id': i,
            'campaign_name': f"Campaign_{campaign_type}_{i}",
            'campaign_type': campaign_type,
            'target_industry': target_industry,
            'budget': budget,
            'start_date': start_date.strftime('%Y-%m-%d'),
            'end_date': end_date.strftime('%Y-%m-%d'),
            'effectiveness_modifier': random.uniform(0.5, 1.5) # Hidden variable for simulation
        })
    
    df = pd.DataFrame(campaign_data)
    return df

if __name__ == "__main__":
    campaigns_df = generate_campaigns()
    campaigns_df.to_csv('campaigns.csv', index=False)
    print(f"Generated {len(campaigns_df)} campaigns.")
