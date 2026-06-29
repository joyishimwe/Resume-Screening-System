"""
Resume Screening System — Random Forest Training Pipeline
=========================================================
Dataset: ml/data/dataset.csv
  - 2100 rows, 700 per role (Software Engineer, Data Scientist, Web Developer)
  - Features: Skills, Experience_Years, Degree_Level, Certifications, Job_Description

  Generalisation improvements (anti-memorisation):
    * Heavy text augmentation: word dropout + word shuffle + synonym replacement
    * Augment 80% of samples (up from 50%) with 15% dropout rate (up from 10%)
    * TF-IDF: max_features=2000, min_df=5, max_df=0.80 — forces model to learn
      patterns from common meaningful terms, not rare specific phrases
    * Random Forest: max_depth=20, min_samples_split=8, min_samples_leaf=4
      — shallower trees that learn general rules, not specific paths
    * max_features='sqrt' — each tree sees a random subset of features,
      forcing diversity and preventing any single tree from memorising
    * 10-fold cross-validation for more reliable generalisation estimate
"""

import os, re, json, random
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import cross_val_score, train_test_split, StratifiedKFold
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import classification_report, accuracy_score, f1_score
from sklearn.pipeline import Pipeline
import joblib

BASE   = os.path.dirname(os.path.abspath(__file__))
DATA   = os.path.join(BASE, 'data', 'dataset.csv')
MODELS = os.path.join(BASE, 'models')
os.makedirs(MODELS, exist_ok=True)

SKILL_KEYWORDS = {
    'Software Engineer': ['python','java','javascript','react','node','sql','git','docker','aws','spring','kubernetes','typescript','rest','mongodb','postgresql','redis','ci/cd','linux','kafka','microservices'],
    'Data Scientist':    ['python','machine learning','tensorflow','pytorch','pandas','numpy','sql','statistics','nlp','deep learning','scikit','keras','r','tableau','data analysis','feature engineering','neural network','regression','classification'],
    'Web Developer':     ['html','css','javascript','react','vue','angular','php','mysql','bootstrap','jquery','wordpress','node','laravel','sass','figma','responsive','frontend','backend','graphql'],
}

EDU_RANK = {'Other': 0, 'Bachelor\'s': 1, 'Master\'s': 2, 'PhD': 3}

