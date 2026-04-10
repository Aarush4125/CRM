import logging
from typing import List, Dict, Any
from automation.models import AutomationRule, TriggerType, ActionType
from automation.action_executor import ActionExecutor

logger = logging.getLogger("RuleEngine")

class RuleEngine:
    def __init__(self, executor: ActionExecutor):
        self.executor = executor
        self.rules: List[AutomationRule] = self._initialize_default_rules()

    def _initialize_default_rules(self) -> List[AutomationRule]:
        """
        Pre-configured Lead Chasing Rules
        """
        return [
            # Rule 1: Hot Lead Escalation (Based on GNN Score)
            AutomationRule(
                rule_id="hot_lead_alert",
                name="Hot Lead Escalation",
                trigger=TriggerType.LEAD_SCORE_UPDATED,
                conditions={"min_score": 0.8},
                actions=[
                    {"type": ActionType.ASSIGN_SALES_REP, "params": {"rep_id": "senior_rep_1"}},
                    {"type": ActionType.CREATE_TASK, "params": {"description": "URGENT: High probability lead detected", "due_in_hours": 2}},
                    {"type": ActionType.SEND_SLACK_NOTIFICATION, "params": {"message": "🔥 Hot Lead Alert! Score > 0.8"}}
                ]
            ),
            # Rule 2: Score Velocity (Detecting rapid interest)
            AutomationRule(
                rule_id="score_jump_detection",
                name="Interest Spike Detection",
                trigger=TriggerType.LEAD_SCORE_UPDATED,
                conditions={"min_delta": 0.2},
                actions=[
                    {"type": ActionType.CREATE_TASK, "params": {"description": "Lead interest spiked significantly", "due_in_hours": 4}},
                    {"type": ActionType.SEND_FOLLOWUP_EMAIL, "params": {"template_id": "reengagement_offer"}}
                ]
            ),
            # Rule 3: Webinar Engagement
            AutomationRule(
                rule_id="webinar_followup",
                name="Webinar Attendee Nurture",
                trigger=TriggerType.ACTIVITY_LOGGED,
                conditions={"activity_type": "webinar_attended"},
                actions=[
                    {"type": ActionType.SEND_FOLLOWUP_EMAIL, "params": {"template_id": "webinar_thank_you"}},
                    {"type": ActionType.SCHEDULE_DEMO, "params": {"message": "Invite to product demo"}}
                ]
            )
        ]

    async def evaluate(self, trigger_type: TriggerType, data: Dict[str, Any]):
        """
        Evaluates all active rules for a given trigger.
        """
        for rule in self.rules:
            if rule.trigger == trigger_type and rule.is_active:
                if self._check_conditions(rule.conditions, data):
                    logger.info(f"🎯 Rule Matched: {rule.name}")
                    for action in rule.actions:
                        await self.executor.execute(action, data)

    def _check_conditions(self, conditions: Dict, data: Dict) -> bool:
        """
        Simple condition evaluator.
        """
        # Check min_score condition
        if "min_score" in conditions:
            if data.get("new_score", 0) < conditions["min_score"]:
                return False
        
        # Check score_delta (velocity) condition
        if "min_delta" in conditions:
            if data.get("score_delta", 0) < conditions["min_delta"]:
                return False

        # Check activity_type condition
        if "activity_type" in conditions:
            if data.get("activity_type") != conditions["activity_type"]:
                return False

        return True
