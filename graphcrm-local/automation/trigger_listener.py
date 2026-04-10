import logging
from typing import Any, Dict
from automation.models import TriggerType
# We will import rule_engine later to avoid circular imports
# from automation.rule_engine import RuleEngine

logger = logging.getLogger("AutomationListener")

class TriggerListener:
    def __init__(self, rule_engine):
        self.rule_engine = rule_engine

    async def on_event(self, trigger_type: TriggerType, data: Dict[str, Any]):
        """
        Main entry point for all CRM and AI events.
        """
        logger.info(f"🔔 Received Trigger: {trigger_type} for Lead ID: {data.get('lead_id')}")
        
        # Pass the event to the rule engine for evaluation
        await self.rule_engine.evaluate(trigger_type, data)

    # Specific helper methods for convenience
    async def on_lead_created(self, lead_id: int, initial_data: Dict):
        await self.on_event(TriggerType.LEAD_CREATED, {"lead_id": lead_id, **initial_data})

    async def on_score_updated(self, lead_id: int, new_score: float, old_score: float):
        await self.on_event(TriggerType.LEAD_SCORE_UPDATED, {
            "lead_id": lead_id, 
            "new_score": new_score, 
            "old_score": old_score,
            "score_delta": new_score - old_score
        })

    async def on_activity_logged(self, lead_id: int, activity_type: str):
        await self.on_event(TriggerType.ACTIVITY_LOGGED, {
            "lead_id": lead_id, 
            "activity_type": activity_type
        })
