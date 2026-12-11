"""Turn a task into a validated SIDEQUEST mission."""

import re
from dataclasses import dataclass

from openai import APIError
from pydantic import ValidationError

from llm import LLMError, generate_response
from prompts import create_user_prompt, system_prompt
from schemas import MissionDraft, MissionRequest, MissionResponse, build_mission_schema


class MissionGenerationError(RuntimeError):
    """A usable mission could not be generated."""


@dataclass
class TaskConstraints:
    exact_minutes: int | None = None
    max_minutes: int | None = None
    clock_target: str | None = None


WORD_NUMBERS = dict(zip("a an one two three four five six seven eight nine ten".split(),
                        (1, 1, *range(1, 11))))
AMOUNT = rf"\d{{1,4}}|{'|'.join(WORD_NUMBERS)}"
UNIT = r"minutes?|mins?|hours?|hrs?"
DURATION = re.compile(
    rf"\b(?P<kind>for|in|within|at most|up to)\s+"
    rf"(?:(?P<half>half (?:an|one) hour)|(?P<number>{AMOUNT})\s+(?P<unit>{UNIT}))\b"
    rf"(?!\s*(?:[-–—/]|to\b|or\b|and\b|each\b|per\b|twice\b|every\b))"
    rf"(?!\s*[,;]?\s+\d+\s*(?:{UNIT})\b)",
    re.IGNORECASE,
)
TIMED_ACTIVITY = re.compile(
    rf"\b(?:a|an)\s+(?P<number>{AMOUNT})[-‑– ](?P<unit>{UNIT})\b(?=\s+\w)",
    re.IGNORECASE,
)
CLOCK = re.compile(
    r"\b(?:at|by|before)\s+(?:(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*(?:am|pm)"
    r"|(?:[01]?\d|2[0-3]):[0-5]\d|noon|midnight)\b"
    r"(?:\s+(?:today|tomorrow|tonight|(?:next\s+)?(?:Monday|Tuesday|Wednesday|"
    r"Thursday|Friday|Saturday|Sunday)))?",
    re.IGNORECASE,
)

STUDY_TASK = re.compile(
    r"\s*(?:(?:complete|finish)\s+)?(?:study(?:ing)?|revise|revising)\b", re.IGNORECASE
)
NAMED_UNIT = re.compile(r"\bunit\s+[0-9]+\b", re.IGNORECASE)
STUDY_SOURCE = re.compile(
    r"\b(?:syllabus|(?:your|the|assigned|course|unit) (?:course |study )?"
    r"(?:materials?|notes|readings?)|coursework)\b",
    re.IGNORECASE,
)
NUMBERED_STUDY_ITEM = re.compile(
    r"\b(?:chapters?|exercises?|pages?|problems?|questions?)\s+[0-9]+(?:\s*[-–]\s*[0-9]+)?\b",
    re.IGNORECASE,
)
SYSTEM_WORK = re.compile(
    r"^\s*(?:please\s+)?(?:debug|repair|install|configure|patch|deploy|reboot|"
    r"replace\s+(?:the\s+)?(?:faulty|broken)|fix\s+(?:(?:a|the)\s+)?(?:memory leaks?|bugs?)|"
    r"test\s+(?:the\s+)?system(?:'s)?\s+stability)\b",
    re.IGNORECASE,
)
MUG_TASK = re.compile(
    rf"(?P<action>put (?:my |the )?(?:clean )?(?:mug|cup) (?:back )?(?:in|into) "
    rf"(?:my |the )?cupboard)(?:\s+{DURATION.pattern})?[.!]?",
    re.IGNORECASE,
)


EMPTY_PROMISE = re.compile(
    r"\b(?:i|we)\s*(?:['’]ll|will|can|promise to)\s+"
    r"(?:help(?: you)?(?: later| along the way| if you get stuck)|"
    r"(?:provide|send|give|share|offer)\b[^.!?]{0,65}\b"
    r"(?:facts?|hints?|quizzes?|questions?|answers?|tips?|guidance|help)|"
    r"quiz you|guide you (?:through|later))\b"
    r"|\bi (?:won['’]t|will not) leave you hanging\b",
    re.IGNORECASE,
)
XP_CLAIM = re.compile(r"\b([0-9]+(?:,[0-9]{3})*)\s*XP\b", re.IGNORECASE)
MINUTE_CLAIM = re.compile(r"\b([0-9]+)\s*[-–]?\s*(?:minutes?|mins?)\b", re.IGNORECASE)
TIMED_WALK = re.compile(
    r"\s*(?:(?:go for|take) (?:a|an) [0-9]+[-‑– ]minute walk|walk for [0-9]+ minutes?)[.!?]?\s*",
    re.IGNORECASE,
)
FILE_ORGANIZATION = re.compile(r"\s*organi[sz]e\b.*\bfiles\b", re.IGNORECASE)
FILE_REMOVAL = re.compile(
    r"\b(?:delet(?:e|ing)|eras(?:e|ing)|purge)\b|\bempty\b.*\b(?:recycle bin|trash)\b",
    re.IGNORECASE,
)
ASSIGNMENT = re.compile(r"\s*(?:complete|finish)\b.*\bassignment\b", re.IGNORECASE)

