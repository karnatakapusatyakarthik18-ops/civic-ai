"""
Training pipeline for CIVIC AI grievance classifier.
Trains a TF-IDF + Logistic Regression pipeline on labelled complaint data
and writes serialized model artifacts and honest evaluation metrics.
"""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "complaints_dataset.csv"
MODEL_DIR = BASE_DIR / "ml" / "artifacts"
MODEL_PATH = MODEL_DIR / "department_classifier.joblib"
METRICS_PATH = MODEL_DIR / "metrics.json"


def train_model() -> dict:
    df = pd.read_csv(DATA_PATH)
    df["text"] = df["text"].astype(str).str.strip()

    X_train, X_test, y_train, y_test = train_test_split(
        df["text"],
        df["department"],
        test_size=0.25,
        random_state=42,
        stratify=None,
    )

    pipeline = Pipeline(
        steps=[
            (
                "tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=1,
                    max_features=5000,
                    sublinear_tf=True,
                    stop_words="english",
                ),
            ),
            (
                "clf",
                LogisticRegression(
                    max_iter=1000,
                    C=3.0,
                    class_weight="balanced",
                    random_state=42,
                ),
            ),
        ]
    )

    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    accuracy = float(accuracy_score(y_test, y_pred))
    macro_f1 = float(f1_score(y_test, y_pred, average="macro", zero_division=0))
    report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)

    # Retrain final model on full dataset for serving
    pipeline.fit(df["text"], df["department"])

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, MODEL_PATH)

    metrics = {
        "model_type": "TF-IDF (1-2 grams) + Logistic Regression",
        "dataset_rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "num_departments": int(df["department"].nunique()),
        "holdout_accuracy": round(accuracy, 4),
        "holdout_macro_f1": round(macro_f1, 4),
        "note": "Baseline prototype metrics on the bundled sample dataset. Expand with real labelled AP grievance records before production use.",
        "per_class_report": report,
    }
    METRICS_PATH.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


if __name__ == "__main__":
    result = train_model()
    print(json.dumps({k: v for k, v in result.items() if k != "per_class_report"}, indent=2))
