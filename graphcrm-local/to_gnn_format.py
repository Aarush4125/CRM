import pandas as pd
import torch
# Note: In a real environment, you would import HeteroData from torch_geometric.data
# Here we simulate the logic for feature encoding

def prepare_gnn_data():
    # Load data
    leads = pd.read_csv('data/leads.csv')
    companies = pd.read_csv('data/companies.csv')
    conversions = pd.read_csv('data/conversions.csv')
    edges = pd.read_csv('data/relationships.csv')
    
    # 1. Encode Node Features
    # Leads: Seniority, Department, Engagement
    lead_features = pd.get_dummies(leads[['seniority_level', 'department']])
    lead_features['engagement'] = leads['engagement_score']
    x_leads = torch.tensor(lead_features.values, dtype=torch.float)
    
    # Companies: Industry, Size
    company_features = pd.get_dummies(companies[['industry']])
    company_features['size'] = companies['company_size'] / companies['company_size'].max()
    x_companies = torch.tensor(company_features.values, dtype=torch.float)
    
    # 2. Encode Labels
    y_leads = torch.tensor(conversions['converted'].values, dtype=torch.long)
    
    # 3. Encode Edges (Mapping IDs to indices)
    lead_map = {f"lead_{id}": i for i, id in enumerate(leads['lead_id'])}
    company_map = {f"company_{id}": i for i, id in enumerate(companies['company_id'])}
    
    # Example: works_at edges
    works_at_edges = edges[edges['relationship_type'] == 'works_at']
    edge_index_works_at = torch.tensor([
        [lead_map[s] for s in works_at_edges['source_id']],
        [company_map[t] for t in works_at_edges['target_id']]
    ], dtype=torch.long)
    
    print("GNN Data Preparation Logic Ready.")
    print(f"Lead Feature Matrix Shape: {x_leads.shape}")
    print(f"Company Feature Matrix Shape: {x_companies.shape}")
    print(f"Works_At Edge Index Shape: {edge_index_works_at.shape}")
    
    return {
        'x_leads': x_leads,
        'x_companies': x_companies,
        'y_leads': y_leads,
        'edge_index_works_at': edge_index_works_at
    }

if __name__ == "__main__":
    # This requires the data to be generated first
    try:
        prepare_gnn_data()
    except Exception as e:
        print(f"Note: Run 'python generate_crm_ecosystem.py' first to generate data. Error: {e}")