WAKE_UP_MAX_MINUTES = 5


def is_standalone_wake_up(task: str, clock_target: str) -> bool:
    return bool(re.fullmatch(
        rf"\s*wake up\s+{re.escape(clock_target)}[.!?]?\s*", task, re.IGNORECASE
    ))


def extract_task_constraints(task: str) -> TaskConstraints:
    """Read clear whole-minute durations and clock targets from the task."""
    matches = list(DURATION.finditer(task))
    timed_activities = list(TIMED_ACTIVITY.finditer(task))
    clocks = list(CLOCK.finditer(task))
    constraints = TaskConstraints()
    if len(clocks) == 1:
        clock = clocks[0]
        if not re.match(r"\s*(?:or\b|and\b|to\b|[-–—])", task[clock.end():], re.IGNORECASE):
            constraints.clock_target = clock[0]
            if is_standalone_wake_up(task, clock[0]):
                # Count active steps only, excluding the wait until the alarm.
                constraints.max_minutes = WAKE_UP_MAX_MINUTES

    if len(matches) + len(timed_activities) != 1:
        return constraints
    if matches:
        match = matches[0]
        kind = match["kind"].lower()
        # "In" can be a start time. Only infer a budget with a clear completion action.
        if kind == "in" and not re.match(
            r"\s*(?:complete|finish|put|clean|wash|write|send|submit|organi[sz]e)\b",
            task,
            re.IGNORECASE,
        ):
            return constraints
        exact = kind == "for"
    else:
        match = timed_activities[0]
        exact = True

    if matches and match["half"]:
        minutes = 30
    else:
        number = match["number"].lower()
        minutes = int(number) if number.isdecimal() else WORD_NUMBERS[number]
        if match["unit"].lower().startswith(("hour", "hr")):
            minutes *= 60

    if minutes > 0:
        if exact:
            constraints.exact_minutes = minutes
        else:
            constraints.max_minutes = minutes
    return constraints


def checkpoint_limits(task: str, constraints: TaskConstraints) -> tuple[int, int]:
    """Use narrower limits for clear tasks and leave unfamiliar tasks flexible."""
    minimum, maximum = 1, 5
    if MUG_TASK.fullmatch(task.strip()) or TIMED_WALK.fullmatch(task) or (
        constraints.clock_target and is_standalone_wake_up(task, constraints.clock_target)
    ):
        maximum = 1
    elif re.match(
        r"\s*(?:wash (?:the |my )?dishes\b|wake up\b|go for (?:a|an)\b.*\bwalk\b)",
        task,
        re.IGNORECASE,
    ):
        maximum = 2
    elif re.match(
        r"\s*(?:(?:complete\s+|finish\s+)?study(?:ing)?\b|clean\b.*\bbedroom\b|"
        r"complete\b.*\b(?:assignment|project)\b"
        r"|organi[sz]e\b.*\bfiles\b)", task, re.IGNORECASE
    ):
        minimum = 3

    budget = constraints.exact_minutes or constraints.max_minutes
    if budget is not None:
        maximum = min(maximum, budget)
        # For short budgets, let the model use as few checkpoints as needed.
        if budget <= minimum:
            minimum = 1
    return minimum, maximum


def normalize_instruction(text: str) -> str:
    return " ".join(text.casefold().split()).rstrip(".!?")


def check_real_life_actions(task: str, draft: MissionDraft) -> None:
    """Flag copied, repeated, or clearly off-task real-world instructions."""
    actions = set()
    studying = STUDY_TASK.match(task)
    unit = NAMED_UNIT.search(task) if studying else None
    allowed_items = {normalize_instruction(item) for item in NUMBERED_STUDY_ITEM.findall(task)}
    for number, step in enumerate(draft.objectives, start=1):
        action = normalize_instruction(step.real_life_action)
        if action == normalize_instruction(step.description):
            raise ValueError(f"Checkpoint {number} needs a distinct real_life_action in plain English.")
        if action in actions:
            raise ValueError("Some real_life_action instructions repeat. Give each checkpoint a distinct action.")
        actions.add(action)

        if studying and SYSTEM_WORK.match(action):
            raise ValueError(
                f"Checkpoint {number} real_life_action assigns technical work to a study task. "
                "Use reading, review, recall, or practice with the user's study material."
            )
        if unit:
            items = set(NUMBERED_STUDY_ITEM.findall(action))
            if items - allowed_items:
                raise ValueError(
                    f"Checkpoint {number} real_life_action invents a chapter, page, or exercise number. "
                    f"Use {unit[0]} or the user's existing course materials."
                )
            unit_name = normalize_instruction(unit[0])
            if not re.search(rf"\b{re.escape(unit_name)}\b", action) and not STUDY_SOURCE.search(action):
                raise ValueError(
                    f"Checkpoint {number} real_life_action must stay grounded in {unit[0]}. "
                    "Refer to the named unit, the syllabus, or the user's existing course materials."
                )
        if MUG_TASK.fullmatch(task.strip()) and not re.search(
            r"\b(?:put|place|return|store)\b.*\bcupboard\b", action
        ):
            raise ValueError(
                f"Checkpoint {number} real_life_action must tell the player to put the mug in the cupboard."
            )


