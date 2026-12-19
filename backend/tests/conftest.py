import os

# Settings are read from the environment; tests must not depend on a real .env.
os.environ["DATABASE_URL"] = "postgresql+asyncpg://test:test@localhost/test"
os.environ["CORS_ORIGINS"] = "http://allowed.test"
os.environ["SESSION_SECRET"] = "test-secret"
