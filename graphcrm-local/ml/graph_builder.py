import torch
from torch_geometric.data import HeteroData
from ml.features.lead_features import engineer_lead_features
from ml.features.company_features import engineer_company_features
from ml.features.campaign_features import engineer_campaign_features
from sklearn.preprocessing import StandardScaler
import numpy as np

def build_hetero_graph(data_dict):
    """
    Constructs a HeteroData object from dataframes using engineered features.
    Includes feature normalization (Point 12).
    """
    data = HeteroData()
    
    # --- Node Features (Using Engineering Layer) ---
    
    # Lead features
    lead_x = engineer_lead_features(data_dict['leads'], data_dict['activities'])
    # Normalize lead features
    scaler = StandardScaler()
    lead_x_norm = torch.tensor(scaler.fit_transform(lead_x.numpy()), dtype=torch.float)
    data['lead'].x = lead_x_norm
    data['lead'].y = torch.tensor(data_dict['leads']['converted'].values, dtype=torch.float)
    
    # Company features
    comp_x = engineer_company_features(data_dict['companies'])
    scaler = StandardScaler()
    comp_x_norm = torch.tensor(scaler.fit_transform(comp_x.numpy()), dtype=torch.float)
    data['company'].x = comp_x_norm
    
    # Campaign features
    camp_x = engineer_campaign_features(data_dict['campaigns'])
    scaler = StandardScaler()
    camp_x_norm = torch.tensor(scaler.fit_transform(camp_x.numpy()), dtype=torch.float)
    data['campaign'].x = camp_x_norm
    
    # Event features: [type_idx, attendance_count]
    event_features = torch.tensor(data_dict['events'].drop(['id'], axis=1).values, dtype=torch.float)
    data['event'].x = event_features

    # SalesRep features: [experience_years, performance_score]
    rep_features = torch.tensor(data_dict['sales_reps'].drop(['id'], axis=1).values, dtype=torch.float)
    data['sales_rep'].x = rep_features

    # Asset features: [asset_type_idx]
    asset_features = torch.tensor(data_dict['assets'].drop(['id'], axis=1).values, dtype=torch.float)
    data['asset'].x = asset_features
    
    # --- Edge Indices ---
    
    # works_at (lead -> company)
    data['lead', 'works_at', 'company'].edge_index = torch.tensor(
        data_dict['works_at'][['lead_id', 'company_id']].values.T, dtype=torch.long
    )
    
    # interacted_with (lead -> campaign)
    data['lead', 'interacted_with', 'campaign'].edge_index = torch.tensor(
        data_dict['interacted_with'][['lead_id', 'campaign_id']].values.T, dtype=torch.long
    )
    
    # attended (lead -> event)
    data['lead', 'attended', 'event'].edge_index = torch.tensor(
        data_dict['attended'][['lead_id', 'event_id']].values.T, dtype=torch.long
    )

    # assigned_to (lead -> sales_rep)
    data['lead', 'assigned_to', 'sales_rep'].edge_index = torch.tensor(
        data_dict['assigned_to'][['lead_id', 'rep_id']].values.T, dtype=torch.long
    )

    # downloaded (lead -> asset)
    data['lead', 'downloaded', 'asset'].edge_index = torch.tensor(
        data_dict['downloaded'][['lead_id', 'asset_id']].values.T, dtype=torch.long
    )
    
    # referred (lead -> referred -> lead)
    data['lead', 'referred', 'lead'].edge_index = torch.tensor(
        data_dict['referred'][['source_id', 'target_id']].values.T, dtype=torch.long
    )
    
    # colleague_of (lead -> colleague -> lead)
    colleague_edges = data_dict['works_at'].merge(data_dict['works_at'], on='company_id')
    colleague_edges = colleague_edges[colleague_edges['lead_id_x'] != colleague_edges['lead_id_y']]
    data['lead', 'colleague_of', 'lead'].edge_index = torch.tensor(
        colleague_edges[['lead_id_x', 'lead_id_y']].values.T, dtype=torch.long
    )
    
    return data
