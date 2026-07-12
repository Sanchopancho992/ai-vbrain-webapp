from celery import Celery


"""
Celery is the service which allows multiple tasks to be ran concurrently and in the background.
This makes the app non-blocking, as it can respond to other requests whilst longer tasks run in the background.
"""
celery_app = Celery(
    "worker",
    broker="redis://redis:6379/0",
    backend="redis://redis:6379/0"
)

import app.tasks.worker_tasks  

def route_tasks(name, *args, **kwargs):
    if name.startswith("app.tasks.worker_tasks."):
        return {"queue": "default"}
    return None

celery_app.conf.task_routes = route_tasks

