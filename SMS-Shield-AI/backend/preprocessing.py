import re


def clean_sms_text(text: str) -> str:
    """
    Preprocess SMS text using the exact same logic as the Google Colab training notebook:
    - Lowercase the text
    - Replace non-alphanumeric characters with spaces
    - Collapse multiple whitespace characters into a single space and strip
    """
    if not text:
        return ""
    text = str(text).lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text
