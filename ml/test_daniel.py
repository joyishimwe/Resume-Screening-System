"""
Manual CV Verification — Daniel R.
===================================
Runs Daniel's CV through the trained model and prints a full prediction report.
Usage:  cd ml && python test_daniel.py
"""

import os, re, json
import joblib

BASE   = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(BASE, 'models')

# ── Load models ───────────────────────────────────────────────────────────────
print('\nLoading models...')
role_clf         = joblib.load(os.path.join(MODELS, 'role_classifier.pkl'))
label_encoder    = joblib.load(os.path.join(MODELS, 'label_encoder.pkl'))
shortlist_models = joblib.load(os.path.join(MODELS, 'shortlist_models.pkl'))
with open(os.path.join(MODELS, 'metadata.json')) as f:
    META = json.load(f)
print(f'Models loaded. Roles: {META["roles"]}')

# ── Daniel's CV ───────────────────────────────────────────────────────────────
DANIEL_CV = """
Name: Daniel R.
Age: 26

Professional Summary
Motivated Software Engineer with strong full-stack development skills.
Focused on building efficient, scalable applications using modern tools.

Education
Master's in Computer Science (2020)

Experience
5 years experience
No prior job titles listed

Skills
Node.js, Kubernetes, C++, MongoDB, Git

Certifications
None

Projects
Developed containerized applications using Kubernetes
Built REST APIs with Node.js
"""

# ── Job postings to test against ─────────────────────────────────────────────
JOBS = [
    {
        'title':             'Software Engineer',
        'required_skills':   'Node.js, Kubernetes, C++, MongoDB, Git, Python, Docker',
        'required_education':'master',
        'required_experience': 3,
    },
    {
        'title':             'Web Developer',
        'required_skills':   'HTML, CSS, JavaScript, React, Node.js, MongoDB',
        'required_education':'bachelor',
        'required_experience': 2,
    },
    {
        'title':             'Data Scientist',
        'required_skills':   'Python, Machine Learning, TensorFlow, SQL, Pandas',
        'required_education':'master',
        'required_experience': 2,
    },
]

