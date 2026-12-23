# SIDEQUEST

**Your ordinary life. An extraordinary adventure.**

[🎮 Play the Live Demo](https://8000-01mah522r7mbrg29asa4ddxysz-app.studios.litng.ai)

SIDEQUEST is an AI-powered productivity RPG that turns everyday tasks into playable missions. A mischievous alien companion adds absurd stories to real-world objectives, making chores, studying and other everyday activities a little more fun.

> The demo runs on a free Lightning AI Studio and may be temporarily unavailable when the Studio sleeps.

## Features

- AI-generated mission titles, alien storytelling and practical real-world objectives.
- One to five dynamic checkpoints with estimated durations, XP and unlockable achievements.
- Interactive 3D objects, an animated alien companion, particle effects and scroll-driven scenes.
- Responsive layout, session recovery and retry support for interrupted generation.
- Structured mission validation, calculated XP and duration totals, and a controlled generation retry.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, Three.js, React Three Fiber, GSAP, Lenis |
| Backend | Python, FastAPI, Pydantic |
| AI | Ollama, Llama 3.2, OpenAI-compatible API |
| Hosting | Lightning AI — frontend and backend hosted together |

## Architecture

```text
React / 3D frontend
        |
        v
FastAPI → Mission generation and validation
        |
        v
Ollama → Llama 3.2
```

The frontend sends a task to FastAPI. Ollama generates a structured mission draft, which Python validates before calculating its duration and XP and returning it to the browser. Mission progress is saved in the browser session.

## Local setup

Requirements include Node.js 22.12+ (Node 24 recommended), npm, Python 3.13+, uv and Ollama.

1. Clone the repository and copy `.env.example` to `.env` in the project root. The template configures local API and Ollama endpoints with Llama 3.2.
2. Start Ollama and install the model:

   ```bash
   ollama pull llama3.2
   ```

   If Ollama is not already running, start `ollama serve` in a separate terminal first.

3. Start the backend:

   ```bash
   cd backend
   uv sync --locked
   uv run uvicorn main:app --reload
   ```

4. From the project root in another terminal, start the frontend:

   ```bash
   npm ci
   npm run dev -- --strictPort
   ```

Open [localhost:5173](http://localhost:5173/) to play. API documentation is available at [localhost:8000/docs](http://localhost:8000/docs).

To build the frontend, run `npm run build` from the project root.

## A note from the alien

Time estimates are approximate, and AI-generated objectives can occasionally be imperfect. Use your human judgment while completing quests.

**Everyday tasks. Legendary rewards.**
