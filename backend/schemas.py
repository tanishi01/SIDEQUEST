"""Validate SIDEQUEST missions and build the schema sent to Ollama."""

from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, computed_field


def require_text(value: str) -> str:
    if not value.strip():
        raise ValueError("Must contain non-whitespace text.")
    return value


RequiredText = Annotated[str, Field(min_length=1), AfterValidator(require_text)]
PositiveInteger = Annotated[int, Field(gt=0)]


class StrictModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


class MissionRequest(StrictModel):
    task: Annotated[RequiredText, Field(max_length=400)]


class MissionObjective(StrictModel):
    title: RequiredText
    description: RequiredText
    real_life_action: RequiredText
    duration_minutes: PositiveInteger
    xp: PositiveInteger


class MissionDraft(StrictModel):
    title: RequiredText
    description: RequiredText
    difficulty: Literal["Easy", "Normal", "Hard"]
    objectives: Annotated[list[MissionObjective], Field(min_length=1, max_length=5)]
    achievement: RequiredText


class MissionResponse(MissionDraft):
    @computed_field
    @property
    def duration_minutes(self) -> int:
        return sum(objective.duration_minutes for objective in self.objectives)

    @computed_field
    @property
    def total_xp(self) -> int:
        return sum(objective.xp for objective in self.objectives)

    @classmethod
    def from_draft(
        cls,
        draft: MissionDraft,
        *,
        exact_duration_minutes: int | None = None,
        max_duration_minutes: int | None = None,
    ) -> "MissionResponse":
        """Build a response and check its total against any supplied time budget."""
        mission = cls.model_validate(draft.model_dump())
        total = mission.duration_minutes

        if exact_duration_minutes is not None and total != exact_duration_minutes:
            raise ValueError(
                f"Checkpoints total {total} minutes. The task requires "
                f"exactly {exact_duration_minutes} minutes."
            )
        if max_duration_minutes is not None and total > max_duration_minutes:
            raise ValueError(
                f"Checkpoints total {total} minutes. The task allows "
                f"at most {max_duration_minutes} minutes."
            )
        return mission


def build_mission_schema(
    *,
    max_checkpoints: int = 5,
    exact_duration_minutes: int | None = None,
    max_duration_minutes: int | None = None,
) -> dict:
    """Generate a draft JSON Schema with limits for the current task."""
    if type(max_checkpoints) is not int or not 1 <= max_checkpoints <= 5:
        raise ValueError("max_checkpoints must be an integer from 1 to 5.")

    for name, value in (
        ("exact_duration_minutes", exact_duration_minutes),
        ("max_duration_minutes", max_duration_minutes),
    ):
        if value is not None and (type(value) is not int or value < 1):
            raise ValueError(f"{name} must be a positive integer.")

    if (
        exact_duration_minutes is not None
        and max_duration_minutes is not None
        and exact_duration_minutes > max_duration_minutes
    ):
        raise ValueError("Exact duration cannot exceed maximum duration.")

    schema = MissionDraft.model_json_schema()
    objectives = schema["properties"]["objectives"]
    budget = exact_duration_minutes if exact_duration_minutes is not None else max_duration_minutes

    if budget is not None:
        # Every checkpoint takes at least one minute.
        max_checkpoints = min(max_checkpoints, budget)
        duration = schema["$defs"]["MissionObjective"]["properties"]["duration_minutes"]
        duration["maximum"] = budget
        if max_checkpoints == 1 and exact_duration_minutes is not None:
            duration["minimum"] = exact_duration_minutes

    objectives["maxItems"] = max_checkpoints
    return schema
