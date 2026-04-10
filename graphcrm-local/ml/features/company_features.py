import pandas as pd
import torch

def engineer_company_features(companies_df):
    """
    Engineers features for Company nodes.
    """
    # 1. Size Bucketization
    # 0: Small (<50), 1: Medium (50-500), 2: Large (>500)
    companies_df['size_bucket'] = pd.cut(
        companies_df['size'], 
        bins=[0, 50, 500, float('inf')], 
        labels=[0, 1, 2]
    ).astype(int)

    # 2. Revenue Normalization (Log scale for high variance)
    import numpy as np
    companies_df['log_revenue'] = np.log1p(companies_df['revenue'])
    max_rev = companies_df['log_revenue'].max()
    if max_rev > 0:
        companies_df['log_revenue'] = companies_df['log_revenue'] / max_rev

    # Final Set: [size_bucket, industry_idx, log_revenue]
    selected_cols = ['size_bucket', 'industry_idx', 'log_revenue']
    return torch.tensor(companies_df[selected_cols].values, dtype=torch.float)
