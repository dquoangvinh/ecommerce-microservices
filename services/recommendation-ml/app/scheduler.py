"""Fixed-schedule auto-retrain for the BPR recommendation model.

Uses APScheduler to periodically retrain the model so that new users
and interactions are incorporated without manual admin intervention.
Default schedule: every Sunday at 03:00.
"""

import logging

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

from app.config import settings

logger = logging.getLogger(__name__)

_scheduler: BackgroundScheduler | None = None


def _retrain_job() -> None:
    """Scheduled job that triggers model retraining."""
    from app.main import training_service

    status = training_service.get_status()
    if status["status"] == "training":
        logger.info("Auto-retrain skipped: training already in progress")
        return

    logger.info("Auto-retrain started (scheduled)")
    training_service.train_async()


def start_scheduler() -> None:
    """Start the auto-retrain scheduler if enabled."""
    global _scheduler

    if not settings.auto_retrain_enabled:
        logger.info("Auto-retrain scheduler disabled")
        return

    _scheduler = BackgroundScheduler()
    _scheduler.add_job(
        _retrain_job,
        trigger=CronTrigger(
            day_of_week=settings.auto_retrain_day_of_week,
            hour=settings.auto_retrain_hour,
            minute=settings.auto_retrain_minute,
        ),
        id="auto_retrain",
        name="Auto-retrain BPR model",
        replace_existing=True,
    )
    _scheduler.start()

    logger.info(
        "Auto-retrain scheduler started: every %s at %02d:%02d",
        settings.auto_retrain_day_of_week,
        settings.auto_retrain_hour,
        settings.auto_retrain_minute,
    )


def stop_scheduler() -> None:
    """Shut down the scheduler gracefully."""
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
        logger.info("Auto-retrain scheduler stopped")
