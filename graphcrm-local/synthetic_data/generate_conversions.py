import pandas as pd
import numpy as np
import random

def generate_conversions(leads_df, activities_df, relationships_df, companies_df, events_df, reps_df):
    # 1. Calculate base conversion probability for each lead
    # Factors: Engagement score, Activity intent, Event attendance
    
    # Aggregate activity intent per lead
    activity_intent = activities_df.groupby('lead_id')['intent_value'].sum().to_dict()
    
    # Identify event attendees
    event_attendees = relationships_df[relationships_df['relationship_type'] == 'attended']['source_id'].values
    event_attendees = [int(sid.split('_')[1]) for sid in event_attendees]
    
    # Identify referrals
    referrals = relationships_df[relationships_df['relationship_type'] == 'referred']['target_id'].values
    referrals = [int(sid.split('_')[1]) for sid in referrals]
    
    conversions = []
    
    # First pass: Calculate individual probabilities
    for _, lead in leads_df.iterrows():
        lead_id = lead['lead_id']
        
        # Base prob from initial engagement
        prob = lead['engagement_score'] * 0.2
        
        # Boost from activities
        prob += activity_intent.get(lead_id, 0) * 0.1
        
        # Boost from event attendance
        if lead_id in event_attendees:
            prob += 0.3
            
        # Boost from being a referral
        if lead_id in referrals:
            prob += 0.15
            
        # Sales Rep influence
        rep_rel = relationships_df[(relationships_df['source_id'] == f"lead_{lead_id}") & 
                                  (relationships_df['relationship_type'] == 'assigned_to')]
        if not rep_rel.empty:
            rep_id = int(rep_rel.iloc[0]['target_id'].split('_')[1])
            rep_skill = reps_df[reps_df['rep_id'] == rep_id].iloc[0]['closing_skill_modifier']
            prob *= rep_skill

        # Cap probability
        prob = min(0.95, max(0.01, prob))
        
        # Initial conversion (we'll do a second pass for colleague influence)
        converted = 1 if random.random() < prob else 0
        
        conversions.append({
            'lead_id': lead_id,
            'base_prob': prob,
            'converted': converted
        })
    
    conv_df = pd.DataFrame(conversions)
    
    # 2. Second Pass: Influence Propagation (Colleague Effect)
    # If a colleague converted, increase probability for others in the same company
    colleague_rels = relationships_df[relationships_df['relationship_type'] == 'colleague_of']
    
    for _ in range(2): # Two iterations of propagation
        for _, rel in colleague_rels.iterrows():
            source_id = int(rel['source_id'].split('_')[1])
            target_id = int(rel['target_id'].split('_')[1])
            
            # If source converted, target gets a boost
            if conv_df.loc[conv_df['lead_id'] == source_id, 'converted'].values[0] == 1:
                if conv_df.loc[conv_df['lead_id'] == target_id, 'converted'].values[0] == 0:
                    # 20% chance to flip to converted due to colleague influence
                    if random.random() < 0.2:
                        conv_df.loc[conv_df['lead_id'] == target_id, 'converted'] = 1
                        
    return conv_df

if __name__ == "__main__":
    pass