def check_content(task: str, mission: MissionResponse, clock_target: str | None = None) -> None:
    """Catch explicit contradictions and a few known scope changes."""
    fields = [
        ("Mission title", mission.title, mission.duration_minutes, mission.total_xp),
        ("Mission briefing", mission.description, None, mission.total_xp),
        ("Achievement", mission.achievement, mission.duration_minutes, mission.total_xp),
    ]
    for number, step in enumerate(mission.objectives, start=1):
        prefix = f"Checkpoint {number}"
        fields.extend([
            (f"{prefix} title", step.title, step.duration_minutes, step.xp),
            (f"{prefix} story", step.description, None, step.xp),
            (f"{prefix} real_life_action", step.real_life_action, None, step.xp),
        ])

        action = step.real_life_action
        if FILE_ORGANIZATION.match(task) and not FILE_REMOVAL.search(task) and FILE_REMOVAL.search(action):
            raise ValueError(f"{prefix} adds file deletion. Stick to sorting, moving, or labelling files.")
        if ASSIGNMENT.match(task) and not re.search(r"\bessay\b", task, re.IGNORECASE) and re.search(
            r"\b(?:your|the|an) essay\b", action, re.IGNORECASE
        ):
            raise ValueError(f"{prefix} assumes the assignment is an essay. Use its existing requirements.")
        if TIMED_WALK.fullmatch(task):
            minutes = step.duration_minutes
            walking_only = (
                rf"walk for {minutes} minutes?(?: at (?:a comfortable|a steady|your own) pace)?"
                rf"|(?:go for|take) (?:a|an) {minutes}[-‑– ]minute walk"
            )
            if not re.fullmatch(walking_only, normalize_instruction(action)):
                raise ValueError(
                    f"{prefix} must spend all {minutes} minutes walking. "
                    f"Use 'Walk for {minutes} minutes.' Leave out preparation and breaks."
                )
        for minutes in MINUTE_CLAIM.findall(action):
            if int(minutes) > step.duration_minutes:
                raise ValueError(
                    f"{prefix} action says {minutes} minutes but is allocated {step.duration_minutes}. "
                    "Make the requested action and its allocated time agree."
                )

    if clock_target and re.match(r"\s*wake up\b", task, re.IGNORECASE):
        actions = " ".join(step.real_life_action for step in mission.objectives)
        clock = clock_target.split(" ", 1)[-1].casefold()
        # Treat 6:00 AM and 6 AM as the same time.
        clock = re.sub(r":00(?=\s*(?:am|pm)\b)", "", clock)
        actions_clock = re.sub(r":00(?=\s*(?:am|pm)\b)", "", actions.casefold())
        target = r"\b" + r"\s*".join(map(re.escape, clock.split())) + r"\b"

        if re.search(rf"\b(?:before|after|earlier than|later than)\s+{target}", actions_clock):
            raise ValueError(f"Use the exact wake-up target {clock_target} without a time offset.")
        if not re.search(target, actions_clock):
            raise ValueError(f"The real_life_action must preserve the wake-up target {clock_target}.")
        if re.search(r"\b(?:avoid(?:ed|ing)?|prevent)\s+waking up\b", actions, re.IGNORECASE):
            raise ValueError("The real_life_action must help the player wake up as requested.")

        if is_standalone_wake_up(task, clock_target):
            alarm = (
                r"set (?:your|the|an) (?:phone )?alarm(?: clock)?"
                r"(?: on your (?:phone(?: or clock)?|clock))?(?: (?:for|at|to|to go off at) " + target + r")?"
            )
            rise = (
                r"(?:wake up|get(?: straight)? out of bed|get up|rise)"
                r"(?: (?:at|for) " + target + r"| when (?:your |the )?alarm (?:rings|goes off)"
                r"| when it (?:rings|goes off))?"
            )
            for number, step in enumerate(mission.objectives, start=1):
                action = re.sub(r":00(?=\s*(?:am|pm)\b)", "", step.real_life_action.casefold())
                clauses = re.split(r"[.;!?]+|(?:,\s*)?\s+and(?: then)?\s+|,\s*then\s+", action)
                if any(
                    not re.fullmatch(rf"(?:please )?(?:{alarm}|{rise})", clause.strip())
                    for clause in clauses if clause.strip()
                ):
                    raise ValueError(
                        f"Checkpoint {number} adds an activity beyond waking up. "
                        f"Use only setting the alarm {clock_target} or getting out of bed when it rings."
                    )

    for label, content, minutes, xp in fields:
        if EMPTY_PROMISE.search(content):
            raise ValueError(f"{label} promises assistance the app cannot deliver. Give the challenge now.")
        for claim in XP_CLAIM.findall(content):
            if int(claim.replace(",", "")) != xp:
                raise ValueError(f"{label} claims {claim} XP but the actual reward is {xp} XP.")
        if minutes is not None:
            for claim in MINUTE_CLAIM.findall(content):
                if int(claim) != minutes:
                    raise ValueError(f"{label} claims {claim} minutes but the actual duration is {minutes} minutes.")



