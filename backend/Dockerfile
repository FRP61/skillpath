# Build from the repository root:  docker build -f backend/Dockerfile -t skillpath-api:<version> .
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 UV_COMPILE_BYTECODE=1
RUN pip install --no-cache-dir uv==0.13.7 && useradd --create-home --uid 10001 app

WORKDIR /srv/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --locked --no-dev --no-install-project
COPY backend/ ./

ENV PATH="/srv/backend/.venv/bin:$PATH"
USER app
EXPOSE 8000

# No settings are baked into the image: DATABASE_URL, CORS_ORIGINS and SESSION_SECRET come from
# the environment and the app refuses to start without them. --forwarded-allow-ips='*' trusts the
# platform's proxy headers (its addresses are not known in advance), so nothing in the app may
# trust the client IP. Migrations run before the server
# starts; with more than one instance, run them as a separate step instead.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*' --no-access-log"]
