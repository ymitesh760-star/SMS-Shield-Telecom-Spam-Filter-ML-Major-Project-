# SMS Shield – Telecom SMS Spam Filter (Case Study No. 137)

End-to-end SMS Spam Detection system for a telecom operator, built with **Python, Pandas, Scikit-learn, TF-IDF, Multinomial Naive Bayes, Logistic Regression, Joblib, and Streamlit**, plus an optional **FastAPI + React** dashboard.

## Project Structure

```
SMS-Shield-AI/
├── app.py                               # Primary Streamlit deliverable (Case Study No. 137)
├── Case_Study_137_SMS_Spam_Filter.ipynb # Jupyter Notebook (EDA, training, evaluation)
├── backend/
│   ├── models/
│   │   ├── model_metrics.json
│   │   ├── sms_spam_dataset.csv         # 1,060 deduplicated synthetic + OTP SMS rows
│   │   ├── sms_spam_dataset_original.csv
│   │   ├── spam_model.pkl
│   │   ├── tfidf_vectorizer.pkl
│   │   └── threshold_config.pkl         # Calibrated threshold: 0.6102
│   ├── main.py                          # FastAPI backend
│   ├── preprocessing.py
│   └── requirements.txt
├── frontend/                            # React + Vite + Tailwind + Recharts UI
└── README.md
```

## Running Locally

### 1. Streamlit Application (Primary Assignment Deliverable)
```bash
cd SMS-Shield-AI
backend/.venv/bin/streamlit run app.py --server.port 8502
```

### 2. FastAPI Backend + React Frontend (Optional Presentation UI)
```bash
# Terminal 1 – Backend
cd SMS-Shield-AI/backend
.venv/bin/uvicorn main:app --reload --port 8000

# Terminal 2 – Frontend
cd SMS-Shield-AI/frontend
npm run dev
```
