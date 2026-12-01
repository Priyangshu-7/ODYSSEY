# Odyssey

**A practical travel plan, starting with a question.**

Odyssey is an AI travel planner. Describe a trip in everyday language and it brings together flight-status information, hotel research, and a tailored itinerary in a simple web app.

**Live app:** [odyssey-zivo.onrender.com](https://odyssey-zivo.onrender.com/)

## What it does

- Finds live flight-status information through AviationStack.
- Researches hotel options with Tavily.
- Creates a day-by-day itinerary and final trip summary with Groq.
- Saves conversation state in PostgreSQL so a trip can continue in the same thread.

Odyssey does not book flights or hotels. Flight-status data may not include ticket prices; check availability and prices with providers before making plans.

## How it works

The FastAPI app serves the web interface and accepts trip requests. A LangGraph workflow processes each request through flight search, hotel research, itinerary generation, and a final response. PostgreSQL stores graph checkpoints.

**Stack:** Python 3.11 · FastAPI · LangGraph · Groq · Tavily · AviationStack · PostgreSQL · HTML/CSS/JavaScript

## Get started

### Requirements

- Python 3.11
- A PostgreSQL database reachable from your machine, with SSL enabled
- API credentials for Groq and Tavily
- An AviationStack API key for live flight information (optional)

### Install

```bash
git clone <repository-url>
cd <repository-directory>
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

On Windows, create the environment with `py -3.11 -m venv .venv` and activate it with `.venv\Scripts\activate`.

Create a `.env` file in the project root:

```dotenv
GROQ_API_KEY=your_groq_api_key
TAVILY_API_KEY=your_tavily_api_key
DATABASE_URL=your_postgresql_connection_url

# Optional: enables live flight-status lookup.
AVIATIONSTACK_API_KEY=your_aviationstack_api_key

# Optional: origin used when a request only names a destination. Defaults to CCU.
DEFAULT_ORIGIN_IATA=CCU
```

Keep `.env` private; never commit credentials to GitHub. `DATABASE_URL` should be a PostgreSQL connection URL for an SSL-enabled database.

Start the app:

```bash
python app.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000).

## Docker

Install and start Docker Desktop first. From the project root, build and run the app:

```bash
docker build -t odyssey .
docker run --rm --name odyssey -p 8000:8000 --env-file .env odyssey
```

Open [http://localhost:8000](http://localhost:8000). The `.dockerignore` file excludes environment files from the build context; credentials are supplied to the container at runtime.

## API

`GET /health` checks that the API is responding.

`POST /api/travel` accepts a trip request and, optionally, a thread ID:

```bash
curl -X POST http://127.0.0.1:8000/api/travel \
  -H "Content-Type: application/json" \
  -d '{"message":"Plan 5 days in Japan from Kolkata with comfortable hotels","thread_id":"my-trip"}'
```

The response includes the final answer, thread ID, flight and hotel results, itinerary, and LLM call count.

## LangSmith tracing (optional)

Add these settings to `.env` to send traces to LangSmith:

```dotenv
LANGSMITH_TRACING=true
LANGSMITH_API_KEY=your_langsmith_api_key
LANGSMITH_ENDPOINT=https://api.smith.langchain.com
LANGSMITH_AGENT_ID=odyssey-travel-planner
LANGSMITH_AGENT_ENVIRONMENT=local
```

When using the agent ID and environment, do not also set `LANGSMITH_PROJECT`.

## Project layout

```text
app.py              FastAPI app and HTTP routes
backend.py          LangGraph workflow and PostgreSQL checkpointing
tools/              Flight-status and hotel-search integrations
Frontend/           Web interface
requirements.txt    Python dependencies
Dockerfile          Container configuration
```

## License

MIT — see [LICENSE](LICENSE).
