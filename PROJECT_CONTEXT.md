# SIDEQUEST 1.0 project context

## Release status

The 1.0 feature set, design, prompts, and model are frozen as the stable local prototype. The 2026-12-11 browser regression verified the local workflow. Later prompt-only playtests exposed the output limitations below. The frontend package version is 1.0.0.

## Architecture

| Layer | Responsibility |
| --- | --- |
| React and Vite | Input, loading and cancellation, error recovery, quest state, and rewards. The browser posts the task to FastAPI. |
| Three.js, React Three Fiber, Drei, GSAP ScrollTrigger, and Lenis | Procedural interactive scenes, alien companion, camera and particle transitions, and reversible scrolling. A mission maps its one to five checkpoints to the existing model themes. |
| FastAPI | `GET /health` for process liveness and `POST /api/generate-mission` for quests. Request validation rejects blank, invalid, or over-400-character input. |
| Ollama and Llama 3.2 | Local structured mission drafts through the OpenAI-compatible endpoint. The model supplies separate story and practical-action text. |
| Pydantic and mission generator | Check the draft structure, checkpoint count, task-specific timing, and targeted content rules. Python computes total duration and XP. One correction attempt is allowed after an invalid draft. Service errors can fail immediately. |

Work starts in `src/main.jsx` and `src/mission.js`. The mission route in `backend/main.py` calls `backend/mission_generator.py` and shares the contract in `backend/schemas.py`. `backend/prompts.py` defines the model instructions and `backend/llm.py` handles the Ollama request. Task, mission, and checkpoint progress persist in sessionStorage; interrupted requests offer retry.

## Setup

Use Node.js 20.19+ or 22.12+, npm, Python 3.13+, uv, and Ollama with `llama3.2` installed. Configure `LLM_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://localhost:11434`, and `OLLAMA_MODEL=llama3.2` in the project-root `.env`. Start Ollama if needed. From `backend/`, run `uv sync` and `uv run uvicorn main:app --reload`. From the project root, run `npm ci` and `npm run dev -- --strictPort`. Play at [localhost:5173](http://localhost:5173/). See [README.md](README.md) for build and preview commands.

## Local regression coverage

| Check | Result |
| --- | --- |
| Live browser → Vite → FastAPI → Ollama | Passed. The 20-minute walk generated “Step Up Your Stride (Literally)” with one checkpoint. The story was “Leave the couch behind and get walking!” and the practical action was “Walk for 20 minutes.” |
| Duration, XP, and achievement | Passed. The live quest showed 20 minutes, awarded 5 XP, and displayed “Walk Like an Alien (20 minutes)” with the trophy after completion. |
| Dynamic quests | Browser fixtures rendered one, two, three, four, and five checkpoints, with correct preview, partial/final XP, and reset. |
| Validation and retry | Controlled tests rejected malformed drafts, an unsupported promise, off-task walking prep and breaks, and conflicting duration or XP. Verified one successful correction and failure after two invalid drafts. |
| API and browser errors | Health, allowed and disallowed CORS origins, five invalid inputs, simulated upstream unavailability and timeout, and sanitized unexpected errors passed. The browser showed the failure message, retained input, and let a pending fixture be cancelled without displaying a quest. |
| 3D and scrolling | Observed the scene model rotate on drag. Scrolled forward to the rendered trophy and back to the checkpoint. Restart cleared the mission and returned to the terminal. No warnings or errors were observed in the live browser flow. |
| Responsive layout | A 390 px browser frame showed the canvas and checkpoint action, with no horizontal overflow and a working completion control. Physical-device touch remains unverified. |
| Production build | Passed. Main JavaScript was about 1.41 MB minified and 416 kB gzip. Vite emitted its large-chunk warning. |

## Known limitations

- Local defaults remain available; production deployment configuration is prepared for Vercel and Railway with private Ollama networking, configurable CORS, and single-worker rate/concurrency limits. Deployment verification remains pending. See README.md.
- The prompt asks for gentle, optional objectives on emotional inputs and realistic estimates on everyday actions. Both still use the normal mission response. Observed drafts sometimes add unrequested steps, overestimate effort, or use an overly demanding tone.
- The 20-minute walking constraint remains enforced. Structured validation and targeted checks cannot guarantee the practical action is complete or sensible. Cancellation stops browser waiting and can leave local inference running.
- The latest prompt tests returned one minute for putting away a mug, five minutes with extra steps for putting keys on a table, and eight minutes with invented ironing for folding two shirts.
- Git tracks source and dependency lockfiles. Local environment files, secret files, virtual environments, installed dependencies, caches, and build output are excluded.
