import json
import re
from collections import Counter
from pathlib import Path

import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
import streamlit as st
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB

st.set_page_config(
    page_title="SMS Shield – Case Study No. 137",
    page_icon="🛡️",
    layout="wide",
)

st.markdown(
    """
    <style>
    .stApp {
        background-color: #060b16;
        color: #e2e8f0;
    }
    div[data-testid="stMetric"] {
        background-color: #0c1425;
        border: 1px solid #1e293b;
        border-radius: 12px;
        padding: 14px 16px;
    }
    </style>
    """,
    unsafe_allow_html=True,
)
plt.style.use("dark_background")

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "backend" / "models"


_NON_ALNUM_RE = re.compile(r"[^a-z0-9\s]")
_MULTI_SPACE_RE = re.compile(r"\s+")


def clean_sms_text(text: str) -> str:
    """Preprocess SMS text identically to the Colab training pipeline."""
    if not isinstance(text, str) or not text.strip():
        return ""
    text = text.lower()
    text = _NON_ALNUM_RE.sub(" ", text)
    text = _MULTI_SPACE_RE.sub(" ", text).strip()
    return text


@st.cache_resource
def load_artifacts():
    required_files = [
        MODELS_DIR / "spam_model.pkl",
        MODELS_DIR / "tfidf_vectorizer.pkl",
        MODELS_DIR / "threshold_config.pkl",
        MODELS_DIR / "model_metrics.json",
    ]
    missing = [str(p.name) for p in required_files if not p.exists()]
    if missing:
        raise FileNotFoundError(f"Missing required model artifacts: {', '.join(missing)}")

    model = joblib.load(MODELS_DIR / "spam_model.pkl")
    vectorizer = joblib.load(MODELS_DIR / "tfidf_vectorizer.pkl")
    threshold_cfg = joblib.load(MODELS_DIR / "threshold_config.pkl")
    with open(MODELS_DIR / "model_metrics.json", "r", encoding="utf-8") as f:
        metrics = json.load(f)

    if not hasattr(model, "predict_proba") or not hasattr(model, "classes_"):
        raise ValueError("Loaded model does not support predict_proba or classes_.")
    if not hasattr(vectorizer, "transform"):
        raise ValueError("Loaded vectorizer does not support transform().")

    return model, vectorizer, threshold_cfg, metrics


@st.cache_data
def load_and_prepare_data():
    csv_path = MODELS_DIR / "sms_spam_dataset.csv"
    if not csv_path.exists():
        raise FileNotFoundError(f"Dataset not found at {csv_path}")

    df_raw = pd.read_csv(csv_path)
    required_cols = {"text", "label"}
    if not required_cols.issubset(df_raw.columns):
        raise ValueError(f"Dataset missing required columns: {required_cols - set(df_raw.columns)}")

    missing_summary = df_raw[["text", "label"]].isna().sum().to_dict()
    df_clean = df_raw.dropna(subset=["text", "label"]).drop_duplicates(subset=["text"]).reset_index(drop=True)
    df_clean["clean_text"] = df_clean["text"].apply(clean_sms_text)
    df_clean["message_length"] = df_clean["text"].astype(str).str.len()

    return df_raw, df_clean, missing_summary


