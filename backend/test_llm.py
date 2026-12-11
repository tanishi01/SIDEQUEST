"""Interactive SIDEQUEST development test. Run with uv run python test_llm.py."""

import json

from llm import LLMError, generate_response
from mission_generator import (
    checkpoint_limits,
    extract_task_constraints,
    validate_draft,
)
from prompts import create_user_prompt, system_prompt
from schemas import MissionDraft, MissionResponse, build_mission_schema


def display_mission(mission: MissionResponse) -> None:
    """Print the story and the practical instruction for each checkpoint."""
    print(f"\n=== QUEST DRAFT: {mission.title} ===")
    print(f"Briefing: {mission.description}")
    print(f"Difficulty: {mission.difficulty}")
    for number, objective in enumerate(mission.objectives, start=1):
        print(f"\nCheckpoint {number}: {objective.title}")
        print(f"  Story: {objective.description}")
        print(f"  YOUR REAL-WORLD OBJECTIVE: {objective.real_life_action}")
        print(f"  {objective.duration_minutes} min | +{objective.xp} XP")

    print(f"\nQuest totals: {mission.duration_minutes} min | {mission.total_xp} XP")
    print(f"Achievement on completion: {mission.achievement}")


def main() -> None:
    """Read tasks and show the live model drafts until the player leaves."""
    print("SIDEQUEST // DEVELOPMENT TEST")
    print("Alien dispatch is listening. Enter a task, or type exit or quit.")

    while True:
        try:
            task = input("\nYour task > ").strip()
        except (EOFError, KeyboardInterrupt):
            break

        if task.lower() in ("exit", "quit"):
            break
        if not task:
            print("Alien dispatch received an empty transmission. Enter a task first.")
            continue

        print(f"Task received: {task}")
        print("Alien dispatch is drafting your quest...")
        constraints = extract_task_constraints(task)
        minimum, maximum = checkpoint_limits(task, constraints)
        schema = build_mission_schema(
            max_checkpoints=maximum,
            exact_duration_minutes=constraints.exact_minutes,
            max_duration_minutes=constraints.max_minutes,
        )
        schema["properties"]["objectives"]["minItems"] = minimum
        prompt = create_user_prompt(
            task,
            duration_minutes=constraints.exact_minutes,
            max_duration_minutes=constraints.max_minutes,
            clock_target=constraints.clock_target,
            max_checkpoints=maximum,
        )
        prompt += f"\nMinimum checkpoints: {minimum}"
        try:
            raw_response = generate_response(system_prompt, prompt, schema)
        except LLMError as error:
            print(f"Alien dispatch lost the signal: {error}")
            continue

        try:
            draft = MissionDraft.model_validate(json.loads(raw_response))
            display_mission(MissionResponse.from_draft(draft))
        except ValueError as error:
            print(f"DEV FLAG: Invalid model draft. {error}")
            print("Raw model output:")
            print(raw_response)
            continue

        try:
            validate_draft(raw_response, minimum, maximum, constraints, task=task)
        except ValueError as error:
            print(f"DEV FLAG: {error}")

    print("\nAlien dispatch signing off.")


if __name__ == "__main__":
    main()
