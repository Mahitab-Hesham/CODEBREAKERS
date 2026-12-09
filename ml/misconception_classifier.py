"""
CODEBREAKERS - Modular Scikit-learn Misconception Classifier
------------------------------------------------------------
Designed to train and run on the prototype/production student error dataset
once Python `scikit-learn` is installed in the backend environment.

Features analyzed:
  - errorCategory (categorical)
  - repeatedErrors (int)
  - attempts (int)
  - concept (categorical: variables | conditions | loops | functions)
  - previousPerformance (float: 0-100)

Target classes:
  - Variable Misconception
  - Condition Misconception
  - Loop Misconception
  - Function Misconception
"""

import json
import sys
from pathlib import Path

try:
    from sklearn.feature_extraction import DictVectorizer
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.pipeline import make_pipeline
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False


def load_prototype_dataset(dataset_path: Path) -> tuple[list[dict], list[str]]:
    with dataset_path.open("r", encoding="utf-8") as f:
        payload = json.load(f)
    features = []
    labels = []
    for row in payload.get("samples", []):
        features.append({
            "concept": row["concept"],
            "errorCategory": row["errorCategory"],
            "repeatedErrors": float(row["repeatedErrors"]),
            "attempts": float(row["attempts"]),
            "previousPerformance": float(row["previousPerformance"]),
        })
        labels.append(row["label"])
    return features, labels


def predict_misconception(sample: dict) -> dict:
    if not SKLEARN_AVAILABLE:
        return {
            "available": False,
            "reason": "Python package 'scikit-learn' is not installed in this environment.",
        }

    dataset_path = Path(__file__).parent / "prototype_dataset.json"
    X, y = load_prototype_dataset(dataset_path)

    pipeline = make_pipeline(
        DictVectorizer(sparse=False),
        RandomForestClassifier(n_estimators=50, random_state=42),
    )
    pipeline.fit(X, y)

    pred = pipeline.predict([sample])[0]
    probs = pipeline.predict_proba([sample])[0]
    confidence = float(max(probs))

    return {
        "available": True,
        "predictedClass": str(pred),
        "confidence": round(confidence, 2),
        "engineMode": "scikit-learn-prototype",
    }


if __name__ == "__main__":
    raw_input = sys.stdin.read().strip() or "{}"
    payload = json.loads(raw_input)
    print(json.dumps(predict_misconception(payload)))
