import numpy as np
import pandas as pd
import torch

def generate_monitoring_report(model, data):
    """
    Generates a report on prediction distribution and data drift.
    """
    model.eval()
    with torch.no_grad():
        out = model(data.x_dict, data.edge_index_dict).squeeze()
        probs = torch.sigmoid(out).cpu().numpy()
    
    # 1. Prediction Distribution
    categories = pd.cut(probs, bins=[0, 0.3, 0.6, 0.8, 1.0], labels=['Cold', 'Warm', 'Hot', 'Ready'])
    dist = categories.value_counts(normalize=True).to_dict()
    
    # 2. Confidence Metrics
    avg_confidence = np.mean(np.abs(probs - 0.5) * 2)
    
    # 3. Feature Drift (Simplified: check mean of lead features)
    feature_means = data['lead'].x.mean(dim=0).tolist()
    
    report = {
        "timestamp": pd.Timestamp.now().isoformat(),
        "score_distribution": dist,
        "average_confidence": round(avg_confidence, 4),
        "lead_feature_means": [round(f, 4) for f in feature_means],
        "total_leads_scored": len(probs)
    }
    
    return report

if __name__ == "__main__":
    # Example usage
    from ml.data_loader import generate_synthetic_crm_data
    from ml.graph_builder import build_hetero_graph
    from ml.model.gnn_model import get_model
    
    raw = generate_synthetic_crm_data()
    data = build_hetero_graph(raw)
    model = get_model(data)
    
    report = generate_monitoring_report(model, data)
    print("📊 Model Monitoring Report:")
    print(report)
