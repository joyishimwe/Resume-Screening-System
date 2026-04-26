import { useNavigate } from 'react-router-dom'
import './About.css'
import './Welcome.css'

export default function About() {
  const navigate = useNavigate()

  return (
    <div className="about-wrapper">

      {/* Navbar */}
      <nav className="lp-nav" style={{ background: '#fff', borderBottom: '1px solid #e0e0e0' }}>
        <div className="lp-nav-brand" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
          🎯 <span>IRS</span>
        </div>
        <button className="lp-btn-ghost" onClick={() => navigate('/')}>← Back to Home</button>
      </nav>

      {/* Hero */}
      <section className="about-hero">
        <span className="lp-badge">About the System</span>
        <h1>Intelligent Recruitment System</h1>
        <p>
          An AI-powered capstone project developed at INES Ruhengeri, designed to automate
          resume screening and eliminate bias in the hiring process.
        </p>
      </section>

      {/* What is IRS */}
      <section className="about-section">
        <div className="about-two-col">
          <div>
            <h2>What is IRS?</h2>
            <p>
              The Intelligent Recruitment System (IRS) is a web-based application that uses
              Machine Learning (ML) and Natural Language Processing (NLP) to automatically
              screen job applicants' resumes after the application deadline.
            </p>
            <p>
              Instead of relying on manual review — which is slow, inconsistent, and prone to
              unconscious bias — IRS extracts key information from each resume (skills, education,
              experience) and compares it against the job requirements to produce a binary decision:
              <strong> Shortlisted</strong> or <strong>Not Shortlisted</strong>.
            </p>
            <p>
              The system serves three types of users: Admins who manage the platform, Recruiters
              who post jobs and view results, and Candidates who apply and receive notifications.
            </p>
          </div>
          <div className="about-highlight-box">
            <div className="about-stat"><span>🤖</span><strong>AI-Powered</strong><p>ML + NLP for resume analysis</p></div>
            <div className="about-stat"><span>⚖️</span><strong>Unbiased</strong><p>No human judgment in screening</p></div>
            <div className="about-stat"><span>⚡</span><strong>Fast</strong><p>Hundreds of resumes in seconds</p></div>
            <div className="about-stat"><span>🎯</span><strong>Accurate</strong><p>Skill & education matching</p></div>
          </div>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="about-section about-alt">
        <h2 className="about-section-title">Problem &amp; Solution</h2>
        <div className="about-two-col">
          <div className="about-problem-card">
            <h3>❌ The Problem</h3>
            <ul>
              <li>Recruiters spend only 6–10 minutes per resume under pressure</li>
              <li>Manual screening introduces unconscious bias (name, formatting, university)</li>
              <li>Traditional ATS systems rely on keyword matching and miss qualified candidates</li>
              <li>High application volumes lead to errors, delays, and increased hiring costs</li>
              <li>Inconsistent evaluation criteria across hundreds of applications</li>
            </ul>
          </div>
          <div className="about-solution-card">
            <h3>✅ Our Solution</h3>
            <ul>
              <li>NLP extracts skills, education, and experience from any resume format</li>
              <li>ML classifier objectively scores and shortlists candidates</li>
              <li>Sensitive attributes are excluded from the scoring model</li>
              <li>Candidates only see jobs matching their qualifications</li>
              <li>Automated notifications delivered immediately after screening</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Technology */}
      <section className="about-section">
        <h2 className="about-section-title">Technology Stack</h2>
        <div className="about-tech-grid">
          {[
            { layer: 'Frontend',  icon: '⚛️',  tech: 'React + Vite',         desc: 'Fast, component-based UI with React Router for navigation' },
            { layer: 'Backend',   icon: '🟢',  tech: 'Node.js + Express',    desc: 'RESTful API server handling authentication and data flow' },
            { layer: 'Database',  icon: '🗄️',  tech: 'MySQL',                desc: 'Relational database storing users, jobs, applications, and results' },
            { layer: 'NLP',       icon: '📝',  tech: 'spaCy / NLTK',         desc: 'Named Entity Recognition to extract skills, education, experience' },
            { layer: 'ML Model',  icon: '🤖',  tech: 'Python / scikit-learn', desc: 'Binary classifier (Logistic Regression / SVM) for shortlisting' },
            { layer: 'Auth',      icon: '🔒',  tech: 'JWT + bcrypt',          desc: 'Secure token-based authentication with hashed passwords' },
          ].map(t => (
            <div className="about-tech-card" key={t.layer}>
              <span className="about-tech-icon">{t.icon}</span>
              <div>
                <span className="about-tech-layer">{t.layer}</span>
                <strong>{t.tech}</strong>
                <p>{t.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How screening works */}
      <section className="about-section about-alt">
        <h2 className="about-section-title">How AI Screening Works</h2>
        <div className="about-pipeline">
          {[
            { icon: '📤', label: 'Resume Uploaded',       desc: 'Candidate submits PDF or DOCX resume' },
            { icon: '📄', label: 'Text Extraction',        desc: 'NLP parses and extracts raw text from the document' },
            { icon: '🔍', label: 'Entity Recognition',     desc: 'NER identifies skills, education level, and years of experience' },
            { icon: '📊', label: 'Feature Comparison',     desc: 'Extracted features are compared against job requirements' },
            { icon: '🤖', label: 'ML Classification',      desc: 'Trained model predicts: Shortlisted or Not Shortlisted' },
            { icon: '🔔', label: 'Candidate Notified',     desc: 'Result is stored and candidate receives instant notification' },
          ].map((s, i) => (
            <div className="about-pipe-step" key={i}>
              <div className="about-pipe-icon">{s.icon}</div>
              <div className="about-pipe-arrow">{i < 5 ? '→' : ''}</div>
              <strong>{s.label}</strong>
              <p>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Project Info */}
      <section className="about-section">
        <h2 className="about-section-title">Project Information</h2>
        <div className="about-info-grid">
          {[
            { label: 'Institution',    value: 'INES Ruhengeri' },
            { label: 'Department',     value: 'ICT — Information Technology' },
            { label: 'Level',          value: 'Bachelor of Technology (RQF Level 8)' },
            { label: 'Project Type',   value: 'Capstone Project' },
            { label: 'Student',        value: 'ISHIMWE Josiane' },
            { label: 'Reg. Number',    value: '25RP18661' },
            { label: 'Supervisor',     value: 'UWINEZA Joseph' },
            { label: 'Co-Supervisor',  value: 'NKURIKIYINKA Grace' },
            { label: 'Year',           value: 'January 2026, Musanze' },
            { label: 'Objective',      value: 'Automate resume screening using ML & NLP to improve fairness and efficiency' },
          ].map(item => (
            <div className="about-info-row" key={item.label}>
              <span className="about-info-label">{item.label}</span>
              <span className="about-info-value">{item.value}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="lp-footer">
        <p>🎯 Intelligent Recruitment System &nbsp;·&nbsp; INES Ruhengeri, ICT Department &nbsp;·&nbsp; 2026</p>
        <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>Powered by Machine Learning &amp; NLP</p>
      </footer>
    </div>
  )
}
