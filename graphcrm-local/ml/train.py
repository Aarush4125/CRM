import torch
import torch.nn.functional as F
from sklearn.metrics import roc_auc_score, average_precision_score, accuracy_score
from data_loader import generate_synthetic_crm_data
from graph_builder import build_hetero_graph
from model import get_model
import os

def train():
    # 0. Set Device (Point 8)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Using device: {device}")

    # 1. Load Data
    raw_data = generate_synthetic_crm_data()
    data = build_hetero_graph(raw_data)
    data = data.to(device)
    
    # 2. Split Data (Masking)
    # NOTE: This is a transductive setting (Point 5). 
    # Test nodes are part of the graph but their labels are hidden during training.
    num_leads = data['lead'].x.size(0)
    indices = torch.randperm(num_leads)
    train_idx = indices[:int(0.7 * num_leads)]
    val_idx = indices[int(0.7 * num_leads):int(0.85 * num_leads)]
    test_idx = indices[int(0.85 * num_leads):]
    
    # 3. Initialize Model
    model = get_model(data).to(device)
    optimizer = torch.optim.Adam(model.parameters(), lr=0.01, weight_decay=5e-4)
    
    # 4. Handle Class Imbalance (Point 9)
    # Calculate pos_weight based on training labels
    train_labels = data['lead'].y[train_idx]
    num_pos = (train_labels == 1).sum().float()
    num_neg = (train_labels == 0).sum().float()
    pos_weight = (num_neg / num_pos).to(device)
    print(f"Class imbalance: {num_neg/num_pos:.2f}:1. Using pos_weight: {pos_weight.item():.2f}")

    # 5. Training Loop
    best_val_auc = 0
    for epoch in range(1, 101):
        model.train()
        optimizer.zero_grad()
        
        out = model(data.x_dict, data.edge_index_dict).squeeze()
        loss = F.binary_cross_entropy_with_logits(
            out[train_idx], 
            data['lead'].y[train_idx],
            pos_weight=pos_weight
        )
        
        loss.backward()
        optimizer.step()
        
        # Validation
        model.eval()
        with torch.no_grad():
            preds = torch.sigmoid(out).cpu().numpy()
            labels = data['lead'].y.cpu().numpy()
            
            val_auc = roc_auc_score(labels[val_idx], preds[val_idx])
            
            if epoch % 10 == 0:
                print(f'Epoch: {epoch:03d}, Loss: {loss:.4f}, Val AUC: {val_auc:.4f}')
            
            if val_auc > best_val_auc:
                best_val_auc = val_auc
                torch.save(model.state_dict(), 'best_model.pt')
                
    print(f"Training complete. Best Val AUC: {best_val_auc:.4f}")
    return model, data, test_idx

if __name__ == "__main__":
    train()
