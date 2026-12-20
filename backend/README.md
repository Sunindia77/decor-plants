# Decor-Plants Python Backend

FastAPI backend service for the Decor-Plants application.

## Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python run.py
```

The API runs at `http://127.0.0.1:8000`.

## Next.js integration

Set `PYTHON_BACKEND_URL=http://127.0.0.1:8000` in frontend `.env.local`.
The compatibility proxy is available at `/api/backend/*`.
