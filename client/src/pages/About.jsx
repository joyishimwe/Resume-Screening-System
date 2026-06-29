import { useNavigate } from 'react-router-dom'
import './About.css'
import './Welcome.css'
import { NavBrand, SiteFooter } from '../components/Logo'
import {
  IconChevronRight,
  IconCheckCircle,
  IconClock,
  IconUsers,
  IconBriefcase,
  IconFileText,
  IconLayers,
  IconLock,
  IconMail,
  IconUpload,
  IconGraduation,
} from '../components/Icons'

const HIGHLIGHTS = [
  { Icon: IconCheckCircle, title: 'Automated screening', desc: 'Applications reviewed when job deadlines close' },
  { Icon: IconUsers, title: 'Role-based access', desc: 'Separate workflows for admins, recruiters, and candidates' },
  { Icon: IconClock, title: 'Faster turnaround', desc: 'Recruiters receive ranked results without manual sorting' },
  { Icon: IconGraduation, title: 'Requirement matching', desc: 'Skills and education compared to each job posting' },
]

const TECH_STACK = [
  { layer: 'Frontend', Icon: IconLayers, tech: 'React + Vite', desc: 'Component-based UI with React Router and Vite' },
  { layer: 'Backend', Icon: IconBriefcase, tech: 'Node.js + Express', desc: 'REST API for auth, uploads, jobs, and applications' },
  { layer: 'Database', Icon: IconFileText, tech: 'MySQL', desc: 'Stores users, jobs, applications, and screening records' },
  { layer: 'Text extract', Icon: IconUpload, tech: 'pdf-parse + mammoth', desc: 'Reads text from uploaded PDF and DOCX resumes' },
  { layer: 'Screening', Icon: IconCheckCircle, tech: 'Random Forest + TF-IDF', desc: 'Classifies resumes against job requirements' },
  { layer: 'ML API', Icon: IconLayers, tech: 'Python + Flask', desc: 'Serves the screening model to the backend' },
  { layer: 'Auth', Icon: IconLock, tech: 'JWT + bcrypt', desc: 'Secure sign-in with hashed passwords and role checks' },
  { layer: 'Email', Icon: IconMail, tech: 'Nodemailer', desc: 'Notifies candidates when application status changes' },
]

const PIPELINE = [
  { Icon: IconUpload, label: 'Resume uploaded', desc: 'Candidate submits a PDF or DOCX file' },
  { Icon: IconFileText, label: 'Text extraction', desc: 'System reads and stores resume content' },
  { Icon: IconGraduation, label: 'Profile matching', desc: 'Skills and education checked against the job' },
  { Icon: IconLayers, label: 'Screening', desc: 'Model scores each application after the deadline' },
  { Icon: IconCheckCircle, label: 'Shortlist decision', desc: 'Status set to shortlisted or not shortlisted' },
  { Icon: IconMail, label: 'Notification', desc: 'Candidate receives an in-app and email update' },
]

export default function About() {
  const navigate = useNavigate()

  return (
    <div className="lp-wrapper about-page">
      <nav className="lp-nav">
        <NavBrand onClick={() => navigate('/')} />
        <div className="lp-nav-links">
          <button type="button" className="lp-btn-text" onClick={() => navigate('/')}>
            Back to home
          </button>
          <button type="button" className="lp-btn-primary" onClick={() => navigate('/login?role=candidate')}>
            Sign in
          </button>
        </div>
      </nav>

      <section className="about-hero lp-hero--compact">
        <div className="lp-hero-inner lp-hero-inner--compact">
          <div className="lp-hero-content">
            <p className="about-eyebrow">About RSS</p>
            <h1>Resume Screening System</h1>
            <p>
              A recruitment platform built at Musanze College to help organizations post jobs,
              collect applications, and screen candidates after deadlines.
            </p>
          </div>
        </div>
      </section>

      <section className="about-section">
        <div className="about-inner">
          <div className="about-two-col">
            <div>
              <h2>What is RSS?</h2>
              <p>
                The Resume Screening System (RSS) is a web application that connects recruiters
                and candidates through a structured hiring workflow.
              </p>
              <p>
                Recruiters publish roles with clear requirements and deadlines. Candidates build
                a profile, upload a CV, and apply to matching positions. When a posting closes,
                pending applications are screened and ranked so recruiters can focus on the best fits.
              </p>
              <p>
                The platform supports three roles: administrators manage users and settings,
                recruiters manage jobs and review applicants, and candidates apply and track outcomes.
              </p>
            </div>
            <div className="about-highlight-box">
              {HIGHLIGHTS.map(({ Icon, title, desc }) => (
                <div className="about-stat" key={title}>
                  <span className="about-stat-icon" aria-hidden="true">
                    <Icon size={22} />
                  </span>
                  <strong>{title}</strong>
                  <p>{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="about-section about-alt">
        <div className="about-inner">
          <h2 className="about-section-title">Problem and solution</h2>
          <div className="about-two-col">
            <div className="about-problem-card">
              <h3>The challenge</h3>
              <ul>
                <li>High application volumes slow down manual resume review</li>
                <li>Inconsistent criteria when many CVs are reviewed under time pressure</li>
                <li>Keyword-only tools can miss qualified candidates</li>
                <li>Delayed feedback leaves candidates uncertain about their status</li>
                <li>Recruiters spend significant time on administrative screening tasks</li>
              </ul>
            </div>
            <div className="about-solution-card">
              <h3>How RSS helps</h3>
              <ul>
                <li>Structured job posts with skills, education, and experience requirements</li>
                <li>Automated screening runs when each job deadline passes</li>
                <li>Consistent scoring based on resume content and job criteria</li>
                <li>Candidates see matching roles and track application status</li>
                <li>Notifications sent when screening results are available</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="about-section">
        <div className="about-inner">
          <h2 className="about-section-title">Technology stack</h2>
          <div className="about-tech-grid">
            {TECH_STACK.map(({ layer, Icon, tech, desc }) => (
              <article className="about-tech-card" key={layer}>
                <span className="about-tech-icon" aria-hidden="true">
                  <Icon size={24} />
                </span>
                <div>
                  <span className="about-tech-layer">{layer}</span>
                  <strong>{tech}</strong>
                  <p>{desc}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="about-section about-alt">
        <div className="about-inner">
          <h2 className="about-section-title">How screening works</h2>
          <div className="about-pipeline">
            {PIPELINE.map(({ Icon, label, desc }, i) => (
              <div className="about-pipe-step" key={label}>
                <span className="about-pipe-icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                {i < PIPELINE.length - 1 && (
                  <span className="about-pipe-arrow" aria-hidden="true">
                    <IconChevronRight size={16} />
                  </span>
                )}
                <strong>{label}</strong>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