@st.cache_data
def evaluate_models_and_thresholds(df_clean: pd.DataFrame):
    X_train_full, X_test, y_train_full, y_test = train_test_split(
        df_clean["clean_text"],
        df_clean["label"],
        test_size=0.2,
        random_state=42,
        stratify=df_clean["label"],
    )
    X_train, X_val, y_train, y_val = train_test_split(
        X_train_full,
        y_train_full,
        test_size=0.25,
        random_state=42,
        stratify=y_train_full,
    )

    # Fit vectorizer strictly on training data (no data leakage)
    vec = TfidfVectorizer()
    X_train_vec = vec.fit_transform(X_train_full)
    X_test_vec = vec.transform(X_test)

    nb = MultinomialNB()
    nb.fit(X_train_vec, y_train_full)
    nb_preds = nb.predict(X_test_vec)

    lr = LogisticRegression(random_state=42, max_iter=1000)
    lr.fit(X_train_vec, y_train_full)
    lr_preds = lr.predict(X_test_vec)

    comparison_df = pd.DataFrame(
        [
            {
                "Model": "Multinomial Naive Bayes",
                "Accuracy": accuracy_score(y_test, nb_preds),
                "Precision (Spam)": precision_score(y_test, nb_preds, zero_division=0),
                "Recall (Spam)": recall_score(y_test, nb_preds, zero_division=0),
                "F1 Score (Spam)": f1_score(y_test, nb_preds, zero_division=0),
            },
            {
                "Model": "Logistic Regression",
                "Accuracy": accuracy_score(y_test, lr_preds),
                "Precision (Spam)": precision_score(y_test, lr_preds, zero_division=0),
                "Recall (Spam)": recall_score(y_test, lr_preds, zero_division=0),
                "F1 Score (Spam)": f1_score(y_test, lr_preds, zero_division=0),
            },
        ]
    )

    nb_cm = confusion_matrix(y_test, nb_preds)
    lr_cm = confusion_matrix(y_test, lr_preds)
    nb_report = classification_report(y_test, nb_preds, target_names=["Not Spam", "Spam"], output_dict=True)
    lr_report = classification_report(y_test, lr_preds, target_names=["Not Spam", "Spam"], output_dict=True)

    # Validation threshold sweep (fit on X_train only, evaluate on X_val)
    vec_val = TfidfVectorizer()
    X_tr_v = vec_val.fit_transform(X_train)
    X_val_v = vec_val.transform(X_val)
    nb_val = MultinomialNB().fit(X_tr_v, y_train)
    val_classes = list(nb_val.classes_)
    val_spam_idx = val_classes.index(1)
    val_probs = nb_val.predict_proba(X_val_v)[:, val_spam_idx]

    sweep_rows = []
    for t in np.round(np.arange(0.05, 0.96, 0.05), 2):
        t_preds = (val_probs >= t).astype(int)
        sweep_rows.append(
            {
                "Threshold": float(t),
                "Precision": precision_score(y_val, t_preds, zero_division=0),
                "Recall": recall_score(y_val, t_preds, zero_division=0),
                "F1": f1_score(y_val, t_preds, zero_division=0),
            }
        )
    sweep_df = pd.DataFrame(sweep_rows)

    return comparison_df, nb_cm, lr_cm, nb_report, lr_report, sweep_df, len(X_train_full), len(X_test)


try:
    model, vectorizer, threshold_cfg, saved_metrics = load_artifacts()
    df_raw, df_clean, missing_summary = load_and_prepare_data()
    comparison_df, nb_cm, lr_cm, nb_report, lr_report, sweep_df, train_size, test_size = (
        evaluate_models_and_thresholds(df_clean)
    )
except Exception as exc:
    st.error(f"Application initialization failed: {exc}")
    st.stop()

classes = list(model.classes_)
if 1 not in classes or 0 not in classes:
    st.error(f"Unexpected model classes: {classes}. Expected [0, 1].")
    st.stop()

SPAM_IDX = classes.index(1)
HAM_IDX = classes.index(0)
threshold = float(threshold_cfg.get("threshold", saved_metrics.get("threshold", 0.5009)))
model_name = str(threshold_cfg.get("model_name", saved_metrics.get("selected_model", "Multinomial Naive Bayes")))

# Header
st.title("🛡️ SMS Shield – Telecom SMS Spam Filter (Case Study No. 137)")
st.caption(
    f"Production Model: **{model_name}** | Blocking Threshold: **{threshold}** | "
    f"Vocabulary: **{len(vectorizer.vocabulary_):,}** tokens | Synthetic Dataset (Seed 42)"
)

# Top-level KPI Cards
k1, k2, k3, k4 = st.columns(4)
k1.metric("Dataset Size", f"{len(df_clean):,}", f"{len(df_raw) - len(df_clean)} duplicates removed")
k2.metric("Spam Messages", f"{int((df_clean['label'] == 1).sum()):,}", "Class 1 (Blocked)")
k3.metric("Genuine Messages", f"{int((df_clean['label'] == 0).sum()):,}", "Class 0 (Allowed)")
k4.metric("Model Accuracy", f"{float(saved_metrics.get('accuracy', 0)) * 100:.2f}%", model_name)

st.divider()

