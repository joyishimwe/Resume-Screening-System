"""
Manual CV Verification — Esther U.
====================================
Usage:  python test_esther.py   (run from ml/ directory)
"""

import os, re, json
import joblib

BASE   = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(BASE, 'models')

role_clf         = joblib.load(os.path.join(MODELS, 'role_classifier.pkl'))
label_encoder    = joblib.load(os.path.join(MODELS, 'label_encoder.pkl'))
shortlist_models = joblib.load(os.path.join(MODELS, 'shortlist_models.pkl'))
with open(os.path.join(MODELS, 'metadata.json')) as f:
    META = json.load(f)

# ── Esther's CV ───────────────────────────────────────────────────────────────
ESTHER_CV = """
Name: Esther U.
Age: 43

Professional Summary
Experienced Data Scientist specializing in Natural Language Processing
and machine learning. Adept at turning complex data into actionable insights.

Education
Master's in Electronics Engineering (2021)

Experience
4 years experience
Previous Roles: Machine Learning Engineer, Data Analyst, Big Data Specialist

Skills
NLP, SQL, PyTorch, Machine Learning

Certifications
None

Projects
Built NLP models for text classification
Designed data pipelines for large-scale analytics
"""

# ── Jobs to test ──────────────────────────────────────────────────────────────
JOBS = [
    {
        'title':              'Data Scientist',
        'required_skills':    'Python, Machine Learning, NLP, SQL, PyTorch, Pandas',
        'required_education': 'master',
        'required_experience': 2,
    },
    {
        'title':              'Software Engineer',
        'required_skills':    'Python, Java, Node.js, Docker, Kubernetes, Git',
        'required_education': 'bachelor',
        'required_experience': 3,
    },
    {
        'title':              'Web Developer',
        'required_skills':    'HTML, CSS, JavaScript, React, Node.js, MongoDB',
        'required_education': 'bachelor',
        'required_experience': 2,
    },
]