def validate_draft(
    raw_response: str,
    minimum: int,
    maximum: int,
    constraints: TaskConstraints,
    *,
    task: str,
) -> MissionResponse:
    """Check both the general draft structure and this task's limits."""
    try:
        draft = MissionDraft.model_validate_json(raw_response)
    except ValidationError as error:
        issue = error.errors(include_input=False)[0]
        if issue["type"] == "json_invalid":
            raise ValueError("Return one valid JSON object with no surrounding text.") from error
        if issue["type"] == "extra_forbidden":
            raise ValueError("Remove fields that are outside the mission draft schema.") from error
        field = ".".join(map(str, issue["loc"])) or "mission"
        raise ValueError(f"Fix {field}. {issue['msg']}") from error

    count = len(draft.objectives)
    if not minimum <= count <= maximum:
        expected = f"exactly {maximum}" if minimum == maximum else f"{minimum} to {maximum}"
        raise ValueError(f"Received {count} checkpoints. Return {expected} covering the complete task.")

    check_real_life_actions(task, draft)

    mission = MissionResponse.from_draft(
        draft,
        exact_duration_minutes=constraints.exact_minutes,
        max_duration_minutes=constraints.max_minutes,
    )
    check_content(task, mission, constraints.clock_target)
    return mission


def generate_mission(task: str) -> MissionResponse:
    """Generate a mission, with at most one retry for an invalid draft."""
    request = MissionRequest(task=task)
    constraints = extract_task_constraints(request.task)
    minimum, maximum = checkpoint_limits(request.task, constraints)
    schema = build_mission_schema(
        max_checkpoints=maximum,
        exact_duration_minutes=constraints.exact_minutes,
        max_duration_minutes=constraints.max_minutes,
    )
    schema["properties"]["objectives"]["minItems"] = minimum
    original_prompt = create_user_prompt(
        request.task,
        duration_minutes=constraints.exact_minutes,
        max_duration_minutes=constraints.max_minutes,
        clock_target=constraints.clock_target,
        max_checkpoints=maximum,
    )
    original_prompt += f"\nMinimum checkpoints: {minimum}"
    mug_task = MUG_TASK.fullmatch(request.task.strip())
    if mug_task:
        action = mug_task["action"]
        original_prompt += (
            f"\nUse this exact real_life_action: {action[0].upper()}{action[1:]}. "
            "Put the fiction in the description."
        )
    if constraints.clock_target and is_standalone_wake_up(request.task, constraints.clock_target):
        original_prompt += (
            "\nUse one checkpoint with duration_minutes: 2. Use this exact real_life_action: "
            f"Set your alarm {constraints.clock_target} and get out of bed when it rings. "
            "Put any jokes in the story. Do not add sleep, waiting, or morning chores."
        )
    if TIMED_WALK.fullmatch(request.task) and constraints.exact_minutes is not None:
        minutes = constraints.exact_minutes
        original_prompt += (
            f"\nUse one checkpoint with duration_minutes: {minutes}. "
            f"Use this exact real_life_action: Walk for {minutes} minutes. "
            "Spend every minute walking. Leave out preparation, pauses, and breaks."
        )
    prompt = original_prompt

    for attempt in range(2):
        try:
            raw_response = generate_response(system_prompt, prompt, schema)
        except LLMError as error:
            raise MissionGenerationError(str(error)) from error
        except APIError as error:
            raise MissionGenerationError("Ollama could not complete the request. Please try again.") from error

        try:
            return validate_draft(raw_response, minimum, maximum, constraints, task=request.task)
        except ValueError as error:
            if attempt == 1:
                raise MissionGenerationError(
                    f"Couldn't generate a valid quest after two attempts. {error}"
                ) from error
            prompt = f"{original_prompt}\nCorrection for the next draft: {error}"
