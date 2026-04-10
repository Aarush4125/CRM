import logging
import asyncio
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from automation.models import ActionType
from automation.action_executor import ActionExecutor

logger = logging.getLogger("WorkflowManager")

class WorkflowStep(BaseModel):
    step_id: int
    delay_days: int
    action: Dict[str, Any]
    condition_check: Optional[str] = None # e.g., "check_inactive"

class WorkflowDefinition(BaseModel):
    workflow_id: str
    name: str
    steps: List[WorkflowStep]

class WorkflowInstance(BaseModel):
    lead_id: int
    workflow_id: str
    current_step_index: int = 0
    next_run_at: datetime
    is_completed: bool = False

class WorkflowManager:
    def __init__(self, executor: ActionExecutor):
        self.executor = executor
        self.definitions: Dict[str, WorkflowDefinition] = self._initialize_definitions()
        self.active_instances: List[WorkflowInstance] = []

    def _initialize_definitions(self) -> Dict[str, WorkflowDefinition]:
        """
        Defines the standard 'Lead Chasing' Nurturing Sequence.
        """
        nurture_seq = WorkflowDefinition(
            workflow_id="standard_nurture",
            name="Standard Lead Nurturing",
            steps=[
                WorkflowStep(
                    step_id=0, 
                    delay_days=0, 
                    action={"type": ActionType.SEND_FOLLOWUP_EMAIL, "params": {"template_id": "welcome_email"}}
                ),
                WorkflowStep(
                    step_id=1, 
                    delay_days=2, 
                    action={"type": ActionType.SEND_FOLLOWUP_EMAIL, "params": {"template_id": "case_study_whitepaper"}},
                    condition_check="check_inactive"
                ),
                WorkflowStep(
                    step_id=2, 
                    delay_days=3, # 2 + 3 = Day 5
                    action={"type": ActionType.CREATE_TASK, "params": {"description": "Manual follow-up call: Lead still inactive", "due_in_hours": 8}},
                    condition_check="check_inactive"
                ),
                WorkflowStep(
                    step_id=3, 
                    delay_days=5, # 5 + 5 = Day 10
                    action={"type": ActionType.MOVE_PIPELINE_STAGE, "params": {"stage": "Cold Lead"}},
                    condition_check="check_inactive"
                )
            ]
        )
        return {nurture_seq.workflow_id: nurture_seq}

    async def start_workflow(self, lead_id: int, workflow_id: str):
        """
        Enrolls a lead into a specific workflow.
        """
        if workflow_id not in self.definitions:
            return

        logger.info(f"📈 Enrolling Lead {lead_id} into Workflow: {workflow_id}")
        
        instance = WorkflowInstance(
            lead_id=lead_id,
            workflow_id=workflow_id,
            next_run_at=datetime.now()
        )
        self.active_instances.append(instance)
        await self._process_due_steps()

    async def _process_due_steps(self):
        """
        Simulates a background worker that checks for due workflow steps.
        """
        now = datetime.now()
        for instance in self.active_instances:
            if instance.is_completed or instance.next_run_at > now:
                continue

            definition = self.definitions[instance.workflow_id]
            step = definition.steps[instance.current_step_index]

            # Execute the action
            await self.executor.execute(step.action, {"lead_id": instance.lead_id})

            # Move to next step or complete
            instance.current_step_index += 1
            if instance.current_step_index >= len(definition.steps):
                instance.is_completed = True
                logger.info(f"🏁 Workflow {instance.workflow_id} completed for Lead {instance.lead_id}")
            else:
                next_step = definition.steps[instance.current_step_index]
                instance.next_run_at = now + timedelta(days=next_step.delay_days)
                logger.info(f"⏳ Next step for Lead {instance.lead_id} scheduled for {instance.next_run_at}")

    async def run_scheduler(self):
        """
        A loop that would run in a background process.
        """
        while True:
            await self._process_due_steps()
            await asyncio.sleep(60) # Check every minute
