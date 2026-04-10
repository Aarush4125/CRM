import pandas as pd
import numpy as np
import random

def generate_relationships(leads_df, companies_df, campaigns_df, events_df, reps_df):
    relationships = []
    
    # 1. Lead -> works_at -> Company (Already implicit in leads_df, but we make it explicit)
    for _, lead in leads_df.iterrows():
        relationships.append({
            'source_id': f"lead_{lead['lead_id']}",
            'target_id': f"company_{lead['company_id']}",
            'relationship_type': 'works_at'
        })
        
        # 2. Lead -> assigned_to -> SalesRep
        # Assign based on territory or randomly for simplicity here
        rep = reps_df.sample(1).iloc[0]
        relationships.append({
            'source_id': f"lead_{lead['lead_id']}",
            'target_id': f"rep_{rep['rep_id']}",
            'relationship_type': 'assigned_to'
        })

    # 3. Lead -> colleague_of -> Lead (Same Company)
    # We don't want a full clique (too many edges), so we link each lead to 2-5 colleagues
    for company_id in leads_df['company_id'].unique():
        company_leads = leads_df[leads_df['company_id'] == company_id]['lead_id'].values
        if len(company_leads) > 1:
            for lead_id in company_leads:
                num_colleagues = min(len(company_leads) - 1, random.randint(1, 4))
                colleagues = np.random.choice([l for l in company_leads if l != lead_id], num_colleagues, replace=False)
                for c_id in colleagues:
                    relationships.append({
                        'source_id': f"lead_{lead_id}",
                        'target_id': f"lead_{c_id}",
                        'relationship_type': 'colleague_of'
                    })

    # 4. Lead -> referred -> Lead
    # Simulating referral chains (approx 5% of leads are referrals)
    num_referrals = int(len(leads_df) * 0.05)
    referrers = leads_df.sample(num_referrals)
    for _, referrer in referrers.iterrows():
        # Referrals usually happen within the same company or industry
        potential_referees = leads_df[leads_df['lead_id'] != referrer['lead_id']]
        referee = potential_referees.sample(1).iloc[0]
        relationships.append({
            'source_id': f"lead_{referrer['lead_id']}",
            'target_id': f"lead_{referee['lead_id']}",
            'relationship_type': 'referred'
        })

    # 5. Lead -> interacted_with -> Campaign
    # Industry alignment simulation
    for _, lead in leads_df.iterrows():
        company = companies_df[companies_df['company_id'] == lead['company_id']].iloc[0]
        
        # Higher probability if industry matches
        relevant_campaigns = campaigns_df[
            (campaigns_df['target_industry'] == company['industry']) | 
            (campaigns_df['target_industry'] == 'All')
        ]
        
        # Each lead interacts with 1-3 campaigns
        num_interactions = random.randint(1, 3)
        selected_campaigns = relevant_campaigns.sample(min(len(relevant_campaigns), num_interactions))
        
        for _, camp in selected_campaigns.iterrows():
            relationships.append({
                'source_id': f"lead_{lead['lead_id']}",
                'target_id': f"campaign_{camp['campaign_id']}",
                'relationship_type': 'interacted_with'
            })

    # 6. Lead -> attended -> Event
    for _, lead in leads_df.iterrows():
        # 20% of leads attend an event
        if random.random() < 0.2:
            event = events_df.sample(1).iloc[0]
            relationships.append({
                'source_id': f"lead_{lead['lead_id']}",
                'target_id': f"event_{event['event_id']}",
                'relationship_type': 'attended'
            })

    return pd.DataFrame(relationships)

if __name__ == "__main__":
    # This would be called by the master script
    pass
