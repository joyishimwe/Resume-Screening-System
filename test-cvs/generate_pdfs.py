"""
generate_pdfs.py
Generates 10 test CV PDFs using reportlab — fully text-extractable by pdf-parse / pdf.js.

Usage (from project root):
    python test-cvs/generate_pdfs.py
"""

import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.enums import TA_LEFT, TA_CENTER

# ── CV data ───────────────────────────────────────────────────────────────────

CVS = [
    {
        "filename": "cv_01_alice_software_engineer.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: Alice Mukamana"),
            ("body",   "Email: alice.mukamana@gmail.com"),
            ("body",   "Phone: +250788001001"),
            ("body",   "Address: Kigali, Rwanda"),
            ("body",   "Gender: Female"),
            ("section","Professional Summary"),
            ("body",   "Motivated Software Engineer with 3 years of experience building scalable web applications. Strong background in full-stack development using modern JavaScript frameworks and cloud technologies."),
            ("section","Education"),
            ("body",   "2016 - 2020: Bachelor's Degree in Computer Science, University of Rwanda, Kigali"),
            ("body",   "2021: AWS Certified Solutions Architect"),
            ("section","Work Experience"),
            ("body",   "2021 - 2024: Software Engineer at RwandaIT Solutions, Kigali"),
            ("body",   "- Developed REST APIs using Node.js and Express"),
            ("body",   "- Built frontend interfaces with React and TypeScript"),
            ("body",   "- Managed MySQL and MongoDB databases"),
            ("body",   "- Deployed applications on AWS using Docker and Kubernetes"),
            ("body",   "- Implemented CI/CD pipelines with Jenkins and GitHub Actions"),
            ("body",   "2020 - 2021: Junior Developer at TechHub Rwanda"),
            ("body",   "- Assisted in developing web applications using JavaScript and HTML/CSS"),
            ("section","Skills"),
            ("body",   "JavaScript, TypeScript, React, Node.js, Express, REST APIs, Git, Docker, Kubernetes, AWS, MySQL, MongoDB, HTML, CSS, Python, CI/CD, Linux, Agile, Scrum"),
            ("section","Certifications"),
            ("body",   "AWS Certified Solutions Architect (2021), Scrum Master Certified (2022)"),
            ("section","Languages"),
            ("body",   "English: Fluent | Kinyarwanda: Native | French: Basic"),
        ]
    },
    {
        "filename": "cv_02_bob_data_scientist.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: Bob Kalisa"),
            ("body",   "Email: bob.kalisa@gmail.com"),
            ("body",   "Phone: +250788002002"),
            ("body",   "Address: Musanze, Rwanda"),
            ("body",   "Gender: Male"),
            ("section","Professional Summary"),
            ("body",   "Experienced Data Scientist with 5 years specializing in machine learning, NLP, and predictive analytics. Passionate about turning complex data into actionable business insights."),
            ("section","Education"),
            ("body",   "2013 - 2017: Bachelor's Degree in Statistics, University of Rwanda"),
            ("body",   "2019: Master's Degree in Data Science, Carnegie Mellon University Africa, Kigali"),
            ("section","Work Experience"),
            ("body",   "2019 - 2024: Senior Data Scientist at MTN Rwanda, Kigali"),
            ("body",   "- Built machine learning models for customer churn prediction (92% accuracy)"),
            ("body",   "- Developed NLP pipelines for sentiment analysis on customer feedback"),
            ("body",   "- Created data visualization dashboards using Tableau and Power BI"),
            ("body",   "- Managed large datasets using SQL, Pandas, and Apache Spark"),
            ("body",   "- Deployed ML models to production using TensorFlow and PyTorch"),
            ("body",   "2017 - 2019: Data Analyst at Bank of Kigali"),
            ("body",   "- Analyzed financial data and generated monthly reports"),
            ("body",   "- Built statistical models for credit risk assessment"),
            ("body",   "- Used Python and R for data analysis and visualization"),
            ("section","Skills"),
            ("body",   "Python, R, SQL, Machine Learning, Deep Learning, TensorFlow, PyTorch, Pandas, NumPy, NLP, Statistics, Data Analysis, Feature Engineering, Tableau, Power BI, Spark, Scikit-learn, Keras, Data Visualization"),
            ("section","Certifications"),
            ("body",   "Google Data Analytics Professional Certificate (2020), TensorFlow Developer Certificate (2021), IBM Data Science Professional Certificate (2022)"),
            ("section","Languages"),
            ("body",   "English: Fluent | Kinyarwanda: Native | French: Good"),
        ]
    },
    {
        "filename": "cv_03_claire_web_developer.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: Claire Uwimana"),
            ("body",   "Email: claire.uwimana@gmail.com"),
            ("body",   "Phone: +250788003003"),
            ("body",   "Address: Huye, Rwanda"),
            ("body",   "Gender: Female"),
            ("section","Professional Summary"),
            ("body",   "Creative Web Developer with 4 years of experience designing and building responsive, user-friendly web applications. Passionate about UI/UX design and modern frontend technologies."),
            ("section","Education"),
            ("body",   "2015 - 2019: Bachelor's Degree in Information Technology, University of Rwanda, Huye Campus"),
            ("body",   "2020: Google UX Design Certificate"),
            ("section","Work Experience"),
            ("body",   "2020 - 2024: Frontend Web Developer at Andela Rwanda, Kigali"),
            ("body",   "- Built responsive web applications using React, Vue.js, and Angular"),
            ("body",   "- Designed UI components with Figma and implemented with CSS/Sass"),
            ("body",   "- Integrated REST APIs and GraphQL endpoints"),
            ("body",   "- Optimized website performance achieving 95+ Lighthouse scores"),
            ("body",   "2019 - 2020: Junior Web Developer at Digital Umuganda"),
            ("body",   "- Developed static websites using HTML, CSS, and JavaScript"),
            ("body",   "- Maintained WordPress sites and implemented Bootstrap themes"),
            ("section","Skills"),
            ("body",   "HTML, CSS, JavaScript, React, Vue, Angular, Next.js, TypeScript, Sass, Bootstrap, Tailwind, Figma, GraphQL, REST APIs, Git, Node.js, MongoDB, UI/UX, WordPress"),
            ("section","Certifications"),
            ("body",   "Google UX Design Certificate (2020), Meta Front-End Developer Certificate (2022), AWS Certified Developer (2023)"),
            ("section","Languages"),
            ("body",   "English: Fluent | Kinyarwanda: Native | French: Good"),
        ]
    },
    {
        "filename": "cv_04_david_devops_engineer.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: David Niyonzima"),
            ("body",   "Email: david.niyonzima@gmail.com"),
            ("body",   "Phone: +250788004004"),
            ("body",   "Address: Kigali, Rwanda"),
            ("body",   "Gender: Male"),
            ("section","Professional Summary"),
            ("body",   "DevOps Engineer with 4 years of experience in cloud infrastructure, automation, and CI/CD pipelines. Expert in containerization and orchestration technologies."),
            ("section","Education"),
            ("body",   "2014 - 2018: Bachelor's Degree in Computer Engineering, INES Ruhengeri"),
            ("body",   "2020: Certified Kubernetes Administrator"),
            ("section","Work Experience"),
            ("body",   "2020 - 2024: DevOps Engineer at Irembo, Kigali"),
            ("body",   "- Managed AWS cloud infrastructure for government digital services"),
            ("body",   "- Built and maintained CI/CD pipelines using Jenkins and GitHub Actions"),
            ("body",   "- Containerized applications using Docker and orchestrated with Kubernetes"),
            ("body",   "- Implemented Infrastructure as Code using Terraform and Ansible"),
            ("body",   "- Monitored systems using Prometheus, Grafana, and ELK stack"),
            ("body",   "- Reduced deployment time by 70% through automation"),
            ("body",   "2018 - 2020: System Administrator at Rwanda Revenue Authority"),
            ("body",   "- Managed Linux servers and network infrastructure"),
            ("body",   "- Implemented backup and disaster recovery procedures"),
            ("section","Skills"),
            ("body",   "AWS, Azure, GCP, Docker, Kubernetes, Terraform, Ansible, Jenkins, GitHub Actions, Linux, Bash, Python, CI/CD, Git, Nginx, Apache, Prometheus, Grafana, Redis, PostgreSQL, MySQL"),
            ("section","Certifications"),
            ("body",   "Certified Kubernetes Administrator (2020), AWS Certified Solutions Architect (2021), Certified Ethical Hacker (2022)"),
            ("section","Languages"),
            ("body",   "English: Fluent | Kinyarwanda: Native"),
        ]
    },
    {
        "filename": "cv_05_esther_ml_engineer.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: Esther Ingabire"),
            ("body",   "Email: esther.ingabire@gmail.com"),
            ("body",   "Phone: +250788005005"),
            ("body",   "Address: Kigali, Rwanda"),
            ("body",   "Gender: Female"),
            ("section","Professional Summary"),
            ("body",   "Machine Learning Engineer with 3 years of experience developing and deploying ML models in production environments. Specialized in computer vision and natural language processing."),
            ("section","Education"),
            ("body",   "2015 - 2019: Bachelor's Degree in Electrical Engineering, University of Rwanda"),
            ("body",   "2021: Master's Degree in Artificial Intelligence, Carnegie Mellon University Africa"),
            ("section","Work Experience"),
            ("body",   "2021 - 2024: Machine Learning Engineer at Zipline Rwanda, Kigali"),
            ("body",   "- Developed computer vision models for drone delivery route optimization"),
            ("body",   "- Built NLP models for automated customer support (85% accuracy)"),
            ("body",   "- Deployed ML models using TensorFlow Serving and PyTorch"),
            ("body",   "- Managed data pipelines using Apache Kafka and Spark"),
            ("body",   "2019 - 2021: AI Research Assistant, Carnegie Mellon University Africa"),
            ("body",   "- Conducted research on deep learning for medical image analysis"),
            ("body",   "- Implemented classification and regression models using Scikit-learn"),
            ("section","Skills"),
            ("body",   "Python, TensorFlow, PyTorch, Scikit-learn, Keras, Machine Learning, Deep Learning, NLP, Computer Vision, SQL, Pandas, NumPy, Spark, Docker, AWS, Git, Feature Engineering, Neural Networks, Data Analysis, Statistics, R, Tableau"),
            ("section","Certifications"),
            ("body",   "TensorFlow Developer Certificate (2021), Google Cloud Professional ML Engineer (2022), Microsoft Azure AI Engineer Associate (2023)"),
            ("section","Languages"),
            ("body",   "English: Fluent | Kinyarwanda: Native | French: Good"),
        ]
    },
    {
        "filename": "cv_06_frank_backend_developer.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: Frank Habimana"),
            ("body",   "Email: frank.habimana@gmail.com"),
            ("body",   "Phone: +250788006006"),
            ("body",   "Address: Rubavu, Rwanda"),
            ("body",   "Gender: Male"),
            ("section","Professional Summary"),
            ("body",   "Backend Software Engineer with 5 years of experience building high-performance APIs and microservices. Expert in Java, Spring Boot, and distributed systems."),
            ("section","Education"),
            ("body",   "2013 - 2017: Bachelor's Degree in Software Engineering, INES Ruhengeri"),
            ("body",   "2019: Oracle Java Certification"),
            ("section","Work Experience"),
            ("body",   "2019 - 2024: Senior Backend Engineer at BK TecHouse, Kigali"),
            ("body",   "- Designed and built microservices architecture for banking platform"),
            ("body",   "- Developed REST APIs using Java Spring Boot serving 500K+ daily requests"),
            ("body",   "- Managed PostgreSQL and Redis databases for high-performance caching"),
            ("body",   "- Implemented message queuing with Apache Kafka for event-driven architecture"),
            ("body",   "- Led team of 5 backend developers and conducted code reviews"),
            ("body",   "2017 - 2019: Java Developer at Rwanda Social Security Board"),
            ("body",   "- Built enterprise applications using Java and Spring Framework"),
            ("body",   "- Developed SQL queries and stored procedures for Oracle database"),
            ("section","Skills"),
            ("body",   "Java, Spring Boot, Spring Framework, Microservices, REST APIs, SQL, PostgreSQL, MySQL, Oracle, Redis, Apache Kafka, Docker, Kubernetes, Git, Linux, Maven, Gradle, JUnit, CI/CD, AWS, Agile, Scrum"),
            ("section","Certifications"),
            ("body",   "Oracle Java Certification (2019), Certified Kubernetes Administrator (2021), AWS Certified Developer (2022)"),
            ("section","Languages"),
            ("body",   "English: Fluent | Kinyarwanda: Native | French: Basic"),
        ]
    },
    {
        "filename": "cv_07_grace_data_analyst.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: Grace Mutesi"),
            ("body",   "Email: grace.mutesi@gmail.com"),
            ("body",   "Phone: +250788007007"),
            ("body",   "Address: Musanze, Rwanda"),
            ("body",   "Gender: Female"),
            ("section","Professional Summary"),
            ("body",   "Data Analyst with 3 years of experience transforming raw data into meaningful insights. Skilled in statistical analysis, data visualization, and business intelligence reporting."),
            ("section","Education"),
            ("body",   "2016 - 2020: Bachelor's Degree in Statistics and Applied Mathematics, University of Rwanda"),
            ("body",   "2021: Google Data Analytics Professional Certificate"),
            ("section","Work Experience"),
            ("body",   "2021 - 2024: Data Analyst at Rwanda Development Board, Kigali"),
            ("body",   "- Analyzed investment data and produced monthly performance reports"),
            ("body",   "- Built interactive dashboards using Tableau and Power BI for executive team"),
            ("body",   "- Wrote complex SQL queries to extract and transform data from multiple sources"),
            ("body",   "- Performed statistical analysis using Python and R to identify business trends"),
            ("body",   "- Automated reporting processes saving 15 hours per week"),
            ("body",   "2020 - 2021: Junior Data Analyst at Equity Bank Rwanda"),
            ("body",   "- Collected and cleaned financial datasets for analysis"),
            ("body",   "- Created Excel reports and pivot tables for management"),
            ("section","Skills"),
            ("body",   "SQL, Python, R, Excel, Tableau, Power BI, Statistics, Data Analysis, Data Visualization, Pandas, NumPy, Machine Learning, Feature Engineering, MySQL, PostgreSQL, Google Analytics, Business Intelligence, Regression, Classification"),
            ("section","Certifications"),
            ("body",   "Google Data Analytics Professional Certificate (2021), Microsoft Power BI Data Analyst (2022), Oracle Certified Professional (2023)"),
            ("section","Languages"),
            ("body",   "English: Fluent | Kinyarwanda: Native | French: Good"),
        ]
    },
    {
        "filename": "cv_08_henry_fullstack_developer.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: Henry Nkurunziza"),
            ("body",   "Email: henry.nkurunziza@gmail.com"),
            ("body",   "Phone: +250788008008"),
            ("body",   "Address: Kigali, Rwanda"),
            ("body",   "Gender: Male"),
            ("section","Professional Summary"),
            ("body",   "Full Stack Developer with 4 years of experience building end-to-end web applications. Proficient in both frontend and backend technologies with strong problem-solving skills."),
            ("section","Education"),
            ("body",   "2015 - 2019: Bachelor's Degree in Computer Science, INES Ruhengeri"),
            ("body",   "2020: Meta Front-End Developer Certificate"),
            ("section","Work Experience"),
            ("body",   "2020 - 2024: Full Stack Developer at Klab Rwanda, Kigali"),
            ("body",   "- Built full-stack web applications using React, Node.js, and MongoDB"),
            ("body",   "- Developed RESTful APIs and GraphQL endpoints for mobile and web clients"),
            ("body",   "- Implemented authentication systems using JWT and OAuth"),
            ("body",   "- Deployed applications on AWS using Docker containers"),
            ("body",   "2019 - 2020: Web Developer Intern at Rwanda ICT Chamber"),
            ("body",   "- Developed company website using HTML, CSS, JavaScript and PHP"),
            ("body",   "- Built content management system using Laravel framework"),
            ("section","Skills"),
            ("body",   "JavaScript, TypeScript, React, Next.js, Node.js, Express, MongoDB, MySQL, PostgreSQL, GraphQL, REST APIs, HTML, CSS, Sass, Bootstrap, Tailwind, Docker, AWS, Git, PHP, Laravel, Vue, Angular, Redis, JWT, OAuth, Agile"),
            ("section","Certifications"),
            ("body",   "Meta Front-End Developer Certificate (2020), AWS Certified Developer (2022), freeCodeCamp Responsive Web Design (2019)"),
            ("section","Languages"),
            ("body",   "English: Fluent | Kinyarwanda: Native | French: Basic"),
        ]
    },
    {
        "filename": "cv_09_irene_cybersecurity.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: Irene Nyiraneza"),
            ("body",   "Email: irene.nyiraneza@gmail.com"),
            ("body",   "Phone: +250788009009"),
            ("body",   "Address: Kigali, Rwanda"),
            ("body",   "Gender: Female"),
            ("section","Professional Summary"),
            ("body",   "Cybersecurity Specialist with 4 years of experience protecting enterprise systems from threats. Expert in penetration testing, network security, and incident response."),
            ("section","Education"),
            ("body",   "2015 - 2019: Bachelor's Degree in Information Technology, University of Rwanda"),
            ("body",   "2020: Certified Ethical Hacker (CEH)"),
            ("body",   "2021: Master's Degree in Cybersecurity, Carnegie Mellon University Africa"),
            ("section","Work Experience"),
            ("body",   "2021 - 2024: Cybersecurity Analyst at Rwanda Information Society Authority (RISA)"),
            ("body",   "- Conducted penetration testing on government digital infrastructure"),
            ("body",   "- Implemented network security policies and firewall configurations"),
            ("body",   "- Responded to security incidents and performed forensic analysis"),
            ("body",   "- Developed security awareness training for 500+ government employees"),
            ("body",   "2019 - 2021: IT Security Officer at Bank of Kigali"),
            ("body",   "- Managed network security and access control systems"),
            ("body",   "- Performed vulnerability assessments and risk analysis"),
            ("section","Skills"),
            ("body",   "Network Security, Penetration Testing, Ethical Hacking, Firewalls, Linux, Python, Bash, SQL, Risk Assessment, Incident Response, SIEM, Cryptography, AWS Security, Docker, Kubernetes, Git, Cybersecurity, Forensics, Compliance, ISO 27001"),
            ("section","Certifications"),
            ("body",   "Certified Ethical Hacker (2020), Certified Information Systems Security Professional (2021), CompTIA Security+ (2022), Cisco Certified Network Associate (2023)"),
            ("section","Languages"),
            ("body",   "English: Fluent | Kinyarwanda: Native | French: Good"),
        ]
    },
    {
        "filename": "cv_10_james_junior_developer.pdf",
        "content": [
            ("title",  "CURRICULUM VITAE"),
            ("section","Personal Information"),
            ("body",   "Name: James Nshimiyimana"),
            ("body",   "Email: james.nshimiyimana@gmail.com"),
            ("body",   "Phone: +250788010010"),
            ("body",   "Address: Huye, Rwanda"),
            ("body",   "Gender: Male"),
            ("section","Professional Summary"),
            ("body",   "Recent Computer Science graduate with strong foundation in software development. Eager to apply programming skills in a professional environment and grow as a developer."),
            ("section","Education"),
            ("body",   "2020 - 2024: Bachelor's Degree in Computer Science, University of Rwanda, Huye Campus"),
            ("body",   "2023: Internship at Rwanda Coding Academy"),
            ("section","Work Experience"),
            ("body",   "2023: Software Development Intern at Rwanda Coding Academy, Kigali (3 months)"),
            ("body",   "- Assisted in developing web applications using JavaScript and React"),
            ("body",   "- Fixed bugs and wrote unit tests for existing codebase"),
            ("body",   "- Participated in daily stand-ups and sprint planning meetings"),
            ("body",   "2022: IT Support Intern at Huye District Office (2 months)"),
            ("body",   "- Provided technical support to staff"),
            ("body",   "- Maintained computer hardware and software"),
            ("section","Projects"),
            ("body",   "- Student Management System: Built using PHP, MySQL, HTML, CSS, JavaScript"),
            ("body",   "- Weather App: React application consuming OpenWeather API"),
            ("body",   "- Portfolio Website: Responsive website using HTML, CSS, JavaScript"),
            ("section","Skills"),
            ("body",   "JavaScript, React, HTML, CSS, Python, Java, SQL, MySQL, Git, PHP, Node.js, Bootstrap, REST APIs, Linux, Problem Solving, Teamwork"),
            ("section","Certifications"),
            ("body",   "freeCodeCamp JavaScript Algorithms (2023), Google IT Support Certificate (2023)"),
            ("section","Languages"),
            ("body",   "English: Good | Kinyarwanda: Native | French: Basic"),
        ]
    },
]


