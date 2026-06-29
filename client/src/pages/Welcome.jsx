import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import "./Welcome.css"
import { registerCandidate, getJobs } from "../api"
import { SignInForm } from "../components/SignInForm"
import {
  IconClose,
  IconBriefcase,
  IconMapPin,
  IconGraduation,
  IconClock,
  IconCalendar,
  IconChevronRight,
  IconSearch,
  IconCheckCircle,
  IconLayers,
  IconUser,
  IconBell,
} from "../components/Icons"
import { NavBrand, SiteFooter } from "../components/Logo"

const EDU_OPTIONS = [
  { value: "high_school", label: "High School" },
  { value: "diploma",     label: "Diploma / Associate" },
  { value: "bachelor",    label: "Bachelor Degree" },
  { value: "master",      label: "Master Degree" },
  { value: "phd",         label: "PhD" },
]
const EDU_LABEL = { high_school:"High School", diploma:"Diploma", bachelor:"Bachelor Degree", master:"Master Degree", phd:"PhD", a2:"A2" }
const EDU_RANK  = { high_school:1, a2:2, diploma:2, bachelor:3, master:4, phd:5 }
const daysLeft  = (d) => Math.ceil((new Date(d) - new Date()) / 86400000)

const JOB_TYPE_LABEL = {
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
  internship: "Internship",
}

const ROLE_HOME = {
  admin: "/admin/dashboard",
  recruiter: "/recruiter/dashboard",
  candidate: "/candidate/dashboard",
}

