"""FastAPI endpoints for the SIDEQUEST frontend."""

import logging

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
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health() -> dict[str, str]:
    """Report that the API process is running."""
    return {"status": "ok"}


@app.post("/api/generate-mission", response_model=MissionResponse)
def create_mission(request: MissionRequest) -> MissionResponse:
    """Generate a quest using the local Ollama pipeline."""
    try:
        return generate_mission(request.task)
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
