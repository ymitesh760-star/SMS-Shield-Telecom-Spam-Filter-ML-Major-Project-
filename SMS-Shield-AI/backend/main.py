import json
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB

from preprocessing import clean_sms_text

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "models"

MODEL_PATH = MODELS_DIR / "spam_model.pkl"
VECTORIZER_PATH = MODELS_DIR / "tfidf_vectorizer.pkl"
THRESHOLD_PATH = MODELS_DIR / "threshold_config.pkl"
METRICS_PATH = MODELS_DIR / "model_metrics.json"

app = FastAPI(
    title="SMS Shield AI API",
    description="Real-time SMS Spam Detection API powered by trained Multinomial Naive Bayes and TF-IDF",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load artifacts at startup
spam_model = joblib.load(MODEL_PATH)
tfidf_vectorizer = joblib.load(VECTORIZER_PATH)
threshold_config: dict[str, Any] = joblib.load(THRESHOLD_PATH)

with open(METRICS_PATH, "r", encoding="utf-8") as f:
    model_metrics: dict[str, Any] = json.load(f)

THRESHOLD = float(threshold_config.get("threshold", model_metrics.get("threshold", 0.5)))
MODEL_NAME = str(threshold_config.get("model_name", model_metrics.get("selected_model", "Multinomial Naive Bayes")))


class PredictRequest(BaseModel):
    message: str = Field(..., min_length=1, description="SMS message text to analyze")


class PredictResponse(BaseModel):
    message: str
    cleaned_text: str
    prediction: str
    is_spam: bool
    spam_probability: float
    not_spam_probability: float
    confidence: float
    threshold: float
    model_name: str


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    return {
        "status": "healthy",
        "model_loaded": spam_model is not None and tfidf_vectorizer is not None,
        "model_name": MODEL_NAME,
        "threshold": THRESHOLD,
    }


@app.get("/api/model-info")
def get_model_info() -> dict[str, Any]:
    return {
        "model_name": MODEL_NAME,
        "threshold": THRESHOLD,
        "vocabulary_size": len(getattr(tfidf_vectorizer, "vocabulary_", {})),
        "metrics": model_metrics,
    }


@app.post("/api/predict", response_model=PredictResponse)
def predict_sms(request: PredictRequest) -> PredictResponse:
    raw_message = request.message.strip()
    if not raw_message:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    cleaned = clean_sms_text(raw_message)
    features = tfidf_vectorizer.transform([cleaned])
    probabilities = spam_model.predict_proba(features)[0]

    # classes_ is [0, 1] where 0 = NOT SPAM, 1 = SPAM
    not_spam_prob = float(probabilities[0])
    spam_prob = float(probabilities[1])

    is_spam = spam_prob >= THRESHOLD
    prediction = "SPAM" if is_spam else "NOT SPAM"
    confidence = spam_prob if is_spam else not_spam_prob

    return PredictResponse(
        message=raw_message,
        cleaned_text=cleaned,
        prediction=prediction,
        is_spam=is_spam,
        spam_probability=round(spam_prob, 6),
        not_spam_probability=round(not_spam_prob, 6),
        confidence=round(confidence, 6),
        threshold=THRESHOLD,
        model_name=MODEL_NAME,
    )


DATASET_PATH = MODELS_DIR / "sms_spam_dataset.csv"


def _load_clean_dataset() -> tuple[pd.DataFrame, int]:
    df_raw = pd.read_csv(DATASET_PATH)
    df_clean = df_raw.drop_duplicates(subset=["text"]).reset_index(drop=True)
    if "clean_text" not in df_clean.columns:
        df_clean["clean_text"] = df_clean["text"].apply(clean_sms_text)
    if "message_length" not in df_clean.columns:
        df_clean["message_length"] = df_clean["text"].astype(str).str.len()
    return df_clean, len(df_raw)


@app.get("/api/dataset")
def get_dataset() -> dict[str, Any]:
    df_clean, raw_count = _load_clean_dataset()
    spam_count = int((df_clean["label"] == 1).sum())
    ham_count = int((df_clean["label"] == 0).sum())

    records = df_clean[["text", "label", "message_length", "clean_text"]].to_dict(orient="records")
    return {
        "raw_count": raw_count,
        "total_count": len(df_clean),
        "duplicates_removed": raw_count - len(df_clean),
        "spam_count": spam_count,
        "ham_count": ham_count,
        "records": records,
    }


@app.get("/api/analytics")
def get_analytics() -> dict[str, Any]:
    df_clean, _ = _load_clean_dataset()
    X_train, X_test, y_train, y_test = train_test_split(
        df_clean["clean_text"],
        df_clean["label"],
        test_size=0.2,
        random_state=42,
        stratify=df_clean["label"],
    )

    vec = TfidfVectorizer()
    X_train_vec = vec.fit_transform(X_train)
    X_test_vec = vec.transform(X_test)

    nb = MultinomialNB()
    nb.fit(X_train_vec, y_train)
    nb_preds = nb.predict(X_test_vec)

    lr = LogisticRegression(random_state=42, max_iter=1000)
    lr.fit(X_train_vec, y_train)
    lr_preds = lr.predict(X_test_vec)

    comparison = [
        {
            "model": "Multinomial Naive Bayes",
            "accuracy": round(float(accuracy_score(y_test, nb_preds)), 4),
            "precision": round(float(precision_score(y_test, nb_preds)), 4),
            "recall": round(float(recall_score(y_test, nb_preds)), 4),
            "f1_score": round(float(f1_score(y_test, nb_preds)), 4),
            "confusion_matrix": confusion_matrix(y_test, nb_preds).tolist(),
        },
        {
            "model": "Logistic Regression",
            "accuracy": round(float(accuracy_score(y_test, lr_preds)), 4),
            "precision": round(float(precision_score(y_test, lr_preds)), 4),
            "recall": round(float(recall_score(y_test, lr_preds)), 4),
            "f1_score": round(float(f1_score(y_test, lr_preds)), 4),
            "confusion_matrix": confusion_matrix(y_test, lr_preds).tolist(),
        },
    ]

    # Confusion matrix using the saved production model + threshold
    X_test_saved = tfidf_vectorizer.transform(X_test)
    probs = spam_model.predict_proba(X_test_saved)[:, 1]
    saved_preds = (probs >= THRESHOLD).astype(int)
    cm = confusion_matrix(y_test, saved_preds).tolist()

    # Threshold sweep for Precision-Recall / Threshold visualization
    threshold_sweep = []
    for t in [0.01, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 0.9]:
        t_preds = (probs >= t).astype(int)
        threshold_sweep.append(
            {
                "threshold": t,
                "precision": round(float(precision_score(y_test, t_preds, zero_division=0)), 4),
                "recall": round(float(recall_score(y_test, t_preds, zero_division=0)), 4),
                "f1": round(float(f1_score(y_test, t_preds, zero_division=0)), 4),
            }
        )

    # Message length histogram buckets
    bins = [0, 30, 60, 90, 120, 160, 300]
    labels = ["0-30", "31-60", "61-90", "91-120", "121-160", "160+"]
    df_clean["len_bucket"] = pd.cut(df_clean["message_length"], bins=bins, labels=labels, right=True)
    length_dist = []
    for b in labels:
        sub = df_clean[df_clean["len_bucket"] == b]
        length_dist.append(
            {
                "bucket": b,
                "spam": int((sub["label"] == 1).sum()),
                "ham": int((sub["label"] == 0).sum()),
            }
        )

    return {
        "comparison": comparison,
        "confusion_matrix": cm,
        "test_size": int(len(y_test)),
        "train_size": int(len(y_train)),
        "selected_threshold": THRESHOLD,
        "threshold_sweep": threshold_sweep,
        "length_distribution": length_dist,
    }
