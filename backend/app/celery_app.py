"""Optional Celery worker. Start with:
    python -m celery -A app.celery_app.celery worker --pool=solo --loglevel=info
Requires a Redis server and CELERY_BROKER_URL in backend/.env."""
import os

from . import config  # noqa: F401  (loads .env)
from celery import Celery

from .services.jobs import run_analysis

celery = Celery("codecity", broker=os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/0"))
celery.conf.task_ignore_result = True


@celery.task(name="codecity.analyze")
def analyze_task(job_id, url, branch=None, token=None):
    run_analysis(job_id, url, branch, token)
