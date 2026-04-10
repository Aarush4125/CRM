import torch
from torch_geometric.explain import Explainer, GNNExplainer, ModelConfig

def get_lead_explanation(model, data, lead_id):
    """
    Uses GNNExplainer to identify influential nodes and edges for a specific lead.
    """
    # 1. Configure the Explainer
    explainer = Explainer(
        model=model,
        algorithm=GNNExplainer(epochs=100),
        explanation_type='model',
        node_mask_type='attributes',
        edge_mask_type='object',
        model_config=ModelConfig(
            mode='binary_classification',
            task_level='node',
            return_type='probs',
        ),
    )

    # 2. Generate Explanation for the specific lead_id
    # We explain the 'lead' node type
    explanation = explainer(
        x_dict=data.x_dict,
        edge_index_dict=data.edge_index_dict,
        index=lead_id,
        target_node_type='lead'
    )

    # 3. Extract Top Influences
    # We look at edge importance across different edge types
    edge_influences = []
    for edge_type, mask in explanation.edge_mask_dict.items():
        if mask is not None and mask.numel() > 0:
            # Find edges connected to our lead_id in this edge type
            edge_index = data.edge_index_dict[edge_type]
            # Check if lead_id is source or target
            mask_indices = (edge_index[0] == lead_id) | (edge_index[1] == lead_id)
            
            if mask_indices.any():
                importance = mask[mask_indices].mean().item()
                edge_influences.append({
                    "relation": f"{edge_type[0]} -> {edge_type[1]} -> {edge_type[2]}",
                    "importance": round(importance, 4)
                })

    # Sort by importance
    edge_influences = sorted(edge_influences, key=lambda x: x['importance'], reverse=True)

    # 4. Extract Feature Importance
    # (Simplified: looking at lead node feature importance)
    feature_mask = explanation.node_mask_dict['lead']
    feature_importance = []
    feature_names = [
        'Job Title', 'Industry', 'Engagement Score', 
        'Email Open Rate', 'Recent Activity (7d)', 
        'Activity (30d)', 'Recency'
    ]
    
    if feature_mask is not None:
        # Sum importance across all lead nodes (or just the target node)
        # For GNNExplainer, the mask is often shared or specific to the computation graph
        feat_vals = feature_mask.mean(dim=0).tolist()
        for name, val in zip(feature_names, feat_vals):
            feature_importance.append({"feature": name, "importance": round(val, 4)})

    feature_importance = sorted(feature_importance, key=lambda x: x['importance'], reverse=True)

    return {
        "lead_id": lead_id,
        "top_influential_relations": edge_influences[:3],
        "top_influential_features": feature_importance[:3]
    }
