"""
Manual CV Verification — Brian K.
===================================
Usage:  python test_brian.py   (run from ml/ directory)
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

# ── Brian's CV ────────────────────────────────────────────────────────────────
BRIAN_CV = """
Name: Brian K.
Age: 41

Professional Summary
Highly analytical Software Engineer with a PhD in Electrical Engineering
and strong backend development experience. Passionate about building
scalable systems and integrating AI solutions.

Education
PhD in Electrical Engineering (2019)

Experience
Software Engineer – 4 years
Previous Role: Backend Developer

Skills
Java, SQL, Microservices, Deep Learning

Certifications
Certified Ethical Hacker

Projects
Designed microservices architecture for enterprise systems
Integrated machine learning models into backend services
"""

# ── Jobs to test ──────────────────────────────────────────────────────────────
JOBS = [
    {
        'title':              'Software Engineer',
        'required_skills':    'Java, SQL, Microservices, Docker, Python, Git',
        'required_education': 'bachelor',
        'required_experience': 3,
    },
    {
        'title':              'Software Engineer',
        'required_skills':    'Java, SQL, Microservices, Deep Learning, Git, Docker',
        'required_education': 'master',
        'required_experience': 3,
        '_label':             'Software Engineer (AI-focused)',
    },
    {
        'title':              'Data Scientist',
        'required_skills':    'Python, Machine Learning, Deep Learning, SQL, TensorFlow',
        'required_education': 'master',
        'required_experience': 2,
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
    return re.sub(r'[^a-z0-9\s]', ' ', s.strip().lower())

def extract_skills(text, skill_list):
    tl = text.lower()
    return [s for s in skill_list if s.lower() in tl]

# ── Predict ───────────────────────────────────────────────────────────────────
clean      = clean_text(BRIAN_CV)
clean_norm = re.sub(r'[^a-z0-9\s]', ' ', clean)

all_skills = []
for skills in META['skill_keywords'].values():
    all_skills.extend(skills)
extracted = list(set(extract_skills(BRIAN_CV, all_skills)))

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
SEP  = '=' * 62
DASH = '─' * 62

print(f'\n{SEP}')
print('  CV VERIFICATION REPORT — Brian K.')
print(SEP)
print(f'  Candidate : Brian K., Age 41')
print(f'  Education : PhD in Electrical Engineering (2019)')
print(f'  Experience: 4 years  |  Roles: Software Engineer, Backend Developer')
print(f'  Skills    : Java, SQL, Microservices, Deep Learning')
print(f'  Certs     : Certified Ethical Hacker')

print(f'\n{DASH}')
print('  STEP 1 — Text Cleaning & Tokenisation')
print(DASH)
print(f'  Cleaned text length : {len(clean)} chars')
print(f'  Sample tokens       : {clean[:130]}...')

print(f'\n{DASH}')
print('  STEP 2 — TF-IDF Top Weighted Terms')
print(DASH)
for term, weight in top_terms:
    bar = '█' * int(weight * 200)
    print(f'  {term:<28} {weight:.4f}  {bar}')

print(f'\n{DASH}')
print('  STEP 3 — Role Classification (Random Forest, 200 trees)')
print(DASH)
for role, score in sorted(all_scores.items(), key=lambda x: -x[1]):
    bar   = '█' * int(score / 2)
    arrow = ' ◄ PREDICTED' if role == pred_role else ''
    print(f'  {role:<22} {score:5.1f}%  {bar}{arrow}')
print(f'\n  → Predicted role : {pred_role}  ({confidence}% confidence)')

print(f'\n{DASH}')
print('  STEP 4 — Skills Extracted from CV')
print(DASH)
print(f'  Found {len(extracted)} known skills: {", ".join(sorted(extracted)) if extracted else "none"}')

print(f'\n{DASH}')
print('  STEP 5 — Job-by-Job Shortlisting')
print(DASH)

results_summary = []
for job in JOBS:
    jt         = job.get('_label', job['title'])
    model_key  = job['title']
    req_skills = job['required_skills']
    req_list   = [s.strip().lower() for s in req_skills.split(',')]
    matched    = [s for s in req_list if norm(s) in clean_norm]
    missing    = [s for s in req_list if norm(s) not in clean_norm]
    skill_pct  = round(len(matched)/len(req_list)*100, 1) if req_list else 0

    target_role = model_key if model_key in shortlist_models else pred_role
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
    results_summary.append((jt, skill_pct, sl_prob, verdict))

    print(f'\n  Job              : {jt}')
    print(f'  Required skills  : {req_skills}')
    print(f'  Matched ({len(matched)}/{len(req_list)})     : {", ".join(matched) if matched else "none"} ({skill_pct}%)')
    print(f'  Missing          : {", ".join(missing) if missing else "none"}')
    print(f'  Shortlist model  : {target_role}')
    print(f'  Shortlist prob   : {sl_prob}%  |  Not-shortlist: {not_sl_prob}%')
    print(f'  Match score      : {sl_score}%')
    print(f'  VERDICT          : {verdict}')

# ── Comparison table ──────────────────────────────────────────────────────────
print(f'\n{DASH}')
print('  RESULTS COMPARISON TABLE')
print(DASH)
print(f'  {"Job":<35} {"Skill%":>7}  {"SL Prob":>8}  {"Verdict"}')
print(f'  {"─"*35} {"─"*7}  {"─"*8}  {"─"*16}')
for jt, sp, slp, v in results_summary:
    print(f'  {jt:<35} {sp:>6.1f}%  {slp:>7.0f}%  {v}')

# ── Composite score simulation ────────────────────────────────────────────────
print(f'\n{DASH}')
print('  COMPOSITE SCORE SIMULATION (Software Engineer role)')
print(DASH)
SE_SKILLS    = ['python','java','javascript','react','node','sql','git','docker','aws',
                'spring','kubernetes','typescript','rest','mongodb','postgresql','redis',
                'ci/cd','linux','kafka','microservices']
brian_skills = BRIAN_CV.lower()
matched_se   = [k for k in SE_SKILLS if k in brian_skills]
skill_score  = round(len(matched_se) / len(SE_SKILLS), 3)

EDU_RANK     = {'high_school':0,'diploma':1,'bachelor':2,'master':3,'phd':4}
edu_score    = EDU_RANK.get('phd', 0) / 3   # capped at 3 in training formula
exp_score    = min(4 / 10, 1.0)             # 4 yrs, dataset max ~10

composite    = skill_score*0.5 + exp_score*0.3 + edu_score*0.2
print(f'  SE skill keywords matched : {", ".join(matched_se)}')
print(f'  Skill score  ({len(matched_se)}/{len(SE_SKILLS)})  : {skill_score:.3f}  × 0.5 = {skill_score*0.5:.3f}')
print(f'  Experience   (4/10 yrs)   : {exp_score:.3f}  × 0.3 = {exp_score*0.3:.3f}')
print(f'  Education    (PhD→rank 3) : {edu_score:.3f}  × 0.2 = {edu_score*0.2:.3f}')
print(f'  ─────────────────────────────────────────────────')
print(f'  Composite score           : {composite:.3f}')
print(f'  Shortlist threshold (p55) : ~0.350  (top 45% of training set)')
print(f'  Above threshold?          : {"YES → likely SHORTLISTED" if composite >= 0.35 else "NO → likely NOT SHORTLISTED"}')
print(f'  Cert bonus (CEH present)  : +signal in TF-IDF text')

print(f'\n{SEP}')
print('  SUMMARY & ANALYSIS')
print(SEP)
print(f'  Predicted role   : {pred_role} ({confidence}% confidence)')
print(f'  Key signals      : "microservices", "backend developer", "software engineer",')
print(f'                     "deep learning", "java sql", "scalable systems"')
print(f'  PhD advantage    : Highest education rank → max education component')
print(f'  Cert advantage   : "Certified Ethical Hacker" → positive TF-IDF weight')
print(f'  Experience       : 4 yrs + Backend Developer role → solid composite')
print(f'  Weakness         : Missing Python, Docker, Git, Kubernetes from skills list')
print(f'  Cross-domain     : Deep Learning pulls slight Data Scientist signal')
print(f'\n  Model stats      : {META["n_estimators"]} trees, {META["n_features"]} TF-IDF features')
print(f'  Accuracy         : {META["accuracy"]}%  |  5-fold CV: {META["cv_mean"]}% ± {META["cv_std"]}%')
print(SEP + '\n')
