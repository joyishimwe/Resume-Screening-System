"""
Resume Screening System — ML Flask API
=======================================
Endpoints:
  POST /predict        — predict role + shortlist decision for a resume
  POST /screen-batch   — screen multiple applications at once
  POST /verify         — full model verification for one CV + job
  POST /reload         — hot-reload models from disk after retraining
  GET  /health         — health check + model metadata
"""

import os, re, json, threading
import joblib
from flask import Flask, request, jsonify
from flask_cors import CORS

app   = Flask(__name__)
CORS(app)

BASE   = os.path.dirname(__file__)
MODELS = os.path.join(BASE, 'models')

# ── Model state (mutable so /reload can swap them in-place) ──────────────────
_lock = threading.Lock()

def _load_models():
    rc  = joblib.load(os.path.join(MODELS, 'role_classifier.pkl'))
    le  = joblib.load(os.path.join(MODELS, 'label_encoder.pkl'))
    sl  = joblib.load(os.path.join(MODELS, 'shortlist_models.pkl'))
    with open(os.path.join(MODELS, 'metadata.json')) as f:
        meta = json.load(f)
    return rc, le, sl, meta

print('Loading models...')
role_clf, label_encoder, shortlist_models, META = _load_models()
print(f'Models loaded. Roles: {META["roles"]}')

# ── Text cleaning ─────────────────────────────────────────────────────────────
def clean_text(text):
    if not isinstance(text, str):
        return ''
    text = text.lower()
    text = re.sub(r'http\S+|www\S+', ' ', text)
    text = re.sub(r'[^a-z0-9\s+#]', ' ', text)
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def extract_skills(text, skill_list):
    text_lower = text.lower()
    return [s for s in skill_list if s.lower() in text_lower]

# ── Routes ────────────────────────────────────────────────────────────────────

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status':       'ok',
        'model':        'Random Forest',
        'accuracy':     META['accuracy'],
        'cv_mean':      META['cv_mean'],
        'cv_std':       META['cv_std'],
        'roles':        META['roles'],
        'n_features':   META['n_features'],
        'n_estimators': META['n_estimators'],
    })


@app.route('/predict', methods=['POST'])
def predict():
    """
    Body: { resume_text: str, job_title: str (optional), required_skills: str (optional) }
    Returns: { role, confidence, shortlisted, match_score, matched_skills, extracted_skills }
    """
    data = request.get_json()
    if not data or not data.get('resume_text'):
        return jsonify({'error': 'resume_text is required'}), 400

    raw_text   = data['resume_text']
    job_title  = data.get('job_title', '')
    req_skills = data.get('required_skills', '')

    clean = clean_text(raw_text)
    if not clean:
        return jsonify({'error': 'Resume text is empty after cleaning'}), 400

    # ── Role prediction ──────────────────────────────────────────────────────
    proba      = role_clf.predict_proba([clean])[0]
    role_idx   = proba.argmax()
    pred_role  = label_encoder.classes_[role_idx]
    confidence = round(float(proba[role_idx]) * 100, 1)

    all_scores = {
        label_encoder.classes_[i]: round(float(p) * 100, 1)
        for i, p in enumerate(proba)
    }

    # ── Shortlisting ─────────────────────────────────────────────────────────
    # Use job_title if provided, else use predicted role
    target_role = job_title if job_title in shortlist_models else pred_role
    shortlisted = False
    match_score = confidence

    if target_role in shortlist_models:
        sl_model    = shortlist_models[target_role]
        sl_proba    = sl_model.predict_proba([clean])[0]
        shortlisted = bool(sl_model.predict([clean])[0])
        match_score = round(float(sl_proba.max()) * 100, 1)

    # ── Skill extraction ─────────────────────────────────────────────────────
    all_skills = []
    for skills in META['skill_keywords'].values():
        all_skills.extend(skills)
    extracted_skills = list(set(extract_skills(raw_text, all_skills)))

    matched_skills = []
    if req_skills:
        req_list = [s.strip().lower() for s in req_skills.split(',')]
        matched_skills = [s for s in req_list if clean_text(s) in clean]

    return jsonify({
        'predicted_role':  pred_role,
        'confidence':      confidence,
        'all_role_scores': all_scores,
        'shortlisted':     shortlisted,
        'match_score':     match_score,
        'extracted_skills': extracted_skills,
        'matched_skills':  matched_skills,
    })