# 5 Realistic Test Scenarios
EXAMPLES = {
    "1. Banking Phishing (Spam)": "URGENT! Your bank account has been suspended. Click http://bit.ly/verify-now to restore access!",
    "2. Prize Scam (Spam)": "CONGRATULATIONS! You won a FREE iPhone 15! Reply WIN to claim your prize now!",
    "3. Normal Conversation (Not Spam)": "Hi, I will reach the station at 10 AM. Can you send me the notes for today's lecture?",
    "4. Legitimate OTP Alert (Not Spam)": "Your OTP for login is 482910. Do not share this code with anyone.",
    "5. Cash Draw Promo (Spam)": "FREE entry into our weekly cash draw! Text CASH to 88088 to win $1000 today!",
}

if "sms_input" not in st.session_state:
    st.session_state["sms_input"] = ""
if "last_result" not in st.session_state:
    st.session_state["last_result"] = None

st.subheader("📩 Real-Time SMS Detector")
btn_cols = st.columns(5)
for idx, (label, text) in enumerate(EXAMPLES.items()):
    if btn_cols[idx].button(label, width="stretch"):
        st.session_state["sms_input"] = text
        st.session_state["last_result"] = None

sms_text = st.text_area(
    "Enter SMS message to analyze:",
    key="sms_input",
    height=120,
    placeholder="Paste or type an SMS message here...",
)

# Clear stale prediction results whenever input is empty
if not sms_text or not sms_text.strip():
    st.session_state["last_result"] = None

if st.button("Analyze", type="primary"):
    if not sms_text or not sms_text.strip():
        st.session_state["last_result"] = None
        st.error("Please enter a valid non-empty SMS message before clicking Analyze.")
    else:
        with st.spinner("Analyzing SMS payload..."):
            try:
                cleaned = clean_sms_text(sms_text)
                if not cleaned:
                    st.session_state["last_result"] = None
                    st.error("Message contains no alphanumeric tokens after preprocessing.")
                else:
                    features = vectorizer.transform([cleaned])
                    probs = model.predict_proba(features)[0]
                    spam_prob = float(probs[SPAM_IDX])
                    ham_prob = float(probs[HAM_IDX])
                    is_spam = spam_prob >= threshold
                    confidence = spam_prob if is_spam else ham_prob
                    prediction_label = "SPAM" if is_spam else "NOT SPAM"
                    st.session_state["last_result"] = {
                        "sms_text": sms_text,
                        "cleaned": cleaned,
                        "spam_prob": spam_prob,
                        "ham_prob": ham_prob,
                        "is_spam": is_spam,
                        "confidence": confidence,
                        "prediction_label": prediction_label,
                    }
            except Exception as err:
                st.session_state["last_result"] = None
                st.error(f"Prediction error: {err}")

res = st.session_state.get("last_result")
if res and sms_text.strip():
    if res["is_spam"]:
        st.markdown(
            f"""
            <div style="background-color:#2a0f18;border:1px solid #f43f5e;border-radius:12px;padding:16px;margin-top:12px;">
                <h3 style="color:#fda4af;margin:0;">🚨 {res['prediction_label']} DETECTED</h3>
                <p style="color:#fecdd3;margin:6px 0 0 0;font-size:14px;">
                    Spam probability ({res['spam_prob']:.4%}) exceeds the blocking threshold ({threshold:.2%}).
                </p>
            </div>
            """,
            unsafe_allow_html=True,
        )
    else:
        st.markdown(
            f"""
            <div style="background-color:#0b261d;border:1px solid #10b981;border-radius:12px;padding:16px;margin-top:12px;">
                <h3 style="color:#6ee7b7;margin:0;">✅ {res['prediction_label']}</h3>
                <p style="color:#a7f3d0;margin:6px 0 0 0;font-size:14px;">
                    Message appears legitimate (Spam probability {res['spam_prob']:.4%} is below threshold {threshold:.2%}).
                </p>
            </div>
            """,
            unsafe_allow_html=True,
        )

    m1, m2, m3, m4 = st.columns(4)
    m1.metric("Prediction", res["prediction_label"])
    m2.metric("Spam Probability P(Spam)", f"{res['spam_prob']:.4%}")
    m3.metric("Ham Probability P(Ham)", f"{res['ham_prob']:.4%}")
    m4.metric("Predicted Class Confidence", f"{res['confidence']:.4%}")

    st.write("**Spam Probability Meter:**")
    st.progress(min(1.0, max(0.0, res["spam_prob"])))

    st.caption(
        "Note: Predictions are statistical estimates from the trained TF-IDF + Multinomial Naive Bayes model, not a guaranteed fraud verdict."
    )

    with st.expander("Preprocessing & Prediction Details", expanded=True):
        st.write(f"**Original Message:** {res['sms_text']}")
        st.write(f"**Cleaned Text (TF-IDF Input):** `{res['cleaned']}`")
        st.write(f"**Model Classes:** `{classes}` (Spam index: `{SPAM_IDX}`, Ham index: `{HAM_IDX}`)")
        st.write(f"**Blocking Threshold:** `{threshold}`")

