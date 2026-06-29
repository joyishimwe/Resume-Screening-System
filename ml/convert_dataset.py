"""
Convert the new dataset format to the format expected by train.py.
New format columns: ,Job Title,Age,Degrees,Graduation_Year,Experience_Years,
                    Previous_Job_Titles,Skills,Certifications,Job Title description
Old format columns: Job Title,Age,Degree_Field,Degree_Level,Experience_Years,
                    Previous_Job_Titles,Skills,Certifications,Job_Description
"""
import pandas as pd
import re
import os

BASE = os.path.dirname(os.path.abspath(__file__))
RAW  = os.path.join(BASE, 'data', 'new_dataset_raw.csv')
OUT  = os.path.join(BASE, 'data', 'dataset.csv')

def parse_degrees(degrees_str):
    """
    Parse combined degree string like "Master's in Robotics" or
    "PhD in Electrical Engineering, Bachelor's in Computer Science"
    Returns (degree_level, degree_field)
    """
    if not isinstance(degrees_str, str) or not degrees_str.strip():
        return "Other", "Other"

    # Take the first degree mentioned (highest usually listed first)
    first = degrees_str.split(',')[0].strip()

    # Extract level
    level = "Other"
    if re.search(r'\bphd\b|\bdoctor', first, re.I):
        level = "PhD"
    elif re.search(r"\bmaster'?s?\b|\bm\.sc\b|\bmsc\b|\bmba\b", first, re.I):
        level = "Master's"
    elif re.search(r"\bbachelor'?s?\b|\bb\.sc\b|\bbsc\b|\bundergraduate\b", first, re.I):
        level = "Bachelor's"
    elif re.search(r'\bdiploma\b|\bassociate\b|\bhnd\b', first, re.I):
        level = "Diploma"
    elif re.search(r'\bcertificate\b', first, re.I):
        level = "Certificate"
    elif re.search(r'\bhigh school\b|\bsecondary\b', first, re.I):
        level = "High School"

    # Extract field — everything after "in "
    field_match = re.search(r'\bin\s+(.+)$', first, re.I)
    field = field_match.group(1).strip() if field_match else "General"

    return level, field

# Read new raw dataset
print(f"Reading {RAW}...")
df_raw = pd.read_csv(RAW, index_col=0)
print(f"  Rows: {len(df_raw)}, Columns: {list(df_raw.columns)}")
print(f"  Job Title counts:\n{df_raw['Job Title'].value_counts()}")

# Parse degrees
df_raw[['Degree_Level', 'Degree_Field']] = df_raw['Degrees'].apply(
    lambda x: pd.Series(parse_degrees(x))
)

# Rename columns to match train.py expectations
df_new = pd.DataFrame({
    'Job Title':           df_raw['Job Title'],
    'Age':                 df_raw['Age'],
    'Degree_Field':        df_raw['Degree_Field'],
    'Degree_Level':        df_raw['Degree_Level'],
    'Graduation_Year':     df_raw['Graduation_Year'],
    'Experience_Years':    df_raw['Experience_Years'],
    'Previous_Job_Titles': df_raw['Previous_Job_Titles'].fillna('none'),
    'Skills':              df_raw['Skills'].fillna(''),
    'Certifications':      df_raw['Certifications'].fillna(''),
    'Job_Description':     df_raw['Job Title description'].fillna(''),
    'Candidate_Summary':   '',
})

print(f"\nConverted dataset:")
print(f"  Rows: {len(df_new)}")
print(f"  Job Title counts:\n{df_new['Job Title'].value_counts()}")
print(f"  Degree_Level sample:\n{df_new['Degree_Level'].value_counts().head()}")

df_new.to_csv(OUT, index=False)
print(f"\nSaved to {OUT}")
