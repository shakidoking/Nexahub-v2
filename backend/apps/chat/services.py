import re

# Mirrors frontend/src/services/mockAdapter.ts KENYA_PHONE_REGEX
KENYA_PHONE_REGEX = re.compile(r"(?:\+?254|0)[17]\d{2}[\s-]?\d{3}[\s-]?\d{3}")


def is_permitted_pair(my_role: str, other_role: str) -> bool:
    """Block seeker-to-seeker chat threads."""
    return not (my_role == "seeker" and other_role == "seeker")


def mask_phone_numbers(raw: str) -> tuple[str, bool]:
    masked_text, count = KENYA_PHONE_REGEX.subn("[number hidden — stay on Nexa Hub]", raw or "")
    return masked_text, count > 0