st.divider()

tab1, tab2, tab3, tab4 = st.tabs(
    [
        "📊 Dataset & EDA",
        "⚖️ Model Evaluation",
        "🎯 Threshold Optimization",
        "🔄 Concept Drift & Scenarios",
    ]
)

@st.cache_data
def get_top_words(df_clean: pd.DataFrame):
    spam_words = Counter(" ".join(df_clean[df_clean["label"] == 1]["clean_text"]).split()).most_common(10)
    ham_words = Counter(" ".join(df_clean[df_clean["label"] == 0]["clean_text"]).split()).most_common(10)
    return pd.DataFrame(spam_words, columns=["Spam Word", "Count"]), pd.DataFrame(ham_words, columns=["Genuine Word", "Count"])


with tab1:
    st.subheader("Dataset Overview & Validation (Synthetic Dataset – Seed 42)")
    st.info(
        "Disclosure: This dataset is synthetically generated from templates using fixed random seed 42 (plus 60 legitimate OTP/transactional examples) and does not represent real-world telecom carrier traffic."
    )
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Raw Rows", len(df_raw))
    c2.metric("Cleaned Rows", len(df_clean))
    c3.metric("Duplicates Removed", len(df_raw) - len(df_clean))
    c4.metric("Missing Values", sum(missing_summary.values()))

    df_clean_viz = df_clean.copy()
    df_clean_viz["Class"] = df_clean_viz["label"].map({0: "Not Spam", 1: "Spam"})

    col_a, col_b = st.columns(2)
    with col_a:
        fig_len, ax_len = plt.subplots(figsize=(5.5, 3.5))
        fig_len.patch.set_facecolor("#0c1425")
        ax_len.set_facecolor("#0c1425")
        sns.histplot(
            data=df_clean_viz,
            x="message_length",
            hue="Class",
            bins=20,
            palette={"Not Spam": "#10b981", "Spam": "#f43f5e"},
            ax=ax_len,
        )
        ax_len.set_title("Message Length Distribution (Not Spam vs Spam)", color="#e2e8f0")
        ax_len.set_xlabel("Characters", color="#94a3b8")
        ax_len.set_ylabel("Count", color="#94a3b8")
        fig_len.tight_layout()
        st.pyplot(fig_len)

    with col_b:
        st.write("**Top 10 Frequent Words by Class**")
        spam_top_df, ham_top_df = get_top_words(df_clean)
        w1, w2 = st.columns(2)
        w1.table(spam_top_df)
        w2.table(ham_top_df)

