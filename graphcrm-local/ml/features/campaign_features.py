import pandas as pd
import torch

def engineer_campaign_features(campaigns_df):
    """
    Engineers features for Campaign nodes.
    """
    # [type_idx, engagement_rate]
    # In production, we might add 'historical_conversion_rate'
    selected_cols = ['type_idx', 'engagement_rate']
    
    # Ensure engagement_rate is 0-1
    campaigns_df['engagement_rate'] = campaigns_df['engagement_rate'].clip(0, 1)
    
    return torch.tensor(campaigns_df[selected_cols].values, dtype=torch.float)
