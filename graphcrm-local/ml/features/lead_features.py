import pandas as pd
import numpy as np
import torch

def engineer_lead_features(leads_df, activities_df, current_time=None):
    """
    Engineers realistic CRM features for Lead nodes.
    Includes temporal features like 'time_since_last_activity'.
    """
    if current_time is None:
        current_time = pd.Timestamp.now()

    # 1. Temporal Features: Time since last activity
    # Assuming activities_df has 'lead_id' and 'timestamp'
    last_activity = activities_df.groupby('lead_id')['timestamp'].max().reset_index()
    last_activity['time_since_last_act'] = (current_time - last_activity['timestamp']).dt.days
    
    # 2. Activity Counts (Last 7 and 30 days)
    act_7d = activities_df[activities_df['timestamp'] > (current_time - pd.Timedelta(days=7))]
    act_7d_count = act_7d.groupby('lead_id').size().rename('act_count_7d')
    
    act_30d = activities_df[activities_df['timestamp'] > (current_time - pd.Timedelta(days=30))]
    act_30d_count = act_30d.groupby('lead_id').size().rename('act_count_30d')

    # 3. Merge features back to leads_df
    features = leads_df.merge(last_activity[['lead_id', 'time_since_last_act']], left_on='id', right_on='lead_id', how='left')
    features = features.merge(act_7d_count, left_on='id', right_index=True, how='left')
    features = features.merge(act_30d_count, left_on='id', right_index=True, how='left')

    # Fill NaNs for leads with no activity
    features['time_since_last_act'] = features['time_since_last_act'].fillna(365) # Default to 1 year
    features['act_count_7d'] = features['act_count_7d'].fillna(0)
    features['act_count_30d'] = features['act_count_30d'].fillna(0)

    # 4. Select and Normalize Final Feature Set
    # [job_title_idx, industry_idx, engagement_score, email_open_rate, act_count_7d, act_count_30d, time_since_last_act]
    selected_cols = [
        'job_title_idx', 'industry_idx', 'engagement_score', 
        'email_open_rate', 'act_count_7d', 'act_count_30d', 'time_since_last_act'
    ]
    
    # Simple Min-Max scaling for continuous features
    for col in ['engagement_score', 'email_open_rate', 'act_count_7d', 'act_count_30d', 'time_since_last_act']:
        max_val = features[col].max()
        min_val = features[col].min()
        if max_val > min_val:
            features[col] = (features[col] - min_val) / (max_val - min_val)

    return torch.tensor(features[selected_cols].values, dtype=torch.float)