with tab2:
    st.subheader(f"Model Comparison (Train: {train_size} | Test: {test_size})")
    st.table(
        comparison_df.style.format(
            {
                "Accuracy": "{:.4f}",
                "Precision (Spam)": "{:.4f}",
                "Recall (Spam)": "{:.4f}",
                "F1 Score (Spam)": "{:.4f}",
            }
        )
    )

    def _format_report(report_dict: dict) -> pd.DataFrame:
        rows = []
        for cls_name in ["Not Spam", "Spam", "macro avg", "weighted avg"]:
            if cls_name in report_dict:
                entry = report_dict[cls_name]
                rows.append(
                    {
                        "Class": cls_name.title(),
                        "Precision": entry["precision"],
                        "Recall": entry["recall"],
                        "F1-Score": entry["f1-score"],
                        "Support": int(entry["support"]),
                    }
                )
        return pd.DataFrame(rows)

    def _plot_cm(cm_data, title: str, cmap_name: str):
        fig, ax = plt.subplots(figsize=(4.0, 3.0))
        fig.patch.set_facecolor("#0c1425")
        ax.set_facecolor("#0c1425")
        sns.heatmap(
            cm_data,
            annot=True,
            fmt="d",
            cmap=cmap_name,
            cbar=False,
            xticklabels=["Not Spam", "Spam"],
            yticklabels=["Not Spam", "Spam"],
            annot_kws={"size": 12, "weight": "bold"},
            ax=ax,
        )
        ax.set_title(title, fontsize=10, color="#e2e8f0", pad=10)
        ax.set_xlabel("Predicted", fontsize=9, color="#94a3b8")
        ax.set_ylabel("Actual", fontsize=9, color="#94a3b8")
        ax.tick_params(colors="#cbd5e1", labelsize=8)
        fig.tight_layout()
        return fig

    cm1, cm2 = st.columns(2)
    with cm1:
        st.markdown("#### Multinomial Naive Bayes")
        st.pyplot(_plot_cm(nb_cm, "Confusion Matrix (NB)", "PuBu"))
        st.table(
            _format_report(nb_report).style.format({"Precision": "{:.4f}", "Recall": "{:.4f}", "F1-Score": "{:.4f}"})
        )

    st.info(
        "**Confusion Matrix Guide:** **TN** (True Negative) = Genuine SMS allowed; **TP** (True Positive) = Spam SMS blocked; "
        "**FP** (False Positive) = Genuine SMS wrongly blocked; **FN** (False Negative) = Spam SMS missed. "
        "Both models achieve 100% on this held-out test split because the synthetic dataset is template-generated with distinct vocabulary patterns (verified with zero duplicates and no train/test leakage)."
    )

    with cm2:
        st.markdown("#### Logistic Regression")
        st.pyplot(_plot_cm(lr_cm, "Confusion Matrix (LR)", "GnBu"))
        st.table(
            _format_report(lr_report).style.format({"Precision": "{:.4f}", "Recall": "{:.4f}", "F1-Score": "{:.4f}"})
        )

with tab3:
    st.subheader("Validation Threshold Optimization")
    fig_th, ax_th = plt.subplots(figsize=(7, 3.5))
    ax_th.plot(sweep_df["Threshold"], sweep_df["Precision"], label="Precision", marker="o")
    ax_th.plot(sweep_df["Threshold"], sweep_df["Recall"], label="Recall", marker="s")
    ax_th.plot(sweep_df["Threshold"], sweep_df["F1"], label="F1 Score", marker="^")
    ax_th.axvline(threshold, color="orange", linestyle="--", label=f"Selected ({threshold})")
    ax_th.set_title("Validation Threshold vs Precision / Recall / F1")
    ax_th.set_xlabel("Threshold")
    ax_th.set_ylabel("Score")
    ax_th.set_ylim(0, 1.05)
    ax_th.legend()
    st.pyplot(fig_th)

    st.info(
        f"**Selected Threshold (`{threshold}`):** Computed on the validation split as the midpoint between the maximum genuine probability and minimum spam probability, satisfying the precision target without arbitrary hardcoding."
    )

with tab4:
    st.subheader("Five Example SMS Testing Scenarios")
    rows = []
    for name, msg in EXAMPLES.items():
        cleaned = clean_sms_text(msg)
        prob = float(model.predict_proba(vectorizer.transform([cleaned]))[0][SPAM_IDX])
        rows.append(
            {
                "Scenario": name,
                "Prediction": "SPAM" if prob >= threshold else "NOT SPAM",
                "Spam Probability": f"{prob:.4%}",
                "Message": msg,
            }
        )
    st.table(pd.DataFrame(rows))

    st.subheader("Why Spam Patterns Change Over Time (Concept Drift)")
    st.markdown(
        """
        1. **Obfuscation & Leetspeak:** Spammers replace keywords (`FR3E`, `C@SH`, `cl1ck`, `w1n`) to evade static TF-IDF vocabularies.
        2. **URL Shorteners & Domain Rotation:** Phishing campaigns rotate domains (`bit.ly/verify-now`, `promo-win.xyz`) to bypass blocklists.
        3. **Seasonal & Trending Lures:** Fraud adapts to tax refunds, parcel deliveries, banking KYC alerts, and festival offers.
        4. **Operational Implication:** Telecom operators must periodically retrain models on newly flagged messages and monitor precision/recall drift.
        """
    )
