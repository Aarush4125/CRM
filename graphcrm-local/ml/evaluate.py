import torch
from sklearn.metrics import roc_auc_score, average_precision_score, accuracy_score, classification_report
from data_loader import generate_synthetic_crm_data
from graph_builder import build_hetero_graph
from model import get_model

def evaluate():
    # Load Data
    raw_data = generate_synthetic_crm_data()
    data = build_hetero_graph(raw_data)
    
    # Load Model
    model = get_model(data)
    if torch.cuda.is_available():
        model.load_state_dict(torch.load('best_model.pt'))
    else:
        model.load_state_dict(torch.load('best_model.pt', map_location=torch.device('cpu')))
    
    model.eval()
    with torch.no_grad():
        out = model(data.x_dict, data.edge_index_dict).squeeze()
        preds_prob = torch.sigmoid(out).cpu().numpy()
        preds_bin = (preds_prob > 0.5).astype(int)
        labels = data['lead'].y.cpu().numpy()
        
        # We'll just evaluate on a random test split for demonstration
        num_leads = data['lead'].x.size(0)
        test_idx = torch.randperm(num_leads)[-150:]
        
        auc = roc_auc_score(labels[test_idx], preds_prob[test_idx])
        ap = average_precision_score(labels[test_idx], preds_prob[test_idx])
        acc = accuracy_score(labels[test_idx], preds_bin[test_idx])
        
        print("--- Evaluation Results ---")
        print(f"ROC-AUC: {auc:.4f}")
        print(f"PR-AUC:  {ap:.4f}")
        print(f"Accuracy: {acc:.4f}")
        print("\nClassification Report:")
        print(classification_report(labels[test_idx], preds_bin[test_idx]))

if __name__ == "__main__":
    evaluate()
