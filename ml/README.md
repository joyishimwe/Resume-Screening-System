# Resume Screening System — ML Module

## Setup

```bash
cd ml
pip install scikit-learn pandas numpy flask flask-cors joblib
```

## Dataset (optional but recommended)

Download the Kaggle Resume Dataset:
- URL: https://www.kaggle.com/datasets/gauravduttakiit/resume-dataset
- File: `UpdatedResumeDataSet.csv`
- Place at: `ml/data/UpdatedResumeDataSet.csv`

If not provided, synthetic data (800 resumes) is generated automatically.

## Train the model

```bash
python train.py
```

Output:
- `models/role_classifier.pkl`   — Random Forest role classifier
- `models/label_encoder.pkl`     — Label encoder
- `models/shortlist_models.pkl`  — Per-role shortlisting classifiers
- `models/metadata.json`         — Accuracy, CV scores, feature info

## Start the ML API

```bash
python app.py
```

Runs on `http://localhost:5001`

## API Endpoints

### GET /health
Returns model metadata and accuracy.

### POST /predict
```json
{
  "resume_text": "Python developer with 3 years...",
  "job_title": "Data Scientist",
  "required_skills": "Python, Machine Learning, SQL"
}
```

### POST /screen-batch
```json
{
  "applications": [
    { "id": 1, "resume_text": "...", "job_title": "...", "required_skills": "..." }
  ]
}
```

## How it works

1. Resume text is cleaned and vectorized with TF-IDF (5000 features, bigrams)
2. Random Forest predicts the most likely job role
3. A role-specific shortlisting classifier predicts shortlisted/not shortlisted
4. Results are stored in the database and candidates are notified

## Model Performance (Kaggle dataset)

- Algorithm: Random Forest (200 trees)
- Accuracy: ~84% on Kaggle data
- Cross-validation: 5-fold stratified
- Features: 5000 TF-IDF + skill score features
