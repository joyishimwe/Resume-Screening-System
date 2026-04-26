"""
Synthetic dataset generator — used when Kaggle dataset is not available.
Generates realistic resume text for 3 job roles.
"""
import pandas as pd
import random

TEMPLATES = {
    'Data Science': [
        "Data scientist with {exp} years experience in Python, Machine Learning, TensorFlow, PyTorch, Pandas, NumPy, SQL, Statistics, NLP, Deep Learning, Scikit-learn. MSc Data Science.",
        "ML engineer skilled in Python, scikit-learn, TensorFlow, Keras, SQL, data analysis, feature engineering, model deployment. {exp} years. BSc Statistics.",
        "Data analyst with expertise in Python, R, SQL, Tableau, Power BI, machine learning, statistical modeling. {exp} years. Bachelor Data Science.",
        "AI researcher with deep learning, NLP, computer vision, Python, PyTorch, Hugging Face, SQL. {exp} years. MSc Artificial Intelligence.",
        "Business intelligence analyst with SQL, Python, Pandas, data visualization, machine learning, ETL pipelines. {exp} years.",
    ],
    'Java Developer': [
        "Java developer with {exp} years experience in Java, Spring Boot, MySQL, REST APIs, Docker, Git, Maven. Bachelor Computer Science.",
        "Backend Java engineer skilled in Java, Hibernate, Spring MVC, PostgreSQL, Microservices, AWS. {exp} years.",
        "Software engineer with Java, Spring, SQL, REST, Docker, Kubernetes, CI/CD. {exp} years experience.",
        "Java full stack developer with Java, Angular, MySQL, Spring Boot, REST API. {exp} years.",
        "Enterprise Java developer with Java EE, Spring, Oracle DB, REST, SOAP, Git. {exp} years.",
    ],
    'Python Developer': [
        "Python developer with {exp} years in Python, Django, Flask, PostgreSQL, REST API, Docker, AWS, Git.",
        "Backend Python engineer skilled in Python, FastAPI, SQLAlchemy, Redis, Celery, Docker. {exp} years.",
        "Full stack Python developer with Python, React, PostgreSQL, Docker, AWS Lambda. {exp} years.",
        "Python software engineer with Django, MySQL, REST APIs, Git, Linux, Docker. {exp} years.",
        "Python developer experienced in Flask, SQLite, PostgreSQL, REST, Docker, CI/CD. {exp} years.",
    ],
    'Web Designing': [
        "Web developer with {exp} years in HTML, CSS, JavaScript, PHP, MySQL, Bootstrap, jQuery, WordPress.",
        "Frontend developer skilled in HTML5, CSS3, JavaScript, React, Vue.js, Bootstrap, Sass, Git. {exp} years.",
        "Full stack web developer with PHP, Laravel, MySQL, JavaScript, HTML, CSS, REST APIs. {exp} years.",
        "UI/UX developer with HTML, CSS, JavaScript, Figma, React, Node.js, MongoDB. {exp} years.",
        "WordPress and web developer with PHP, MySQL, HTML, CSS, JavaScript, jQuery, Bootstrap. {exp} years.",
    ],
}

def generate_synthetic_data(n_per_role=200):
    rows = []
    for category, templates in TEMPLATES.items():
        for _ in range(n_per_role):
            exp = random.randint(0, 8)
            template = random.choice(templates)
            resume = template.format(exp=exp)
            # Add some noise
            noise = random.choice(['', ' Excellent communication skills.', ' Team player.', ' Problem solver.'])
            rows.append({'Category': category, 'Resume': resume + noise})

    df = pd.DataFrame(rows)
    df = df.sample(frac=1, random_state=42).reset_index(drop=True)
    print(f'  Generated {len(df)} synthetic resumes')
    return df
