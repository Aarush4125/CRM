import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta

def generate_activities(leads_df, relationships_df, campaigns_df):
    activity_types = {
        'email_open': {'weight': 0.5, 'intent_boost': 0.01},
        'email_click': {'weight': 0.3, 'intent_boost': 0.05},
        'whitepaper_download': {'weight': 0.1, 'intent_boost': 0.15},
        'webinar_attendance': {'weight': 0.07, 'intent_boost': 0.25},
        'demo_request': {'weight': 0.03, 'intent_boost': 0.50}
    }
    
    activities = []
    
    # Get campaign interactions to tie activities to specific campaigns
    interactions = relationships_df[relationships_df['relationship_type'] == 'interacted_with']
    
    for _, lead in leads_df.iterrows():
        lead_id = lead['lead_id']
        lead_created_at = datetime.strptime(lead['created_at'], '%Y-%m-%d %H:%M:%S')
        
        # Determine how active this lead is based on their latent interest
        # Higher engagement score = more activities
        base_activity_count = int(lead['engagement_score'] * 20) + random.randint(1, 5)
        
        # Get campaigns this lead interacted with
        lead_campaign_ids = interactions[interactions['source_id'] == f"lead_{lead_id}"]['target_id'].values
        lead_campaign_ids = [int(cid.split('_')[1]) for cid in lead_campaign_ids]
        
        for _ in range(base_activity_count):
            # Pick a random activity type based on weights
            act_type = np.random.choice(list(activity_types.keys()), p=[v['weight'] for v in activity_types.values()])
            
            # Pick a campaign if available, otherwise it's a general activity
            campaign_id = random.choice(lead_campaign_ids) if lead_campaign_ids else None
            
            # Generate a timestamp after the lead was created
            days_offset = random.randint(0, (datetime.now() - lead_created_at).days)
            act_timestamp = lead_created_at + timedelta(days=days_offset, hours=random.randint(0, 23))
            
            activities.append({
                'activity_id': len(activities),
                'lead_id': lead_id,
                'activity_type': act_type,
                'campaign_id': campaign_id,
                'timestamp': act_timestamp.strftime('%Y-%m-%d %H:%M:%S'),
                'intent_value': activity_types[act_type]['intent_boost']
            })
            
    return pd.DataFrame(activities)

if __name__ == "__main__":
    # Standalone testing would require mock data
    pass
