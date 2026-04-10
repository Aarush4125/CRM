import pandas as pd
import numpy as np
import torch

def generate_synthetic_crm_data(num_leads=1000, num_companies=100, num_campaigns=20, num_events=10, num_reps=10, num_assets=30):
    """
    Generates expanded synthetic CRM data with temporal timestamps.
    """
    np.random.seed(42)
    base_time = pd.Timestamp('2026-01-01')
    
    # --- Nodes ---
    companies = pd.DataFrame({
        'id': range(num_companies),
        'size': np.random.randint(10, 10000, num_companies),
        'industry_idx': np.random.randint(0, 10, num_companies),
        'revenue': np.random.rand(num_companies) * 1000000
    })

    # works_at (Lead -> Company) - Static
    # We generate this early to correlate lead industry with company industry
    lead_company_ids = np.random.randint(0, num_companies, num_leads)
    
    leads = pd.DataFrame({
        'id': range(num_leads),
        'job_title_idx': np.random.randint(0, 50, num_leads),
        'company_id': lead_company_ids,
        'engagement_score': np.random.rand(num_leads),
        'email_open_rate': np.random.rand(num_leads),
    })
    
    # Correlate lead industry with company industry
    leads['industry_idx'] = leads['company_id'].map(companies.set_index('id')['industry_idx'])
    
    # --- Conversion Label Logic (Point 1) ---
    # base_prob = 0.05
    # engagement_effect = leads['engagement_score'] * 0.3
    # email_effect = leads['email_open_rate'] * 0.2
    # seniority_effect (proxy from job_title_idx)
    seniority_effect = (leads['job_title_idx'] % 5) * 0.05 
    
    conversion_prob = 0.05 + (leads['engagement_score'] * 0.3) + (leads['email_open_rate'] * 0.2) + seniority_effect
    conversion_prob = np.clip(conversion_prob, 0, 1)
    leads['converted'] = np.random.binomial(1, conversion_prob)
    
    campaigns = pd.DataFrame({
        'id': range(num_campaigns),
        'type_idx': np.random.randint(0, 5, num_campaigns),
        'engagement_rate': np.random.rand(num_campaigns)
    })
    
    events = pd.DataFrame({
        'id': range(num_events),
        'type_idx': np.random.randint(0, 3, num_events),
        'attendance_count': np.random.randint(10, 500, num_events)
    })

    sales_reps = pd.DataFrame({
        'id': range(num_reps),
        'experience_years': np.random.randint(1, 15, num_reps),
        'performance_score': np.random.rand(num_reps)
    })

    assets = pd.DataFrame({
        'id': range(num_assets),
        'asset_type_idx': np.random.randint(0, 5, num_assets)
    })
    
    # --- Edges with Timestamps ---
    
    # works_at (Lead -> Company)
    works_at = pd.DataFrame({
        'lead_id': range(num_leads),
        'company_id': lead_company_ids
    })
    
    # interacted_with (Lead -> Campaign) - Temporal
    interacted_with = pd.DataFrame({
        'lead_id': np.random.randint(0, num_leads, num_leads * 2),
        'campaign_id': np.random.randint(0, num_campaigns, num_leads * 2),
        'timestamp': [base_time + pd.Timedelta(days=np.random.randint(0, 60)) for _ in range(num_leads * 2)]
    }).drop_duplicates(['lead_id', 'campaign_id'])
    
    # attended (Lead -> Event) - Temporal
    attended = pd.DataFrame({
        'lead_id': np.random.randint(0, num_leads, num_leads),
        'event_id': np.random.randint(0, num_events, num_leads),
        'timestamp': [base_time + pd.Timedelta(days=np.random.randint(0, 60)) for _ in range(num_leads)]
    }).drop_duplicates(['lead_id', 'event_id'])

    # assigned_to (Lead -> SalesRep) - Static/Recent
    assigned_to = pd.DataFrame({
        'lead_id': range(num_leads),
        'rep_id': np.random.randint(0, num_reps, num_leads)
    })

    # downloaded (Lead -> Asset) - Temporal
    downloaded = pd.DataFrame({
        'lead_id': np.random.randint(0, num_leads, num_leads * 3),
        'asset_id': np.random.randint(0, num_assets, num_leads * 3),
        'timestamp': [base_time + pd.Timedelta(days=np.random.randint(0, 60)) for _ in range(num_leads * 3)]
    }).drop_duplicates(['lead_id', 'asset_id'])
    
    # referred (Lead -> Lead)
    referred = pd.DataFrame({
        'source_id': np.random.randint(0, num_leads, 200),
        'target_id': np.random.randint(0, num_leads, 200)
    }).query('source_id != target_id')

    # Activities (Helper for feature engineering)
    activities = pd.concat([
        interacted_with[['lead_id', 'timestamp']].assign(type='campaign'),
        attended[['lead_id', 'timestamp']].assign(type='event'),
        downloaded[['lead_id', 'timestamp']].assign(type='download')
    ])
    
    data_dict = {
        'leads': leads,
        'companies': companies,
        'campaigns': campaigns,
        'events': events,
        'sales_reps': sales_reps,
        'assets': assets,
        'works_at': works_at,
        'interacted_with': interacted_with,
        'attended': attended,
        'assigned_to': assigned_to,
        'downloaded': downloaded,
        'referred': referred,
        'activities': activities
    }
    
    return data_dict

def save_synthetic_data(data_dict, output_dir='synthetic_data'):
    """
    Saves the synthetic dataframes to CSV files (Point 4).
    """
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
    
    for name, df in data_dict.items():
        if isinstance(df, pd.DataFrame):
            df.to_csv(os.path.join(output_dir, f'{name}.csv'), index=False)
    print(f"✅ Synthetic data saved to {output_dir}/")

def load_synthetic_data(input_dir='synthetic_data'):
    """
    Loads synthetic data from CSV files.
    """
    data_dict = {}
    for filename in os.listdir(input_dir):
        if filename.endswith('.csv'):
            name = filename.replace('.csv', '')
            data_dict[name] = pd.read_csv(os.path.join(input_dir, filename))
    return data_dict

if __name__ == "__main__":
    import os
    data = generate_synthetic_crm_data()
    save_synthetic_data(data)
    print(f"Generated {len(data['leads'])} leads and {len(data['works_at'])} employment edges.")
