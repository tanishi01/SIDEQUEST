"""FastAPI endpoints for the SIDEQUEST frontend."""

import logging
from collections import deque
from contextlib import contextmanager
from threading import Lock
from time import monotonic

from config import CORS_ORIGINS, MISSION_MAX_CONCURRENT, MISSION_REQUESTS_PER_MINUTE

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from openai import APIConnectionError, APITimeoutError, NotFoundError

from llm import LLMError
from mission_generator import MissionGenerationError, generate_mission
from schemas import MissionRequest, MissionResponse


logger = logging.getLogger(__name__)
app = FastAPI(title="SIDEQUEST API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


# Shared by all request threads in the single API worker.
_request_lock = Lock()
_recent_requests = deque()
_active_requests = 0


@contextmanager
def generation_slot():
    """Limit accepted generations and release capacity even when generation fails."""
    global _active_requests
    with _request_lock:
        now = monotonic()
        while _recent_requests and now - _recent_requests[0] >= 60:
            _recent_requests.popleft()
        if MISSION_MAX_CONCURRENT and _active_requests >= MISSION_MAX_CONCURRENT:
            raise HTTPException(
                status_code=429,
                detail="The alien is handling another quest. Please retry shortly.",
                headers={"Retry-After": "10"},
            )
        if MISSION_REQUESTS_PER_MINUTE and len(_recent_requests) >= MISSION_REQUESTS_PER_MINUTE:
            wait = max(1, int(60 - (now - _recent_requests[0])) + 1)
            raise HTTPException(
                status_code=429,
                detail="The alien needs a short breather. Please retry in a minute.",
                headers={"Retry-After": str(wait)},
            )
        if MISSION_REQUESTS_PER_MINUTE:
            _recent_requests.append(now)
        _active_requests += 1
    try:
        yield
    finally:
        with _request_lock:
            _active_requests -= 1


@app.get("/health")
def health() -> dict[str, str]:
    """Report that the API process is running."""
    return {"status": "ok"}


@app.post("/api/generate-mission", response_model=MissionResponse)
def create_mission(request: MissionRequest) -> MissionResponse:
    """Generate a quest using the local Ollama pipeline."""
    try:
        with generation_slot():
            return generate_mission(request.task)
    except HTTPException:
        raise
    except MissionGenerationError as error:
        # The generator wraps transport errors. Check their original SDK type.
        cause = error.__cause__
        if isinstance(cause, LLMError):
            cause = cause.__cause__

        code = status.HTTP_502_BAD_GATEWAY
        if isinstance(cause, APITimeoutError):
            code = status.HTTP_504_GATEWAY_TIMEOUT
        elif isinstance(cause, (APIConnectionError, NotFoundError)):
            code = status.HTTP_503_SERVICE_UNAVAILABLE
        raise HTTPException(status_code=code, detail=str(error)) from error
    except Exception as error:
        logger.exception("Unexpected mission generation failure")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="SIDEQUEST hit an unexpected error. Please try again.",
        ) from error