@app.route('/screen-batch', methods=['POST'])
def screen_batch():
    """
    Body: { applications: [{ id, resume_text, job_title, required_skills }] }
    Returns: { results: [{ id, shortlisted, match_score, predicted_role, matched_skills }] }
    """
    data = request.get_json()
    if not data or not data.get('applications'):
        return jsonify({'error': 'applications array is required'}), 400

    results = []
    for app_item in data['applications']:
        app_id     = app_item.get('id')
        raw_text   = app_item.get('resume_text', '')
        job_title  = app_item.get('job_title', '')
        req_skills = app_item.get('required_skills', '')

        clean = clean_text(raw_text)
        if not clean:
            results.append({ 'id': app_id, 'shortlisted': False, 'match_score': 0, 'error': 'empty resume' })
            continue

        # Role prediction
        proba     = role_clf.predict_proba([clean])[0]
        role_idx  = proba.argmax()
        pred_role = label_encoder.classes_[role_idx]

        # Shortlisting
        target_role = job_title if job_title in shortlist_models else pred_role
        shortlisted = False
        match_score = round(float(proba[role_idx]) * 100, 1)

        if target_role in shortlist_models:
            sl_model    = shortlist_models[target_role]
            shortlisted = bool(sl_model.predict([clean])[0])
            sl_proba    = sl_model.predict_proba([clean])[0]
            match_score = round(float(sl_proba.max()) * 100, 1)

        # Matched skills — clean both sides so "Node.js" matches "node.js"
        matched_skills = []
        if req_skills:
            req_list = [s.strip().lower() for s in req_skills.split(',')]
            matched_skills = [s for s in req_list if clean_text(s) in clean]

        results.append({
            'id':             app_id,
            'shortlisted':    shortlisted,
            'match_score':    match_score,
            'predicted_role': pred_role,
            'matched_skills': matched_skills,
        })

    return jsonify({'results': results, 'total': len(results)})


