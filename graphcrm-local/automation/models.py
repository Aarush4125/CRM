from pydantic import BaseModel, Field
from typing import List, Optional, Any, Dict
from enum import Enum
from datetime import datetime

class TriggerType(str, Enum):
    LEAD_CREATED = "lead_created"
    LEAD_SCORE_UPDATED = "lead_score_updated"
    ACTIVITY_LOGGED = "activity_logged"
    CAMPAIGN_INTERACTION = "campaign_interaction"
    DEAL_STAGE_CHANGED = "deal_stage_changed"

class ActionType(str, Enum):
    CREATE_TASK = "create_task"
    ASSIGN_SALES_REP = "assign_sales_rep"
    SEND_FOLLOWUP_EMAIL = "send_followup_email"
    SCHEDULE_DEMO = "schedule_demo"
    MOVE_PIPELINE_STAGE = "move_pipeline_stage"
    SEND_SLACK_NOTIFICATION = "send_slack_notification"

class AutomationRule(BaseModel):
    rule_id: str
    name: str
    trigger: TriggerType
    conditions: Dict[str, Any] # e.g., {"min_score": 0.8, "score_jump": 0.3}
    actions: List[Dict[str, Any]] # e.g., [{"type": "create_task", "params": {"text": "Call now"}}]
    is_active: bool = True

class CRMTask(BaseModel):
    task_id: Optional[str] = None
    lead_id: int
    task_type: str
    assigned_to: Optional[str] = None
    due_date: datetime
    status: str = "pending"
    description: str
