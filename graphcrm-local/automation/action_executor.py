import logging
from datetime import datetime, timedelta
from typing import Any, Dict
from automation.models import ActionType, CRMTask

logger = logging.getLogger("ActionExecutor")

class ActionExecutor:
    def __init__(self, db_service=None):
        # In a real app, db_service would handle database writes
        self.db = db_service

    async def execute(self, action: Dict[str, Any], context: Dict[str, Any]):
        action_type = action.get("type")
        params = action.get("params", {})
        lead_id = context.get("lead_id")

        logger.info(f"🚀 Executing Action: {action_type} for Lead: {lead_id}")

        if action_type == ActionType.CREATE_TASK:
            await self._create_task(lead_id, params)
        
        elif action_type == ActionType.ASSIGN_SALES_REP:
            await self._assign_rep(lead_id, params.get("rep_id", "Default_Rep"))

        elif action_type == ActionType.SEND_FOLLOWUP_EMAIL:
            await self._send_email(lead_id, params.get("template_id"))

        elif action_type == ActionType.SEND_SLACK_NOTIFICATION:
            await self._send_slack(lead_id, params.get("message"))

    async def _create_task(self, lead_id: int, params: Dict):
        task = CRMTask(
            lead_id=lead_id,
            task_type=params.get("task_type", "follow_up"),
            description=params.get("description", "Automated Follow-up"),
            due_date=datetime.now() + timedelta(hours=params.get("due_in_hours", 24)),
            assigned_to=params.get("assigned_to")
        )
        logger.info(f"✅ Task Created: {task.description} (Due: {task.due_date})")
        # db.save(task)

    async def _assign_rep(self, lead_id: int, rep_id: str):
        logger.info(f"👤 Lead {lead_id} assigned to Rep: {rep_id}")

    async def _send_email(self, lead_id: int, template_id: str):
        logger.info(f"📧 Email sent to Lead {lead_id} using template: {template_id}")

    async def _send_slack(self, lead_id: int, message: str):
        logger.info(f"💬 Slack Alert: {message} (Lead ID: {lead_id})")
