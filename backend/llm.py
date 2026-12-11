"""Send structured chat requests to the configured Ollama model."""

from openai import APIConnectionError, APITimeoutError, NotFoundError, OpenAI

from config import OLLAMA_BASE_URL, OLLAMA_MODEL


class LLMError(RuntimeError):
    """A request to Ollama did not produce a usable response."""


base_url = OLLAMA_BASE_URL.rstrip("/")
if not base_url.endswith("/v1"):
    base_url += "/v1"

client = OpenAI(
    base_url=base_url,
    api_key="ollama",
    timeout=90.0,
    max_retries=0,
)


def generate_response(
    system_prompt: str,
    user_prompt: str,
    json_schema: dict,
    *,
    temperature: float = 0.6,
) -> str:
    """Send both prompts and return the model's raw JSON text."""
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]

    try:
        response = client.chat.completions.create(
            model=OLLAMA_MODEL,
            messages=messages,
            temperature=temperature,
            response_format={
                "type": "json_schema",
                "json_schema": {
                    "name": "sidequest_response",
                    "strict": True,
                    "schema": json_schema,
                },
            },
        )
    except APITimeoutError as error:
        raise LLMError("Ollama took too long to respond. Please try again.") from error
    except APIConnectionError as error:
        raise LLMError("Could not connect to Ollama. Check that it is running.") from error
    except NotFoundError as error:
        raise LLMError(
            f"Ollama could not find '{OLLAMA_MODEL}' at the configured endpoint. "
            "Check the model name and server URL."
        ) from error

    content = response.choices[0].message.content if response.choices else None
    if not content or not content.strip():
        raise LLMError("Ollama returned an empty response. Please try again.")

    return content
