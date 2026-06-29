"""
Dataset Preparation Script for RSS — Resume Screening System
=============================================================
This script:
1. Reads the new raw dataset (new_dataset_raw.csv)
2. Cleans and parses the Degrees column into Degree_Level + Degree_Field
3. Renames columns to match the training pipeline
4. Fills missing values
5. Adds computed feature columns
6. Saves the cleaned dataset as dataset.csv ready for training

Run: python prepare_dataset.py
"""

import pandas as pd
import re
import os

BASE     = os.path.dirname(os.path.abspath(__file__))
RAW_PATH = os.path.join(BASE, 'data', 'new_dataset_raw.csv')
OUT_PATH = os.path.join(BASE, 'data', 'dataset.csv')

# ── Step 1: Read raw dataset ──────────────────────────────────────────────────
print("=" * 60)
print("RSS Dataset Preparation Pipeline")
print("=" * 60)

print("\n[1/6] Reading raw dataset...")

# The raw file may have a corrupted first header row — skip it if needed
try:
    df = pd.read_csv(RAW_PATH, index_col=0)
    # Check if header looks wrong (contains file path)
    if any(':\\' in str(c) or '/' in str(c) for c in df.columns):
        print("  Detected corrupted header — re-reading with skiprows=1...")
        df = pd.read_csv(RAW_PATH, index_col=0, skiprows=1,
                         names=['Job Title','Age','Degrees','Graduation_Year',
                                'Experience_Years','Previous_Job_Titles',
                                'Skills','Certifications','Job Title description','_extra'])
        df = df.drop(columns=['_extra'], errors='ignore')
except Exception as e:
    print(f"  Error reading file: {e}")
    raise

print(f"  Rows loaded: {len(df)}")
print(f"  Columns: {list(df.columns)}")

# ── Step 2: Parse Degrees column ──────────────────────────────────────────────
print("\n[2/6] Parsing Degrees column into Degree_Level and Degree_Field...")

def parse_degrees(degrees_str):
    """
    Parse combined degree string like 'Master's in Robotics' or
    'PhD in Electrical Engineering, Bachelor's in Computer Science'
    Returns (degree_level, degree_field)
    """
    if not isinstance(degrees_str, str) or not degrees_str.strip():
        return 'Other', 'General'

    # Take the first degree mentioned
    first = degrees_str.split(',')[0].strip()

    # Extract level
    level = 'Other'
    if re.search(r'\bphd\b|\bdoctor', first, re.I):
        level = "PhD"
    elif re.search(r"\bmaster'?s?\b|\bm\.sc\b|\bmsc\b|\bmba\b", first, re.I):
        level = "Master's"
    elif re.search(r"\bbachelor'?s?\b|\bb\.sc\b|\bbsc\b|\bundergraduate\b", first, re.I):
        level = "Bachelor's"
    elif re.search(r'\bdiploma\b|\bassociate\b|\bhnd\b', first, re.I):
        level = 'Diploma'
    elif re.search(r'\bcertificate\b', first, re.I):
        level = 'Certificate'
    elif re.search(r'\bhigh school\b|\bsecondary\b', first, re.I):
        level = 'High School'

    # Extract field — everything after "in "
    field_match = re.search(r'\bin\s+(.+)$', first, re.I)
    field = field_match.group(1).strip() if field_match else 'General'

    return level, field

df[['Degree_Level', 'Degree_Field']] = df['Degrees'].apply(
    lambda x: pd.Series(parse_degrees(x))
)

print(f"  Degree_Level distribution:")
print(df['Degree_Level'].value_counts().to_string())

# ── Step 3: Rename columns ────────────────────────────────────────────────────
print("\n[3/6] Renaming columns to match training pipeline...")

df = df.rename(columns={
    'Job Title description': 'Job_Description',
})

# ── Step 4: Fill missing values ───────────────────────────────────────────────
print("\n[4/6] Filling missing values...")

df['Certifications']      = df['Certifications'].fillna('').replace('none', '')
df['Previous_Job_Titles'] = df['Previous_Job_Titles'].fillna('none')
df['Skills']              = df['Skills'].fillna('')
df['Job_Description']     = df['Job_Description'].fillna('')
df['Candidate_Summary']   = ''   # not in new dataset — add empty column

missing_before = df.isnull().sum().sum()
print(f"  Missing values remaining: {missing_before}")

# ── Step 5: Add computed feature columns ─────────────────────────────────────
print("\n[5/6] Adding computed feature columns...")

# Education rank
EDU_RANK = {
    'High School': 0, 'Certificate': 0, 'Other': 0,
    'Diploma': 1, "Bachelor's": 2, "Master's": 3, 'PhD': 4
}
df['Degree_Level_Ord'] = df['Degree_Level'].map(EDU_RANK).fillna(0).astype(int)

# Skill count
df['Skill_Count'] = df['Skills'].apply(
    lambda s: len([x for x in str(s).split(',') if x.strip()]) if isinstance(s, str) else 0
)

# Has certifications
df['Has_Certifications'] = df['Certifications'].apply(
    lambda c: 1 if isinstance(c, str) and c.strip() and c.strip().lower() != 'none' else 0
)

# Has prior experience
df['Has_Prior_Experience'] = df['Previous_Job_Titles'].apply(
    lambda p: 0 if not isinstance(p, str) or p.strip().lower() == 'none' else 1
)

# Years since graduation
current_year = 2026
df['Years_Since_Grad'] = current_year - pd.to_numeric(df['Graduation_Year'], errors='coerce').fillna(current_year)

# Dual degree flag
df['Dual_Degree'] = df['Degrees'].apply(
    lambda d: 1 if isinstance(d, str) and d.count(',') >= 1 else 0
)

print(f"  Skill_Count mean: {df['Skill_Count'].mean():.1f}")
print(f"  Has_Certifications: {df['Has_Certifications'].sum()} candidates")
print(f"  Has_Prior_Experience: {df['Has_Prior_Experience'].sum()} candidates")
print(f"  Dual_Degree: {df['Dual_Degree'].sum()} candidates")

# ── Step 6: Select and order final columns ────────────────────────────────────
print("\n[6/6] Saving cleaned dataset...")

final_columns = [
    'Job Title', 'Age', 'Degree_Field', 'Degree_Level', 'Dual_Degree',
    'Graduation_Year', 'Experience_Years', 'Previous_Job_Titles',
    'Skills', 'Certifications', 'Job_Description', 'Candidate_Summary',
    'Skill_Count', 'Has_Certifications', 'Has_Prior_Experience',
    'Years_Since_Grad', 'Degree_Level_Ord'
]

df_final = df[final_columns].copy()
df_final.to_csv(OUT_PATH, index=False)

print(f"  Saved to: {OUT_PATH}")
print(f"  Final rows: {len(df_final)}")
print(f"  Final columns: {len(df_final.columns)}")

# ── Summary ───────────────────────────────────────────────────────────────────
print("\n" + "=" * 60)
print("Dataset Preparation Summary")
print("=" * 60)
print(f"  Input file  : {RAW_PATH}")
print(f"  Output file : {OUT_PATH}")
print(f"  Total rows  : {len(df_final)}")
print(f"\n  Job Title distribution:")
print(df_final['Job Title'].value_counts().to_string())
print(f"\n  Degree_Level distribution:")
print(df_final['Degree_Level'].value_counts().to_string())
print(f"\n  Experience_Years stats:")
print(df_final['Experience_Years'].describe().round(1).to_string())
print("\n  Dataset is ready. Run: python train.py")
print("=" * 60)
