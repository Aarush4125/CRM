import torch
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import logging

from ml.data_loader import load_synthetic_data
from ml.graph_builder import build_hetero_graph
from ml.model import get_model
from ml.model.registry import get_production_model_path
from ml.explainability.gnn_explainer import get_lead_explanation
import os

# Setup logging for CRM Automation
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("CRM_AUTOMATION")

app = FastAPI(title="CRM Intelligence Engine")

# Global state
DATA = None
MODEL = None

class LeadScoreResponse(BaseModel):
    lead_id: int
    conversion_probability: float
    category: str  # Cold, Warm, Hot, Ready
    confidence_score: float
    top_contributors: List[dict]
    automation_triggered: List[str]

class ModelInfoResponse(BaseModel):
    production_model_path: Optional[str]
    nodes: dict
    edges: int

@app.on_event("startup")
def load_production_resources():
    global DATA, MODEL
    # 1. Load Data & Graph (Point 4)
    data_dir = 'synthetic_data'
    if os.path.exists(data_dir):
        raw_data = load_synthetic_data(data_dir)
        print(f"✅ Loaded saved synthetic data from {data_dir}")
    else:
        from ml.data_loader import generate_synthetic_crm_data, save_synthetic_data
        raw_data = generate_synthetic_crm_data()
        save_synthetic_data(raw_data, data_dir)
        print(f"⚠️ No saved data found. Generated and saved new synthetic data.")
    
    DATA = build_hetero_graph(raw_data)
    
    # 2. Load Production Model
    model_path = get_production_model_path()
    MODEL = get_model(DATA)
    
    if model_path:
        MODEL.load_state_dict(torch.load(model_path, map_location=torch.device('cpu')))
        print(f"✅ Loaded Production Model: {model_path}")
    else:
        print("⚠️ No production model found in registry. Using uninitialized model.")
    
    MODEL.eval()

def categorize_lead(prob: float) -> str:
    if prob < 0.3: return "Cold"
    if prob < 0.6: return "Warm"
    if prob < 0.8: return "Hot"
    return "Ready"

def trigger_crm_automation(lead_id: int, category: str, prob: float):
    """
    Simulates CRM automation triggers based on lead score lifecycle.
    """
    actions = []
    if category == "Ready":
        actions.append("ASSIGN_SALES_REP")
        actions.append("CREATE_FOLLOW_UP_TASK")
        logger.info(f"🚀 [AUTOMATION] Lead {lead_id} is READY. Assigning to top rep.")
    
    if category == "Hot":
        actions.append("SEND_ENGAGEMENT_EMAIL")
        logger.info(f"📧 [AUTOMATION] Lead {lead_id} is HOT. Sending nurture sequence.")
        
    return actions

@app.get("/model-info", response_model=ModelInfoResponse)
async def get_model_info():
    return {
        "production_model_path": get_production_model_path(),
        "nodes": {k: v.x.size(0) for k, v in DATA.node_items()},
        "edges": sum(e.size(1) for e in DATA.edge_index_dict.values())
    }

@app.post("/score-lead", response_model=LeadScoreResponse)
async def score_lead(lead_id: int):
    if lead_id >= DATA['lead'].x.size(0):
        raise HTTPException(status_code=404, detail="Lead ID not found")
    
    with torch.no_grad():
        out = MODEL(DATA.x_dict, DATA.edge_index_dict).squeeze()
        prob = torch.sigmoid(out[lead_id]).item()
        
    category = categorize_lead(prob)
    
    # Simple confidence score (distance from decision boundary 0.5)
    confidence = abs(prob - 0.5) * 2 
    
    # Get explanation
    explanation = get_lead_explanation(MODEL, DATA, lead_id)
    
    # Trigger Automation
    automation_actions = trigger_crm_automation(lead_id, category, prob)

    return {
        "lead_id": lead_id,
        "conversion_probability": round(prob, 4),
        "category": category,
        "confidence_score": round(confidence, 4),
        "top_contributors": explanation["top_influential_features"],
        "automation_triggered": automation_actions
    }

@app.get("/lead-explanation")
async def explain_lead(lead_id: int):
    if lead_id >= DATA['lead'].x.size(0):
        raise HTTPException(status_code=404, detail="Lead ID not found")
    
    return get_lead_explanation(MODEL, DATA, lead_id)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=3000)