# ── PDF builder ───────────────────────────────────────────────────────────────

def build_pdf(cv, out_dir):
    filepath = os.path.join(out_dir, cv["filename"])

    doc = SimpleDocTemplate(
        filepath,
        pagesize=A4,
        rightMargin=2*cm, leftMargin=2*cm,
        topMargin=2*cm,   bottomMargin=2*cm,
    )

    styles = getSampleStyleSheet()

    style_title = ParagraphStyle(
        'CVTitle',
        parent=styles['Normal'],
        fontSize=16,
        fontName='Helvetica-Bold',
        alignment=TA_CENTER,
        spaceAfter=12,
        textColor=colors.HexColor('#1e3a5f'),
    )
    style_section = ParagraphStyle(
        'CVSection',
        parent=styles['Normal'],
        fontSize=11,
        fontName='Helvetica-Bold',
        spaceBefore=10,
        spaceAfter=4,
        textColor=colors.HexColor('#1e3a5f'),
        borderPad=2,
    )
    style_body = ParagraphStyle(
        'CVBody',
        parent=styles['Normal'],
        fontSize=10,
        fontName='Helvetica',
        spaceAfter=3,
        leading=14,
    )

    story = []
    for kind, text in cv["content"]:
        # Escape ampersands for ReportLab XML parser
        safe = text.replace('&', '&amp;')
        if kind == "title":
            story.append(Paragraph(safe, style_title))
            story.append(Spacer(1, 4))
        elif kind == "section":
            story.append(Paragraph(safe, style_section))
        elif kind == "body":
            story.append(Paragraph(safe, style_body))

    doc.build(story)
    return os.path.getsize(filepath)


# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    out_dir    = os.path.join(script_dir, 'pdf')
    os.makedirs(out_dir, exist_ok=True)

    print(f"Generating {len(CVS)} PDFs with reportlab -> {out_dir}\n")

    for cv in CVS:
        size = build_pdf(cv, out_dir)
        print(f"  OK  {cv['filename']:50s}  ({size/1024:.1f} KB)")

    print(f"\nDone! {len(CVS)} PDFs saved to: {out_dir}")
    print("\nThese PDFs use Helvetica with proper encoding — fully readable by pdf-parse v2 / pdf.js.")
    print("Upload any from the candidate Profile page to test CV analysis.")


if __name__ == '__main__':
    main()
