"""Quick script to clean the full dataset from its original location."""
import pandas as pd, re, os

full_path = r'd:\Y4 notes\Capston project\dataset.csv'
out_path  = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'dataset.csv')

print('Reading full dataset from:', full_path)
df = pd.read_csv(full_path, index_col=0)
print(f'Rows: {len(df)}')

def parse_degrees(d):
    if not isinstance(d, str): return 'Other', 'General'
    first = d.split(',')[0].strip()
    level = 'Other'
    if re.search(r'\bphd\b|\bdoctor', first, re.I):
        level = 'PhD'
    elif re.search(r"master'?s?", first, re.I):
        level = "Master's"
    elif re.search(r"bachelor'?s?", first, re.I):
        level = "Bachelor's"
    elif re.search(r'\bdiploma\b', first, re.I):
        level = 'Diploma'
    elif re.search(r'\bcertificate\b', first, re.I):
        level = 'Certificate'
    elif re.search(r'\bhigh school\b', first, re.I):
        level = 'High School'
    fm = re.search(r'\bin\s+(.+)$', first, re.I)
    field = fm.group(1).strip() if fm else 'General'
    return level, field

df[['Degree_Level', 'Degree_Field']] = df['Degrees'].apply(
    lambda x: pd.Series(parse_degrees(x))
)

df = df.rename(columns={'Job Title description': 'Job_Description'})
df['Certifications']       = df['Certifications'].fillna('').replace('none', '')
df['Previous_Job_Titles']  = df['Previous_Job_Titles'].fillna('none')
df['Skills']               = df['Skills'].fillna('')
df['Job_Description']      = df['Job_Description'].fillna('')
df['Candidate_Summary']    = ''

EDU_RANK = {'High School': 0, 'Certificate': 0, 'Other': 0,
            'Diploma': 1, "Bachelor's": 2, "Master's": 3, 'PhD': 4}
df['Degree_Level_Ord']     = df['Degree_Level'].map(EDU_RANK).fillna(0).astype(int)
df['Skill_Count']          = df['Skills'].apply(
    lambda s: len([x for x in str(s).split(',') if x.strip()]))
df['Has_Certifications']   = df['Certifications'].apply(
    lambda c: 1 if isinstance(c, str) and c.strip() else 0)
df['Has_Prior_Experience'] = df['Previous_Job_Titles'].apply(
    lambda p: 0 if not isinstance(p, str) or p.strip().lower() == 'none' else 1)
df['Years_Since_Grad']     = 2026 - pd.to_numeric(
    df['Graduation_Year'], errors='coerce').fillna(2026)
df['Dual_Degree']          = df['Degrees'].apply(
    lambda d: 1 if isinstance(d, str) and d.count(',') >= 1 else 0)

cols = ['Job Title', 'Age', 'Degree_Field', 'Degree_Level', 'Dual_Degree',
        'Graduation_Year', 'Experience_Years', 'Previous_Job_Titles',
        'Skills', 'Certifications', 'Job_Description', 'Candidate_Summary',
        'Skill_Count', 'Has_Certifications', 'Has_Prior_Experience',
        'Years_Since_Grad', 'Degree_Level_Ord']

df[cols].to_csv(out_path, index=False)

print('Saved to:', out_path)
print('Final rows:', len(df))
print('\nJob Title counts:')
print(df['Job Title'].value_counts().to_string())
print('\nDegree_Level counts:')
print(df['Degree_Level'].value_counts().to_string())
print('\nDataset ready. Run: python train.py')