export default function Welcome() {
  const navigate = useNavigate()
  const [jobs,     setJobs]     = useState([])
  const [jobSearch, setJobSearch] = useState("")
  const [jobType, setJobType] = useState("all")
  const [jobEducation, setJobEducation] = useState("all")
  const [modal,    setModal]    = useState(null)
  const [jobModal, setJobModal] = useState(null)
  const [regStep,  setRegStep]  = useState(1)
  const [pendingJob, setPendingJob] = useState(null)
  const emptyReg = { full_name:"", email:"", phone:"", password:"", confirm_password:"", gender:"", education:"", field_of_study:"" }
  const [regForm,   setRegForm]   = useState(emptyReg)
  const [regErrors, setRegErrors] = useState({})
  const [regDone,   setRegDone]   = useState(false)

  useEffect(() => {
    getJobs().then(data => setJobs(data.filter(j => j.status === "open"))).catch(console.error)
  }, [])

  const availableTypes = [...new Set(jobs.map(j => j.job_type).filter(Boolean))]
  const availableEducation = [...new Set(jobs.map(j => j.required_education).filter(Boolean))]
  const visibleJobs = jobs.filter(job => {
    const search = jobSearch.trim().toLowerCase()
    const searchable = [
      job.title,
      job.location,
      job.description,
      job.required_skills,
      JOB_TYPE_LABEL[job.job_type] || job.job_type,
      EDU_LABEL[job.required_education] || job.required_education,
    ].filter(Boolean).join(" ").toLowerCase()
    const matchesSearch = !search || searchable.includes(search)
    const matchesType = jobType === "all" || job.job_type === jobType
    const matchesEducation = jobEducation === "all" || job.required_education === jobEducation
    return matchesSearch && matchesType && matchesEducation
  })
  const closingSoon = jobs.filter(job => {
    const days = daysLeft(job.deadline)
    return days >= 0 && days <= 7
  }).length
  const locationCount = new Set(jobs.map(j => j.location).filter(Boolean)).size

  const closeModal = () => { setModal(null); setRegStep(1); setRegDone(false) }

  const openSignIn = () => setModal("signin")

  const handleSignInSuccess = (user) => {
    closeModal()
    setJobModal(null)
    if (user.role === "candidate") {
      navigate(pendingJob ? "/candidate/jobs" : ROLE_HOME.candidate)
    } else {
      navigate(ROLE_HOME[user.role] || "/")
    }
    setPendingJob(null)
  }

  const handleApplyClick = (job) => { setPendingJob(job); setJobModal(null); setModal("signin") }

  const validateStep1 = () => {
    const e = {}
    if (!regForm.full_name.trim()) e.full_name = "Required"
    if (!regForm.email.trim()) e.email = "Required"
    else if (!/\S+@\S+\.\S+/.test(regForm.email)) e.email = "Invalid email"
    if (!regForm.phone.trim()) e.phone = "Required"
    if (!regForm.password) e.password = "Required"
    else if (regForm.password.length < 6) e.password = "Min. 6 characters"
    if (regForm.password !== regForm.confirm_password) e.confirm_password = "Passwords do not match"
    return e
  }
  const validateStep2 = () => {
    const e = {}
    if (!regForm.education) e.education = "Required"
    if (!regForm.field_of_study) e.field_of_study = "Required"
    return e
  }
  const nextRegStep = () => {
    const errs = validateStep1()
    if (Object.keys(errs).length) { setRegErrors(errs); return }
    setRegErrors({}); setRegStep(2)
  }
  const handleRegister = async (e) => {
    e.preventDefault()
    const errs = validateStep2()
    if (Object.keys(errs).length) { setRegErrors(errs); return }
    try {
      await registerCandidate(regForm)
      setRegDone(true)
    } catch (err) {
      setRegErrors({ submit: err.message })
    }
  }

  const renderEligibility = (job) => {
    const stored = JSON.parse(localStorage.getItem("irs_user") || "{}")
    if (stored.role !== "candidate") {
      return (
        <div className="jd-action">
          <div className="notice-box">Sign in or create an account to apply for this role.</div>
          <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
            <button type="button" className="lp-btn-primary" onClick={() => handleApplyClick(job)}>Sign in to apply</button>
            <button type="button" className="lp-btn-outline-sm" onClick={() => { setJobModal(null); setModal("register") }}>Create account</button>
          </div>
        </div>
      )
    }
    const cSkills = Array.isArray(stored.skills) ? stored.skills : (stored.skills||"").split(",").map(s=>s.trim().toLowerCase())
    const reqSkills = job.required_skills ? job.required_skills.split(",").map(s=>s.trim().toLowerCase()) : []
    const matched = reqSkills.filter(s => cSkills.includes(s))
    const score = reqSkills.length ? Math.round((matched.length/reqSkills.length)*100) : 0
    const eduOk = (EDU_RANK[stored.education]||0) >= (EDU_RANK[job.required_education]||0)
    if (matched.length > 0 && eduOk) {
      return (
        <div className="jd-action">
          <div className="jd-eligible">You meet the requirements ({score}% skill match).</div>
          <button type="button" className="lp-btn-primary" onClick={() => { setJobModal(null); navigate("/candidate/jobs") }}>View matching jobs</button>
        </div>
      )
    }
    const missing = reqSkills.filter(s => !cSkills.includes(s))
    return (
      <div className="jd-action">
        <div className="jd-not-eligible">
          <strong>You do not meet the requirements for this job.</strong>
          <ul>
            {!eduOk && <li>Education required: {EDU_LABEL[job.required_education]} â€” yours: {EDU_LABEL[stored.education]||"Not set"}</li>}
            {missing.length > 0 && <li>Missing skills: {missing.join(", ")}</li>}
          </ul>
        </div>
      </div>
    )
  }

  return (
    <div className="lp-wrapper">
      <nav className="lp-nav">
        <NavBrand onClick={() => navigate('/')} />
        <div className="lp-nav-links">
          <button type="button" className="lp-nav-link" onClick={() => navigate("/about")}>About</button>
          <button type="button" className="lp-btn-text" onClick={openSignIn}>Sign in</button>
          <button type="button" className="lp-btn-primary" onClick={() => setModal("register")}>Create account</button>
        </div>
      </nav>

      <section className="lp-hero-new">
        <div className="lp-hero-new-inner">
          <div className="lp-hero-new-left">
            <h1 className="lp-hero-new-title">
              AI-Powered Recruitment <span className="lp-hero-new-accent">Made Simple</span>
            </h1>
            <p className="lp-hero-new-desc">
              Automatically analyze resumes, identify qualified candidates, and improve hiring efficiency with intelligent screening technology.
            </p>
            <div className="lp-hero-new-btns">
              <button type="button" className="lp-hero-btn-primary" onClick={() => setModal("register")}>
                Get started
              </button>
              <button type="button" className="lp-hero-btn-ghost" onClick={() => document.getElementById("jobs")?.scrollIntoView({ behavior: "smooth" })}>
                Browse jobs
              </button>
            </div>
          </div></div>
      </section>

      <section className="lp-section lp-section--jobs" id="jobs">
        <div className="lp-jobs-header">
          <div>
            {/*<span className="lp-section-kicker">Live openings</span>*/}
            <h2 className="lp-section-title">Open positions</h2>
            {/*
            <p className="lp-section-sub">
              {jobs.length > 0
                ? `${visibleJobs.length} of ${jobs.length} ${jobs.length === 1 ? "role" : "roles"} shown. Search by title, skill, location, or requirement.`
                : "New roles are posted regularly. Check back for updates."}
            </p>
          </div>
          <div className="lp-jobs-stats" aria-label="Open positions summary">
            
            <div className="lp-jobs-stat">
              <strong>{jobs.length}</strong>
              <span>Open roles</span>
            </div>
            <div className="lp-jobs-stat">
              <strong>{locationCount || "Any"}</strong>
              <span>Locations</span>
            </div>
            <div className="lp-jobs-stat">
              <strong>{closingSoon}</strong>
              <span>Closing soon</span>
            </div>
            */}
          </div>
        </div>

        <div className="lp-jobs-toolbar">
          <label className="lp-job-search">
            <IconSearch size={18} />
            <input
              value={jobSearch}
              onChange={e => setJobSearch(e.target.value)}
              placeholder="Search jobs, skills, or locations"
            />
          </label>
          <select value={jobType} onChange={e => setJobType(e.target.value)} aria-label="Filter by job type">
            <option value="all">All job types</option>
            {availableTypes.map(type => (
              <option key={type} value={type}>{JOB_TYPE_LABEL[type] || type.replace("_", " ")}</option>
            ))}
          </select>
          <select value={jobEducation} onChange={e => setJobEducation(e.target.value)} aria-label="Filter by education">
            <option value="all">All education levels</option>
            {availableEducation.map(edu => (
              <option key={edu} value={edu}>{EDU_LABEL[edu] || edu}</option>
            ))}
          </select>
        </div>

        {jobs.length === 0 ? (
          <p className="lp-empty">No open positions at the moment. Check back soon.</p>
        ) : visibleJobs.length === 0 ? (
          <p className="lp-empty">No roles match those filters. Try a broader search.</p>
        ) : (
          <div className="pub-jobs-grid">
            {visibleJobs.map(job => {
              const days = daysLeft(job.deadline)
              const skills = job.required_skills ? job.required_skills.split(",").map(s=>s.trim()) : []
              return (
                <article className="pub-job-card" key={job.id} onClick={() => setJobModal(job)}>
                  <div className="pub-job-top">
                    <div>
                      <h3>{job.title}</h3>
                      <span className="pub-job-type">{JOB_TYPE_LABEL[job.job_type] || job.job_type?.replace("_", " ") || "Role"}</span>
                    </div>
                    <span className={days > 0 ? "badge badge-success" : "badge badge-danger"}>
                      {days > 0 ? `${days}d left` : "Closed"}
                    </span>
                  </div>
                  <div className="pub-job-meta">
                    {job.location && (
                      <span className="pub-job-meta-item">
                        <IconMapPin size={16} />
                        {job.location}
                      </span>
                    )}
                    {/*
                    <span className="pub-job-meta-item">
                      <IconGraduation size={16} />
                      {EDU_LABEL[job.required_education] || job.required_education || "Any education"}
                    </span>
                    <span className="pub-job-meta-item">
                      <IconBriefcase size={16} />
                      {job.required_experience}+ years experience
                    </span>
                  
                  */}
                  </div>
                  <div className="pub-job-skills">
                    {/*}
                    {skills.slice(0, 4).map(s => <span key={s} className="pub-skill-tag">{s}</span>)}
                    */}
                    {skills.length > 4 && <span className="pub-skill-more">+{skills.length - 4} View more</span>}
                  </div>
                  <div className="pub-job-footer">
                    <span className="pub-deadline">
                      <IconCalendar size={14} />
                      {job.deadline ? job.deadline.split("T")[0] : "â€”"}
                    </span>
                    <button
                      type="button"
                      className="pub-apply-btn"
                      onClick={e => { e.stopPropagation(); handleApplyClick(job) }}
                    >
                      Apply
                      <IconChevronRight size={14} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <SiteFooter />

      {(modal || jobModal) && (
        <div className="modal-overlay" onClick={() => { closeModal(); setJobModal(null) }}>
          {modal === "signin" && (
            <div className="lp-modal lp-modal--signin" onClick={e => e.stopPropagation()}>
              <SignInForm
                onClose={closeModal}
                onSuccess={handleSignInSuccess}
                redirectOnSuccess={false}
                onSwitchToRegister={() => { setModal("register"); setRegStep(1) }}
              />
            </div>
          )}
          {modal === "register" && (
            <div className="lp-modal" onClick={e => e.stopPropagation()}>
              <button type="button" className="lp-modal-close" onClick={closeModal} aria-label="Close">
                <IconClose size={18} />
              </button>
              <h3>Create candidate account</h3>
              <p className="lp-modal-sub">Step {regStep} of 2</p>
              {regErrors.submit && <div className="login-error">{regErrors.submit}</div>}
              {regDone ? (
                <div>
                  <div className="alert alert-success">Account created. You can sign in now.</div>
                  <button type="button" className="btn-login" style={{ marginTop: 12 }} onClick={() => { setRegDone(false); setRegStep(1); setModal("signin") }}>Go to sign in</button>
                </div>
              ) : (
                <form onSubmit={regStep===1 ? (e)=>{ e.preventDefault(); nextRegStep() } : handleRegister} className="lp-modal-form">
                  {regStep===1 && (
                    <>
                      <div className="form-row-2">
                        <div className="form-group"><label>Full name</label><input value={regForm.full_name} onChange={e=>setRegForm({...regForm,full_name:e.target.value})} placeholder="Your full name" />{regErrors.full_name && <span className="field-error">{regErrors.full_name}</span>}</div>
                        <div className="form-group"><label>Email</label><input type="email" value={regForm.email} onChange={e=>setRegForm({...regForm,email:e.target.value})} placeholder="you@example.com" />{regErrors.email && <span className="field-error">{regErrors.email}</span>}</div>
                      </div>
                      <div className="form-row-2">
                        <div className="form-group"><label>Phone</label><input value={regForm.phone} onChange={e=>setRegForm({...regForm,phone:e.target.value})} placeholder="+250..." />{regErrors.phone && <span className="field-error">{regErrors.phone}</span>}</div>
                        <div className="form-group"><label>Gender</label><select value={regForm.gender} onChange={e=>setRegForm({...regForm,gender:e.target.value})}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></div>
                      </div>
                      <div className="form-row-2">
                        <div className="form-group"><label>Password</label><input type="password" value={regForm.password} onChange={e=>setRegForm({...regForm,password:e.target.value})} placeholder="Min. 6 characters" />{regErrors.password && <span className="field-error">{regErrors.password}</span>}</div>
                        <div className="form-group"><label>Confirm password</label><input type="password" value={regForm.confirm_password} onChange={e=>setRegForm({...regForm,confirm_password:e.target.value})} placeholder="Repeat password" />{regErrors.confirm_password && <span className="field-error">{regErrors.confirm_password}</span>}</div>
                      </div>
                      <button type="submit" className="btn-login">Continue</button>
                    </>
                  )}
                  {regStep===2 && (
                    <>
                      <div className="form-group">
                        <label>Education level</label>
                        <select value={regForm.education} onChange={e=>setRegForm({...regForm,education:e.target.value})}>
                          <option value="">Select education level</option>
                          {EDU_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                          <option value="a2">A2 (Advanced Secondary)</option>
                        </select>
                        {regErrors.education && <span className="field-error">{regErrors.education}</span>}
                      </div>
                      <div className="form-group">
                        <label>Field of study</label>
                        <select value={regForm.field_of_study||''} onChange={e=>setRegForm({...regForm,field_of_study:e.target.value})}>
                          <option value="">Select field of study</option>
                          <option value="computer_science">Computer Science</option>
                          <option value="information_technology">Information Technology</option>
                          <option value="software_engineering">Software Engineering</option>
                          <option value="data_science">Data Science</option>
                          <option value="electrical_engineering">Electrical Engineering</option>
                          <option value="computer_engineering">Computer Engineering</option>
                          <option value="business_administration">Business Administration</option>
                          <option value="accounting_finance">Accounting & Finance</option>
                          <option value="statistics_mathematics">Statistics & Mathematics</option>
                          <option value="networking_security">Networking & Cybersecurity</option>
                          <option value="other">Other</option>
                        </select>
                        {regErrors.field_of_study && <span className="field-error">{regErrors.field_of_study}</span>}
                      </div>
                      <div style={{ display:"flex", gap:10 }}>
                        <button type="button" className="lp-btn-outline-sm" style={{ flex:1 }} onClick={() => setRegStep(1)}>Back</button>
                        <button type="submit" className="btn-login" style={{ flex:2 }}>Create account</button>
                      </div>
                    </>
                  )}
                </form>
              )}
              <p className="lp-modal-footer">Already have an account? <span onClick={() => { setModal("signin"); setRegStep(1) }}>Sign in</span></p>
            </div>
          )}
          {jobModal && !modal && (
            <div className="lp-modal" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
              <button type="button" className="lp-modal-close" onClick={() => setJobModal(null)} aria-label="Close">
                <IconClose size={18} />
              </button>
              <h3>{jobModal.title}</h3>
              <div className="pub-job-meta" style={{ marginBottom: 16 }}>
                {jobModal.location && (
                  <span className="pub-job-meta-item"><IconMapPin size={16} />{jobModal.location}</span>
                )}
                <span className="pub-job-meta-item">
                  <IconCalendar size={16} />
                  Deadline: {jobModal.deadline ? jobModal.deadline.split("T")[0] : "â€”"}
                </span>
                <span className="pub-job-meta-item">
                  <IconClock size={16} />
                  {jobModal.required_experience}+ years experience
                </span>
              </div>
              <div className="jd-section">
                <span className="jd-label">Required education</span>
                <span>{EDU_LABEL[jobModal.required_education] || jobModal.required_education}</span>
              </div>
              <div className="jd-section">
                <span className="jd-label">Required skills</span>
                <div className="pub-job-skills">
                  {(jobModal.required_skills||"").split(",").map(s => <span key={s} className="pub-skill-tag">{s.trim()}</span>)}
                </div>
              </div>
              {jobModal.description && (
                <div className="jd-section">
                  <span className="jd-label">Description</span>
                  <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--lever-text-muted)" }}>{jobModal.description}</p>
                </div>
              )}
              {renderEligibility(jobModal)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}