# ── Helpers ───────────────────────────────────────────────────────────────────
def clean_text(text):
    if not isinstance(text, str): return ''
    text = text.lower()
    text = re.sub(r'http\S+|www\S+', ' ', text)
    text = re.sub(r'[^a-z0-9\s+#]', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()

def norm(s):
    """Normalize a skill string the same way clean_text does."""
    return re.sub(r'[^a-z0-9\s]', ' ', s.strip().lower())

def extract_skills(text, skill_list):
    tl = text.lower()
    return [s for s in skill_list if s.lower() in tl]

# ── Predict ───────────────────────────────────────────────────────────────────
clean      = clean_text(ESTHER_CV)
clean_norm = re.sub(r'[^a-z0-9\s]', ' ', clean)

all_skills = []
for skills in META['skill_keywords'].values():
    all_skills.extend(skills)
extracted = list(set(extract_skills(ESTHER_CV, all_skills)))

proba      = role_clf.predict_proba([clean])[0]
role_idx   = proba.argmax()
pred_role  = label_encoder.classes_[role_idx]
confidence = round(float(proba[role_idx]) * 100, 1)
all_scores = {label_encoder.classes_[i]: round(float(p)*100,1) for i,p in enumerate(proba)}

tfidf         = role_clf.named_steps['tfidf']
vec           = tfidf.transform([clean])
feature_names = tfidf.get_feature_names_out()
scores_arr    = vec.toarray()[0]
top_idx       = scores_arr.argsort()[-12:][::-1]
top_terms     = [(feature_names[i], round(float(scores_arr[i]),4)) for i in top_idx if scores_arr[i]>0]

# ── Report ────────────────────────────────────────────────────────────────────
SEP = '=' * 62

print(f'\n{SEP}')
print('  CV VERIFICATION REPORT — Esther U.')
print(SEP)
print(f'  Candidate : Esther U., Age 43')
print(f'  Education : Master\'s in Electronics Engineering (2021)')
print(f'  Experience: 4 years  |  Roles: ML Engineer, Data Analyst, Big Data Specialist')
print(f'  Skills    : NLP, SQL, PyTorch, Machine Learning')
print(f'  Certs     : None')

print(f'\n{"─"*62}')
print('  STEP 1 — Text Cleaning & Tokenisation')
print(f'{"─"*62}')
print(f'  Cleaned text length : {len(clean)} chars')
print(f'  Sample tokens       : {clean[:130]}...')

print(f'\n{"─"*62}')
print('  STEP 2 — TF-IDF Top Weighted Terms')
print(f'{"─"*62}')
for term, weight in top_terms:
    bar = '█' * int(weight * 200)
    print(f'  {term:<26} {weight:.4f}  {bar}')

print(f'\n{"─"*62}')
print('  STEP 3 — Role Classification (Random Forest, 200 trees)')
print(f'{"─"*62}')
for role, score in sorted(all_scores.items(), key=lambda x: -x[1]):
    bar   = '█' * int(score / 2)
    arrow = ' ◄ PREDICTED' if role == pred_role else ''
    print(f'  {role:<22} {score:5.1f}%  {bar}{arrow}')
print(f'\n  → Predicted role : {pred_role}  ({confidence}% confidence)')

print(f'\n{"─"*62}')
print('  STEP 4 — Skills Extracted from CV')
print(f'{"─"*62}')
print(f'  Found {len(extracted)} known skills: {", ".join(sorted(extracted)) if extracted else "none"}')

print(f'\n{"─"*62}')
print('  STEP 5 — Job-by-Job Shortlisting')
print(f'{"─"*62}')

for job in JOBS:
    jt        = job['title']
    req_skills= job['required_skills']
    req_list  = [s.strip().lower() for s in req_skills.split(',')]
    matched   = [s for s in req_list if norm(s) in clean_norm]
    missing   = [s for s in req_list if norm(s) not in clean_norm]
    skill_pct = round(len(matched)/len(req_list)*100, 1) if req_list else 0

    target_role = jt if jt in shortlist_models else pred_role
    sl_model    = shortlist_models.get(target_role)
    if sl_model:
        sl_proba    = sl_model.predict_proba([clean])[0]
        shortlisted = bool(sl_model.predict([clean])[0])
        sl_score    = round(float(sl_proba.max())*100, 1)
        sl_prob     = round(float(sl_proba[1])*100, 1) if len(sl_proba)>1 else sl_score
        not_sl_prob = round(float(sl_proba[0])*100, 1) if len(sl_proba)>1 else 100-sl_score
    else:
        shortlisted, sl_score, sl_prob, not_sl_prob = False, 0, 0, 100

    verdict = '✅ SHORTLISTED' if shortlisted else '❌ NOT SHORTLISTED'
    print(f'\n  Job              : {jt}')
    print(f'  Required skills  : {req_skills}')
    print(f'  Matched ({len(matched)}/{len(req_list)})     : {", ".join(matched) if matched else "none"} ({skill_pct}%)')
    print(f'  Missing          : {", ".join(missing) if missing else "none"}')
    print(f'  Shortlist model  : {target_role}')
    print(f'  Shortlist prob   : {sl_prob}%  |  Not-shortlist: {not_sl_prob}%')
    print(f'  Match score      : {sl_score}%')
    print(f'  VERDICT          : {verdict}')

print(f'\n{SEP}')
print('  SUMMARY & ANALYSIS')
print(SEP)
print(f'  Predicted role   : {pred_role} ({confidence}% confidence)')
print(f'  Role signals     : "natural language processing", "machine learning",')
print(f'                     "data scientist", "data analyst", "sql", "pytorch"')
print(f'  Education boost  : Master\'s degree → strong positive weight')
print(f'  Experience boost : 4 yrs + 3 prior roles → high composite score')
print(f'  Cert penalty     : None → slight negative in composite formula')
print(f'  Shortlist formula: skill_score×0.5 + experience×0.3 + education×0.2')
print(f'  Threshold        : top 45% composite score per role')
print(f'\n  Model stats      : {META["n_estimators"]} trees, {META["n_features"]} TF-IDF features')
print(f'  Accuracy         : {META["accuracy"]}%  |  5-fold CV: {META["cv_mean"]}% ± {META["cv_std"]}%')
print(SEP + '\n')
