from celery import shared_task
from .email import send_postmark_email


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def send_email_async(self, *, to_email: str, subject: str, text_body: str, html_body: str = "") -> bool:
    try:
        return send_postmark_email(
            to_email=to_email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
        )
    except Exception as exc:
        raise self.retry(exc=exc)
