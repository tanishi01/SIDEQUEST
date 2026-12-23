# SIDEQUEST 1.0

SIDEQUEST turns everyday tasks into locally generated quests. The alien delivers the story, each checkpoint shows a real-world action, and completing checkpoints earns XP toward a trophy and achievement.

Version 1.0 is the frozen stable local prototype. See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for architecture, regression results, and deployment status.

## Local setup

Requirements are Node.js 20.19+ or 22.12+, npm, Python 3.13+, uv, and Ollama. A WebGL-capable browser displays the 3D world.

Keep the project-root `.env` for backend configuration. Git ignores this file and local secret files. For a fresh local setup, use:

```dotenv
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
```

If the model is missing, run `ollama pull llama3.2`. If Ollama is stopped, run `ollama serve` in its own terminal.

Start FastAPI from the project root:

```powershell
cd backend
uv sync
uv run uvicorn main:app --reload
```

Start Vite in a separate terminal from the project root:

```powershell
npm ci
npm run dev -- --strictPort
```

Open [SIDEQUEST](http://localhost:5173/). The backend's [Swagger UI](http://localhost:8000/docs) also lets you call the API directly. `GET /health` checks the API process. To test Ollama generation, send a task to `POST /api/generate-mission`.

## Play

Enter a task of up to 400 characters. Read the alien story and the **Your real-world objective** text at each checkpoint. Check off completed actions to earn their XP. Finish every checkpoint to unlock the trophy, then choose **Start another adventure** to clear the quest.

Move the pointer or drag the models to interact with the 3D scenes. On narrow screens, the scene sits above the checkpoint text. Cancelling a request stops the browser from waiting and keeps the task available. Ollama may still finish processing it.

## Build and preview

With the API still running, stop the Vite development server and run from the project root:

```powershell
npm run build
npm run preview -- --port 5173 --strictPort
```

Vite writes the production frontend to `dist/`. The default API base is `http://localhost:8000`. Set `VITE_API_URL` before starting Vite or before building to use a different API base. FastAPI defaults to loopback frontend origins on port 5173. Set CORS_ORIGINS for a hosted frontend.

## Production configuration (prepared, not deployed)

| Service | Configuration |
| --- | --- |
| Vercel | Project root, Vite preset, Node.js 24.x, `npm ci`, `npm run build`, output `dist`. Set `VITE_API_URL` to the public HTTPS FastAPI URL. |
| Railway FastAPI | Root `/backend`, config file `/backend/railway.toml`. Dockerfile uses Python 3.13 and the existing uv lockfile. Enable a public HTTPS domain targeting the assigned PORT. |
| Railway Ollama | Root `/ollama`, config file `/ollama/railway.toml`. Mount a persistent Railway volume at `/models`. Keep this service private with no public domain or TCP proxy. |

Set these Railway FastAPI variables in the service dashboard (replace the example hostnames):

```dotenv
LLM_PROVIDER=ollama
OLLAMA_MODEL=llama3.2
OLLAMA_BASE_URL=http://ollama.railway.internal:11434
CORS_ORIGINS=https://your-sidequest.vercel.app
MISSION_REQUESTS_PER_MINUTE=6
MISSION_MAX_CONCURRENT=1
```

Use the actual private hostname of the Ollama service. The Ollama startup script downloads the unchanged Llama 3.2 model onto the volume before relying on it for generation. Keep both Railway services in the same environment. The API limits are global per process, with a single worker and replica; excess requests receive HTTP 429 and can be retried. Local defaults retain existing behavior. CORS restricts browser origins but does not authenticate callers. A public API can still receive direct requests, and quotas reset when its worker restarts.

Only the API URL is exposed to the browser. Keep private service addresses and credentials in Railway variables. Before granting public access, verify that the selected Railway resources can run Llama 3.2 and that generation completes within the existing request timeout. No hosting service has been provisioned or tested remotely.

## Known limits

- Llama 3.2 can produce generic jokes or invent details. The backend checks structure, totals, and specific known content problems. A failed draft gets one retry, then an error if it still fails.
- Duration estimates and intent are model-dependent. Recent tests included a five-minute key placement with extra steps and an eight-minute two-shirt fold with invented ironing. Emotional inputs still use the mission format, and replies may feel more demanding than intended.
- The app requires a reachable Ollama instance. Generation can take longer when a draft needs a retry. Quest progress stays in the current page session.
- The release build uses a large JS bundle. Narrow-screen layout was tested in a browser, with physical-device touch behavior still to verify.
- Deployment configuration is prepared for Vercel and Railway. Hosting and target-environment verification remain pending.