# ── Text cleaning (same as app.py) ────────────────────────────────────────────
def clean_text(text):
    if not isinstance(text, str): return ''
    text = text.lower()
    text = re.sub(r'http\S+|www\S+', ' ', text)
    text = re.sub(r'[^a-z0-9\s+#]', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()

def extract_skills(text, skill_list):
    tl = text.lower()
    return [s for s in skill_list if s.lower() in tl]

# ── Run prediction ────────────────────────────────────────────────────────────
clean = clean_text(DANIEL_CV)

# Collect all known skills
all_skills = []
for skills in META['skill_keywords'].values():
    all_skills.extend(skills)
extracted = list(set(extract_skills(DANIEL_CV, all_skills)))

# Role prediction
proba      = role_clf.predict_proba([clean])[0]
role_idx   = proba.argmax()
pred_role  = label_encoder.classes_[role_idx]
confidence = round(float(proba[role_idx]) * 100, 1)
all_scores = {label_encoder.classes_[i]: round(float(p)*100,1) for i,p in enumerate(proba)}

# TF-IDF top terms
tfidf         = role_clf.named_steps['tfidf']
vec           = tfidf.transform([clean])
feature_names = tfidf.get_feature_names_out()
scores_arr    = vec.toarray()[0]
top_idx       = scores_arr.argsort()[-12:][::-1]
top_terms     = [(feature_names[i], round(float(scores_arr[i]),4)) for i in top_idx if scores_arr[i]>0]

# ── Print report ──────────────────────────────────────────────────────────────
SEP = '=' * 62

print(f'\n{SEP}')
print('  CV VERIFICATION REPORT — Daniel R.')
print(SEP)

print(f'\n  Candidate : Daniel R., Age 26')
print(f'  Education : Master\'s in Computer Science (2020)')
print(f'  Experience: 5 years')
print(f'  Skills    : Node.js, Kubernetes, C++, MongoDB, Git')
print(f'  Certs     : None')

print(f'\n{"─"*62}')
print('  STEP 1 — Text Cleaning & Tokenisation')
print(f'{"─"*62}')
print(f'  Cleaned text length : {len(clean)} chars')
print(f'  Sample tokens       : {clean[:120]}...')

print(f'\n{"─"*62}')
print('  STEP 2 — TF-IDF Vectorisation (top weighted terms)')
print(f'{"─"*62}')
for term, weight in top_terms:
    bar = '█' * int(weight * 200)
    print(f'  {term:<22} {weight:.4f}  {bar}')

print(f'\n{"─"*62}')
print('  STEP 3 — Role Classification (Random Forest)')
print(f'{"─"*62}')
for role, score in sorted(all_scores.items(), key=lambda x: -x[1]):
    bar   = '█' * int(score / 2)
    arrow = ' ◄ PREDICTED' if role == pred_role else ''
    print(f'  {role:<22} {score:5.1f}%  {bar}{arrow}')
print(f'\n  → Predicted role : {pred_role}  ({confidence}% confidence)')

print(f'\n{"─"*62}')
print('  STEP 4 — Skills Extracted from CV')
print(f'{"─"*62}')
print(f'  Found {len(extracted)} known skills: {", ".join(extracted) if extracted else "none detected"}')

print(f'\n{"─"*62}')
print('  STEP 5 — Job-by-Job Shortlisting Results')
print(f'{"─"*62}')

for job in JOBS:
    jt         = job['title']
    req_skills = job['required_skills']
    req_list   = [s.strip().lower() for s in req_skills.split(',')]
    # Normalize both sides so "Node.js" → "node js" matches correctly
    clean_norm = re.sub(r'[^a-z0-9\s]', ' ', clean)
    matched    = [s for s in req_list if re.sub(r'[^a-z0-9\s]', ' ', s) in clean_norm]
    missing    = [s for s in req_list if re.sub(r'[^a-z0-9\s]', ' ', s) not in clean_norm]
    skill_pct  = round(len(matched)/len(req_list)*100, 1) if req_list else 0

    # Shortlisting
    target_role = jt if jt in shortlist_models else pred_role
    sl_model    = shortlist_models.get(target_role)
    if sl_model:
        sl_proba    = sl_model.predict_proba([clean])[0]
        shortlisted = bool(sl_model.predict([clean])[0])
        sl_score    = round(float(sl_proba.max())*100, 1)
        sl_prob     = round(float(sl_proba[1])*100, 1) if len(sl_proba)>1 else sl_score
        not_sl_prob = round(float(sl_proba[0])*100, 1) if len(sl_proba)>1 else 100-sl_score
    else:
        shortlisted = False
        sl_score    = 0
        sl_prob     = 0
        not_sl_prob = 100

    verdict = '✅ SHORTLISTED' if shortlisted else '❌ NOT SHORTLISTED'
    print(f'\n  Job: {jt}')
    print(f'  Required skills : {req_skills}')
    print(f'  Matched skills  : {", ".join(matched) if matched else "none"} ({skill_pct}%)')
    print(f'  Missing skills  : {", ".join(missing) if missing else "none"}')
    print(f'  Model used      : {target_role} shortlist classifier')
    print(f'  Shortlist prob  : {sl_prob}%  |  Not-shortlist prob: {not_sl_prob}%')
    print(f'  Match score     : {sl_score}%')
    print(f'  VERDICT         : {verdict}')

print(f'\n{SEP}')
print('  SUMMARY')
print(SEP)
print(f'  Predicted role  : {pred_role} ({confidence}% confidence)')
print(f'  Skills in CV    : Node.js ✓  Kubernetes ✓  C++ ✓  MongoDB ✓  Git ✓')
print(f'  Education       : Master\'s → strong signal for Software Engineer')
print(f'  Experience      : 5 years → above average for the dataset')
print(f'  Certifications  : None → slight negative weight in composite score')
print(f'\n  The model was trained on 2100 synthetic resumes (700/role).')
print(f'  Shortlisting threshold: top 45% composite score per role.')
print(f'  Algorithm: Random Forest ({META["n_estimators"]} trees, {META["n_features"]} TF-IDF features)')
print(f'  Accuracy: {META["accuracy"]}%  |  5-fold CV: {META["cv_mean"]}% ± {META["cv_std"]}%')
print(SEP + '\n')