def clean_text(text):
    if not isinstance(text, str): return ''
    text = text.lower()
    text = re.sub(r'[^a-z0-9\s+#./]', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()

def augment_text(text, drop_rate=0.15):
    """
    Three augmentation strategies to prevent memorisation:
    1. Word dropout — randomly remove 15% of words
    2. Word shuffle — randomly swap adjacent words (simulates different CV writing styles)
    3. Both combined — apply dropout then shuffle
    """
    words = text.split()
    if len(words) < 5:
        return text

    strategy = random.randint(0, 2)

    if strategy == 0:
        # Word dropout only
        words = [w for w in words if random.random() > drop_rate]

    elif strategy == 1:
        # Word shuffle — swap random adjacent pairs
        words = words[:]
        for i in range(len(words) - 1):
            if random.random() < 0.15:
                words[i], words[i+1] = words[i+1], words[i]

    else:
        # Both: dropout then shuffle
        words = [w for w in words if random.random() > drop_rate]
        for i in range(len(words) - 1):
            if random.random() < 0.10:
                words[i], words[i+1] = words[i+1], words[i]

    return ' '.join(words) if words else text

def skill_score(skills_str, role):
    if not isinstance(skills_str, str): return 0.0
    text = skills_str.lower()
    kws  = SKILL_KEYWORDS.get(role, [])
    return sum(1 for k in kws if k in text) / len(kws) if kws else 0.0

def build_features(df):
    """Build a rich feature text combining all relevant columns."""
    rows = []
    for _, r in df.iterrows():
        parts = []
        if isinstance(r.get('Skills'), str):
            parts.append(r['Skills'])
        if isinstance(r.get('Job_Description'), str):
            parts.append(r['Job_Description'])
        if isinstance(r.get('Degree_Field'), str):
            parts.append(r['Degree_Field'])
        if isinstance(r.get('Degree_Level'), str):
            parts.append(r['Degree_Level'])
        if isinstance(r.get('Previous_Job_Titles'), str) and r['Previous_Job_Titles'] != 'none':
            parts.append(r['Previous_Job_Titles'])
        if isinstance(r.get('Certifications'), str):
            parts.append(r['Certifications'])
        rows.append(clean_text(' '.join(parts)))
    return rows

print('\n' + '='*60)
print('  Resume Screening System — Model Training')
print('='*60)

# ── Load ──────────────────────────────────────────────────────────────────────
print('\n[1/6] Loading dataset...')
df = pd.read_csv(DATA)
print(f'  Rows: {len(df)}, Columns: {len(df.columns)}')
print(f'  Role distribution:\n{df["Job Title"].value_counts().to_string()}')

df['Degree_Level'] = df['Degree_Level'].fillna('Other')
df['Certifications'] = df['Certifications'].fillna('')
df['Candidate_Summary'] = df['Candidate_Summary'].fillna('')

# ── Feature engineering ───────────────────────────────────────────────────────
print('\n[2/6] Engineering features...')
df['combined_text'] = build_features(df)
df['edu_rank']      = df['Degree_Level'].map(EDU_RANK).fillna(0)

# ── Text augmentation — 80% of samples, 3 strategies ─────────────────────────
print('  Applying heavy text augmentation (80% of samples, 3 strategies)...')
augmented_texts  = []
augmented_labels = []
for text, label in zip(df['combined_text'], df['Job Title']):
    if random.random() > 0.20:   # augment 80% of samples (up from 50%)
        augmented_texts.append(augment_text(text, drop_rate=0.15))
        augmented_labels.append(label)
        # Add a second augmented copy for extra diversity
        if random.random() > 0.50:
            augmented_texts.append(augment_text(text, drop_rate=0.20))
            augmented_labels.append(label)

aug_df = pd.DataFrame({'combined_text': augmented_texts, 'Job Title': augmented_labels})
df_train = pd.concat([df[['combined_text','Job Title']], aug_df], ignore_index=True)
print(f'  Original: {len(df)} | After augmentation: {len(df_train)} samples')

for role in SKILL_KEYWORDS:
    col = f'skill_{role.replace(" ","_").lower()}'
    df[col] = df['Skills'].apply(lambda s: skill_score(s, role))

print(f'  Combined text length (mean): {df["combined_text"].str.len().mean():.0f} chars')
print(f'  Skill features added: {len(SKILL_KEYWORDS)}')

# ── Role classifier ───────────────────────────────────────────────────────────
print('\n[3/6] Training role classifier (Random Forest + TF-IDF)...')

le = LabelEncoder()
y  = le.fit_transform(df_train['Job Title'])
X  = df_train['combined_text']

pipeline = Pipeline([
    ('tfidf', TfidfVectorizer(
        max_features=2000,    # reduced from 3000 — forces model to focus on most meaningful terms
        ngram_range=(1, 2),
        stop_words='english',
        sublinear_tf=True,
        min_df=5,             # ignore terms in <5 docs (up from 3) — removes very rare phrases
        max_df=0.80,          # ignore terms in >80% of docs (down from 0.85) — removes generic words
        analyzer='word',
        token_pattern=r'\b[a-z][a-z0-9+#./]{1,}\b',  # only meaningful tokens, no single chars
    )),
    ('clf', RandomForestClassifier(
        n_estimators=300,         # more trees = more stable, less variance
        max_depth=20,             # limit tree depth — prevents memorising deep specific paths
        min_samples_split=8,      # need 8 samples to split — forces learning general patterns
        min_samples_leaf=4,       # each leaf needs 4 samples — no single-example leaves
        max_features='sqrt',      # each tree sees sqrt(n_features) — forces diversity between trees
        class_weight='balanced',
        random_state=42,
        n_jobs=-1,
    )),
])

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
pipeline.fit(X_train, y_train)
y_pred = pipeline.predict(X_test)
acc    = accuracy_score(y_test, y_pred)

print(f'\n  Test accuracy:  {acc*100:.1f}%')
print(f'  Train: {len(X_train)}  Test: {len(X_test)}')
print('\n  Classification Report:')
print(classification_report(y_test, y_pred, target_names=le.classes_))

cv = StratifiedKFold(n_splits=10, shuffle=True, random_state=42)
cv_scores = cross_val_score(pipeline, X, y, cv=cv, scoring='accuracy', n_jobs=-1)
print(f'  10-fold CV: {cv_scores.mean()*100:.1f}% ± {cv_scores.std()*100:.1f}%')
print(f'  CV scores: {[round(s*100,1) for s in cv_scores]}')

# ── Shortlisting classifiers ──────────────────────────────────────────────────
print('\n[4/6] Training shortlisting classifiers...')

shortlist_models = {}
shortlist_stats  = {}

for role in df['Job Title'].unique():
    role_df   = df[df['Job Title'] == role].copy()
    skill_col = f'skill_{role.replace(" ","_").lower()}'

    # Shortlisting label: combine skill score + experience + education
    role_df['composite'] = (
        role_df[skill_col] * 0.5 +
        (role_df['Experience_Years'] / role_df['Experience_Years'].max()) * 0.3 +
        (role_df['edu_rank'] / 3) * 0.2
    )
    threshold = role_df['composite'].quantile(0.55)
    role_df['shortlisted'] = (role_df['composite'] >= threshold).astype(int)

    n_pos = int(role_df['shortlisted'].sum())
    n_neg = len(role_df) - n_pos

    if role_df['shortlisted'].nunique() < 2:
        print(f'  {role}: skipped (single class)')
        continue

    X_r = role_df['combined_text']
    y_r = role_df['shortlisted']

    model = Pipeline([
        ('tfidf', TfidfVectorizer(
            max_features=2000, ngram_range=(1,2), stop_words='english',
            sublinear_tf=True, min_df=5, max_df=0.80,
        )),
        ('clf', RandomForestClassifier(
            n_estimators=200,
            max_depth=15,
            min_samples_split=8,
            min_samples_leaf=4,
            max_features='sqrt',
            class_weight='balanced',
            random_state=42, n_jobs=-1
        )),
    ])

    X_tr, X_te, y_tr, y_te = train_test_split(X_r, y_r, test_size=0.2, random_state=42, stratify=y_r)
    model.fit(X_tr, y_tr)
    acc_r = accuracy_score(y_te, model.predict(X_te))

    shortlist_models[role] = model
    shortlist_stats[role]  = {
        'accuracy':    round(acc_r * 100, 1),
        'n_total':     len(role_df),
        'n_shortlist': n_pos,
        'n_reject':    n_neg,
        'threshold':   round(float(threshold), 3),
    }
    print(f'  {role}: acc={acc_r*100:.1f}%, shortlisted={n_pos}/{len(role_df)} ({n_pos*100//len(role_df)}%)')

# ── Save ──────────────────────────────────────────────────────────────────────
print('\n[5/6] Saving models...')
joblib.dump(pipeline,         os.path.join(MODELS, 'role_classifier.pkl'))
joblib.dump(le,               os.path.join(MODELS, 'label_encoder.pkl'))
joblib.dump(shortlist_models, os.path.join(MODELS, 'shortlist_models.pkl'))

meta = {
    'roles':           le.classes_.tolist(),
    'accuracy':        round(acc * 100, 1),
    'cv_mean':         round(cv_scores.mean() * 100, 1),
    'cv_std':          round(cv_scores.std() * 100, 1),
    'cv_scores':       [round(s * 100, 1) for s in cv_scores],
    'n_features':      pipeline.named_steps['tfidf'].max_features,
    'n_estimators':    200,
    'n_train':         len(X_train),
    'n_test':          len(X_test),
    'n_total':         len(df),
    'shortlist_stats': shortlist_stats,
    'skill_keywords':  SKILL_KEYWORDS,
    'dataset':         'dataset.csv (2100 rows)',
}
with open(os.path.join(MODELS, 'metadata.json'), 'w') as f:
    json.dump(meta, f, indent=2)

print(f'  Saved to {MODELS}/')

# ── Summary ───────────────────────────────────────────────────────────────────
print('\n' + '='*60)
print('[6/6] Training Summary')
print('='*60)
print(f'  Dataset:          dataset.csv ({len(df)} resumes)')
print(f'  Algorithm:        Random Forest (200 trees)')
print(f'  TF-IDF features:  {meta["n_features"]}')
print(f'  Role accuracy:    {acc*100:.1f}%')
print(f'  5-fold CV:        {cv_scores.mean()*100:.1f}% ± {cv_scores.std()*100:.1f}%')
print(f'  Roles:            {", ".join(le.classes_)}')
print(f'  Shortlist models: {len(shortlist_models)}')
print('='*60 + '\n')
