import os
import json
import torch
from datetime import datetime

REGISTRY_PATH = "model_registry"
METADATA_FILE = os.path.join(REGISTRY_PATH, "metadata.json")

def init_registry():
    if not os.path.exists(REGISTRY_PATH):
        os.makedirs(REGISTRY_PATH)
    if not os.path.exists(METADATA_FILE):
        with open(METADATA_FILE, "w") as f:
            json.dump({"versions": [], "production_version": None}, f)

def register_model(model, metrics, dataset_info):
    init_registry()
    
    with open(METADATA_FILE, "r") as f:
        registry = json.load(f)
    
    version = len(registry["versions"]) + 1
    version_str = f"v{version}"
    model_filename = f"model_{version_str}.pt"
    model_path = os.path.join(REGISTRY_PATH, model_filename)
    
    # Save model
    torch.save(model.state_dict(), model_path)
    
    # Update metadata
    entry = {
        "version": version_str,
        "path": model_path,
        "timestamp": datetime.now().isoformat(),
        "metrics": metrics,
        "dataset_info": dataset_info
    }
    registry["versions"].append(entry)
    
    # Simple logic: if this is the best AUC so far, promote to production
    best_auc = 0
    if registry["production_version"]:
        prod_entry = next(v for v in registry["versions"] if v["version"] == registry["production_version"])
        best_auc = prod_entry["metrics"].get("roc_auc", 0)
    
    if metrics.get("roc_auc", 0) >= best_auc:
        registry["production_version"] = version_str
        
    with open(METADATA_FILE, "w") as f:
        json.dump(registry, f, indent=4)
    
    return version_str

def get_production_model_path():
    init_registry()
    with open(METADATA_FILE, "r") as f:
        registry = json.load(f)
    
    prod_version = registry.get("production_version")
    if not prod_version:
        return None
        
    entry = next(v for v in registry["versions"] if v["version"] == prod_version)
    return entry["path"]
