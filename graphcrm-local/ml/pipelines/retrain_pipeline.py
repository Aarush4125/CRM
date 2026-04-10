import torch
import torch.nn.functional as F
from sklearn.metrics import roc_auc_score
from ml.data_loader import generate_synthetic_crm_data
from ml.graph_builder import build_hetero_graph
from ml.model.gnn_model import get_model # We'll create this in the next step
from ml.model.registry import register_model

def run_retraining_pipeline():
    print("🚀 Starting Automated Retraining Pipeline...")
    
    # 1. Load Data
    print("📦 Loading CRM Data...")
    raw_data = generate_synthetic_crm_data()
    
    # 2. Build Graph
    print("🕸️ Building Heterogeneous Graph...")
    data = build_hetero_graph(raw_data)
    
    # 3. Split Data
    num_leads = data['lead'].x.size(0)
    indices = torch.randperm(num_leads)
    train_idx = indices[:int(0.8 * num_leads)]
    val_idx = indices[int(0.8 * num_leads):]
    
    # 4. Initialize Model
    print("🧠 Initializing GNN Model...")
    model = get_model(data)
    optimizer = torch.optim.Adam(model.parameters(), lr=0.01)
    
    # 5. Training Loop (Simplified for pipeline)
    print("🔥 Training...")
    best_auc = 0
    for epoch in range(1, 51):
        model.train()
        optimizer.zero_grad()
        out = model(data.x_dict, data.edge_index_dict).squeeze()
        loss = F.binary_cross_entropy_with_logits(out[train_idx], data['lead'].y[train_idx])
        loss.backward()
        optimizer.step()
        
        # Validation
        model.eval()
        with torch.no_grad():
            preds = torch.sigmoid(out[val_idx]).cpu().numpy()
            labels = data['lead'].y[val_idx].cpu().numpy()
            auc = roc_auc_score(labels, preds)
            if auc > best_auc:
                best_auc = auc
    
    # 6. Register Model
    print(f"✅ Training Complete. Best Val AUC: {best_auc:.4f}")
    metrics = {"roc_auc": best_auc}
    dataset_info = {"num_leads": num_leads, "num_edges": sum(e.size(1) for e in data.edge_index_dict.values())}
    
    version = register_model(model, metrics, dataset_info)
    print(f"📦 Model registered as version: {version}")
    
    return version

if __name__ == "__main__":
    run_retraining_pipeline()
