import logging
import asyncio
from automation.action_executor import ActionExecutor
from automation.rule_engine import RuleEngine
from automation.workflow_manager import WorkflowManager
from automation.trigger_listener import TriggerListener
from automation.models import TriggerType

logger = logging.getLogger("AutomationEngine")

class AutomationEngine:
    def __init__(self):
        # 1. Initialize the Executor (Side Effects)
        self.executor = ActionExecutor()

        # 2. Initialize the Rule Engine (Reactive Logic)
        self.rule_engine = RuleEngine(self.executor)

        # 3. Initialize the Workflow Manager (Proactive Sequences)
        self.workflow_manager = WorkflowManager(self.executor)

        # 4. Initialize the Listener (Event Entry Point)
        # We pass the rule engine to the listener
        self.listener = TriggerListener(self.rule_engine)

    async def handle_gnn_update(self, lead_id: int, new_score: float, old_score: float):
        """
        Specific handler for GNN Score Updates.
        This is the bridge between AI and Automation.
        """
        logger.info(f"🤖 GNN Update for Lead {lead_id}: {old_score} -> {new_score}")
        
        # Notify the reactive rule engine
        await self.listener.on_score_updated(lead_id, new_score, old_score)
        
        # Example: If score is high, ensure they are in the nurture workflow
        if new_score > 0.5:
            await self.workflow_manager.start_workflow(lead_id, "standard_nurture")

    async def handle_crm_event(self, trigger_type: TriggerType, data: dict):
        """
        Handler for standard CRM events (activity, creation, etc.)
        """
        await self.listener.on_event(trigger_type, data)
        
        # If a new lead is created, start the nurturing workflow immediately
        if trigger_type == TriggerType.LEAD_CREATED:
            await self.workflow_manager.start_workflow(data['lead_id'], "standard_nurture")

    async def start_background_workers(self):
        """
        Starts the workflow scheduler to process Day 2, Day 5, etc. steps.
        """
        logger.info("⚙️ Starting Automation Background Workers...")
        asyncio.create_task(self.workflow_manager.run_scheduler())