@app.route('/verify', methods=['POST'])
def verify():
    """
    Full model verification: takes a resume + job post and returns a detailed
    breakdown of the prediction with confidence scores, skill analysis, and
    feature importance explanation.

    Body: {
      resume_text: str,
      job_title: str,
      required_skills: str,
      required_experience: int (optional),
      required_education: str (optional),
      candidate_name: str (optional)
    }
    Returns: detailed verification report
    """
    data = request.get_json()
    if not data or not data.get('resume_text'):
        return jsonify({'error': 'resume_text is required'}), 400

    raw_text    = data['resume_text']
    job_title   = data.get('job_title', '')
    req_skills  = data.get('required_skills', '')
    req_exp     = int(data.get('required_experience', 0) or 0)
    req_edu     = data.get('required_education', '')
    cand_name   = data.get('candidate_name', 'Candidate')

    clean = clean_text(raw_text)
    if not clean:
        return jsonify({'error': 'Resume text is empty after cleaning'}), 400

    # ── 1. Role prediction with all scores ───────────────────────────────────
    proba     = role_clf.predict_proba([clean])[0]
    role_idx  = proba.argmax()
    pred_role = label_encoder.classes_[role_idx]
    confidence = round(float(proba[role_idx]) * 100, 1)

    all_role_scores = {
        label_encoder.classes_[i]: round(float(p) * 100, 1)
        for i, p in enumerate(proba)
    }

    # ── 2. Shortlisting decision ─────────────────────────────────────────────
    target_role = job_title if job_title in shortlist_models else pred_role
    shortlisted = False
    match_score = confidence
    shortlist_confidence = 0.0
    shortlist_proba_detail = {}

    if target_role in shortlist_models:
        sl_model = shortlist_models[target_role]
        sl_proba = sl_model.predict_proba([clean])[0]
        shortlisted = bool(sl_model.predict([clean])[0])
        match_score = round(float(sl_proba.max()) * 100, 1)
        shortlist_confidence = round(float(sl_proba[1]) * 100, 1) if len(sl_proba) > 1 else match_score
        shortlist_proba_detail = {
            'shortlisted_prob':     round(float(sl_proba[1]) * 100, 1) if len(sl_proba) > 1 else match_score,
            'not_shortlisted_prob': round(float(sl_proba[0]) * 100, 1) if len(sl_proba) > 1 else (100 - match_score),
        }

    # ── 3. Skill analysis ────────────────────────────────────────────────────
    all_skills = []
    for skills in META['skill_keywords'].values():
        all_skills.extend(skills)
    extracted_skills = list(set(extract_skills(raw_text, all_skills)))

    required_list = [s.strip().lower() for s in req_skills.split(',') if s.strip()] if req_skills else []
    matched_skills  = [s for s in required_list if clean_text(s) in clean]
    missing_skills  = [s for s in required_list if clean_text(s) not in clean]
    skill_match_pct = round(len(matched_skills) / len(required_list) * 100, 1) if required_list else 0

    # ── 4. TF-IDF top terms ──────────────────────────────────────────────────
    tfidf = role_clf.named_steps['tfidf']
    clf   = role_clf.named_steps['clf']
    vec   = tfidf.transform([clean])
    feature_names = tfidf.get_feature_names_out()

    # Top terms by TF-IDF weight in this document
    scores_arr = vec.toarray()[0]
    top_indices = scores_arr.argsort()[-15:][::-1]
    top_terms = [
        {'term': feature_names[i], 'weight': round(float(scores_arr[i]), 4)}
        for i in top_indices if scores_arr[i] > 0
    ]

    # ── 5. Model metadata ────────────────────────────────────────────────────
    model_info = {
        'algorithm':    'Random Forest',
        'n_estimators': META['n_estimators'],
        'n_features':   META['n_features'],
        'accuracy':     META['accuracy'],
        'cv_mean':      META['cv_mean'],
        'cv_std':       META['cv_std'],
        'training_set': META.get('n_train', 'N/A'),
        'roles_trained': META['roles'],
    }

    # ── 6. Verdict ───────────────────────────────────────────────────────────
    verdict_reasons = []
    if matched_skills:
        verdict_reasons.append(f"Matched {len(matched_skills)}/{len(required_list)} required skills ({skill_match_pct}%)")
    if missing_skills:
        verdict_reasons.append(f"Missing skills: {', '.join(missing_skills[:5])}")
    verdict_reasons.append(f"Predicted role: {pred_role} ({confidence}% confidence)")
    verdict_reasons.append(f"Shortlist model ({target_role}): {shortlist_proba_detail.get('shortlisted_prob', match_score)}% shortlist probability")

    return jsonify({
        'candidate_name':    cand_name,
        'job_title':         job_title,
        'verdict':           'SHORTLISTED' if shortlisted else 'NOT SHORTLISTED',
        'shortlisted':       shortlisted,
        'match_score':       match_score,
        'shortlist_confidence': shortlist_confidence,
        'shortlist_proba':   shortlist_proba_detail,
        'predicted_role':    pred_role,
        'role_confidence':   confidence,
        'all_role_scores':   all_role_scores,
        'target_role_used':  target_role,
        'skill_analysis': {
            'required':       required_list,
            'matched':        matched_skills,
            'missing':        missing_skills,
            'extracted':      extracted_skills[:20],
            'match_percent':  skill_match_pct,
        },
        'top_tfidf_terms':   top_terms,
        'verdict_reasons':   verdict_reasons,
        'model_info':        model_info,
    })


@app.route('/reload', methods=['POST'])
def reload_models():
    """
    Hot-reload all model files from disk without restarting the server.
    Call this after running train.py to pick up the new models immediately.
    """
    global role_clf, label_encoder, shortlist_models, META
    try:
        with _lock:
            role_clf, label_encoder, shortlist_models, META = _load_models()
        print('✅ Models reloaded from disk.')
        return jsonify({
            'status':    'reloaded',
            'accuracy':  META['accuracy'],
            'cv_mean':   META['cv_mean'],
            'roles':     META['roles'],
            'n_features': META['n_features'],
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    print('\n🤖 ML API running on http://localhost:5001\n')
    app.run(host='0.0.0.0', port=5001, debug=False)
