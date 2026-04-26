import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import "./Welcome.css"
import { loginUser, loginCandidate, registerCandidate, getJobs } from "../api"

const EDU_OPTIONS = [
  { value: "high_school", label: "High School" },
  { value: "diploma",     label: "Diploma / Associate" },
  { value: "bachelor",    label: "Bachelor Degree" },
  { value: "master",      label: "Master Degree" },
  { value: "phd",         label: "PhD" },
]
const EDU_LABEL = { high_school:"High School", diploma:"Diploma", bachelor:"Bachelor Degree", master:"Master Degree", phd:"PhD" }
const EDU_RANK  = { high_school:1, diploma:2, bachelor:3, master:4, phd:5 }
const daysLeft  = (d) => Math.ceil((new Date(d) - new Date()) / 86400000)

export default function Welcome() {
  const navigate = useNavigate()
  const [jobs,     setJobs]     = useState([])
  const [modal,    setModal]    = useState(null)
  const [jobModal, setJobModal] = useState(null)
  const [regStep,  setRegStep]  = useState(1)
  const [pendingJob, setPendingJob] = useState(null)
  const [staffForm,      setStaffForm]      = useState({ email:"", password:"", role:"" })
  const [candidateForm,  setCandidateForm]  = useState({ email:"", password:"" })
  const [staffError,     setStaffError]     = useState("")
  const [candidateError, setCandidateError] = useState("")
  const [showStaffPw,    setShowStaffPw]    = useState(false)
  const [showCandPw,     setShowCandPw]     = useState(false)
  const emptyReg = { full_name:"", email:"", phone:"", password:"", confirm_password:"", gender:"", education:"", skills:"", experience:"" }
  const [regForm,   setRegForm]   = useState(emptyReg)
  const [regErrors, setRegErrors] = useState({})
  const [regDone,   setRegDone]   = useState(false)

  useEffect(() => {
    getJobs().then(data => setJobs(data.filter(j => j.status === "open"))).catch(console.error)
  }, [])

  const closeModal = () => { setModal(null); setRegStep(1); setRegDone(false); setStaffError(""); setCandidateError("") }

  const handleStaffLogin = async (e) => {
    e.preventDefault()
    if (!staffForm.role) { setStaffError("Please select your role."); return }
    try {
      const { token, user } = await loginUser(staffForm.email, staffForm.password, staffForm.role)
      localStorage.setItem("irs_token", token)
      localStorage.setItem("irs_user", JSON.stringify(user))
      navigate(user.role === "admin" ? "/admin/dashboard" : "/recruiter/dashboard")
    } catch (err) {
      setStaffError(err.message)
    }
  }

  const handleCandidateLogin = async (e) => {
    e.preventDefault()
    if (!candidateForm.email || !candidateForm.password) { setCandidateError("Enter email and password."); return }
    try {
      const { token, user } = await loginCandidate(candidateForm.email, candidateForm.password)
      localStorage.setItem("irs_token", token)
      localStorage.setItem("irs_user", JSON.stringify(user))
      navigate(pendingJob ? "/candidate/jobs" : "/candidate/dashboard")
      setPendingJob(null)
    } catch (err) {
      setCandidateError(err.message)
    }
  }

  const handleApplyClick = (job) => { setPendingJob(job); setJobModal(null); navigate("/login?role=candidate") }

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
    if (!regForm.skills.trim()) e.skills = "Enter at least one skill"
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
          <div className="ai-notice" style={{ marginBottom:14 }}>Login or create an account to apply.</div>
          <div style={{ display:"flex", gap:10 }}>
            <button className="btn-login" style={{ background:"#34a853" }} onClick={() => handleApplyClick(job)}>Login to Apply</button>
            <button className="btn-login" style={{ background:"#5f6368" }} onClick={() => { setJobModal(null); setModal("register") }}>Create Account</button>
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
          <button className="btn-login" style={{ background:"#34a853" }} onClick={() => { setJobModal(null); navigate("/candidate/jobs") }}>Go to My Matching Jobs</button>
        </div>
      )
    }
    const missing = reqSkills.filter(s => !cSkills.includes(s))
    return (
      <div className="jd-action">
        <div className="jd-not-eligible">
          <strong>You do not meet the requirements for this job.</strong>
          <ul>
            {!eduOk && <li>Education required: {EDU_LABEL[job.required_education]} - yours: {EDU_LABEL[stored.education]||"Not set"}</li>}
            {missing.length > 0 && <li>Missing skills: {missing.join(", ")}</li>}
          </ul>
        </div>
      </div>
    )
  }

  return (
    <div className="lp-wrapper">
      <nav className="lp-nav">
        <div className="lp-nav-brand">IRS</div>
        <div className="lp-nav-actions">
          <button className="lp-btn-ghost" onClick={() => navigate("/login?role=admin")}>Staff Login</button>
          <button className="lp-btn-green" onClick={() => navigate("/login?role=candidate")}>Login</button>
          <button className="lp-btn-outline-green" onClick={() => setModal("register")}>Create Account</button>
        </div>
      </nav>
      <section className="lp-hero">
        <div className="lp-hero-content">
          <h1>Smarter Hiring Starts Here</h1>
          <p>The Intelligent Recruitment System uses Machine Learning and NLP to automatically screen resumes and shortlist the best candidates.</p>
          <div className="lp-hero-btns">
            <button className="lp-btn-primary" onClick={() => navigate("/register")}>Get Started as Candidate</button>
            <button className="lp-btn-ghost-dark" onClick={() => navigate("/login")}>Sign In</button>
          </div>
        </div>
      </section>
      <section className="lp-section">
        <h2 className="lp-section-title">Open Job Positions</h2>
        <p className="lp-section-sub">Click any job to view details. Login or create an account to apply.</p>
        {jobs.length === 0 ? (
          <p style={{ textAlign:"center", color:"#9aa0a6", padding:"40px 0" }}>No open positions at the moment.</p>
        ) : (
          <div className="pub-jobs-grid">
            {jobs.map(job => {
              const days = daysLeft(job.deadline)
              const skills = job.required_skills ? job.required_skills.split(",").map(s=>s.trim()) : []
              return (
                <div className="pub-job-card" key={job.id} onClick={() => setJobModal(job)}>
                  <div className="pub-job-top">
                    <div><h3>{job.title}</h3><span className="pub-job-type">{job.job_type ? job.job_type.replace("_"," ") : ""}</span></div>
                    <span className={days > 0 ? "badge badge-success" : "badge badge-danger"}>{days > 0 ? days+"d left" : "Closed"}</span>
                  </div>
                  <div className="pub-job-meta">
                    <span>{job.location}</span>
                    <span>{EDU_LABEL[job.required_education]||job.required_education}</span>
                    <span>{job.required_experience}+ yrs exp</span>
                  </div>
                  <div className="pub-job-skills">
                    {skills.slice(0,4).map(s => <span key={s} className="pub-skill-tag">{s}</span>)}
                    {skills.length > 4 && <span className="pub-skill-more">+{skills.length-4}</span>}
                  </div>
                  <div className="pub-job-footer">
                    <span className="pub-deadline">Deadline: {job.deadline ? job.deadline.split("T")[0] : ""}</span>
                    <button className="pub-apply-btn" onClick={e => { e.stopPropagation(); handleApplyClick(job) }}>Apply Now</button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
      <footer className="lp-footer">
        <div className="lp-footer-links">
          <span onClick={() => navigate("/about")} className="lp-footer-link">About Us</span>
          <span className="lp-footer-sep">.</span>
          <span onClick={() => navigate("/login?role=admin")} className="lp-footer-link">Staff Login</span>
          <span className="lp-footer-sep">.</span>
          <span onClick={() => navigate("/login?role=candidate")} className="lp-footer-link">Candidate Login</span>
        </div>
        <p>IRS - Intelligent Recruitment System - INES Ruhengeri 2026</p>
      </footer>
      {(modal || jobModal) && (
        <div className="modal-overlay" onClick={() => { closeModal(); setJobModal(null) }}>
          {modal === "staff-login" && (
            <div className="lp-modal" onClick={e => e.stopPropagation()}>
              <button className="lp-modal-close" onClick={closeModal}>X</button>
              <h3>Staff Login</h3>
              <p className="lp-modal-sub">Admin and Recruiter access</p>
              {staffError && <div className="login-error">{staffError}</div>}
              <form onSubmit={handleStaffLogin} className="lp-modal-form">
                <div className="form-group">
                  <label>I am a</label>
                  <div className="role-selector">
                    <button type="button" className={staffForm.role==="admin" ? "role-btn role-btn-active" : "role-btn"} onClick={() => { setStaffForm({...staffForm,role:"admin"}); setStaffError("") }}>Admin</button>
                    <button type="button" className={staffForm.role==="recruiter" ? "role-btn role-btn-active" : "role-btn"} onClick={() => { setStaffForm({...staffForm,role:"recruiter"}); setStaffError("") }}>Recruiter</button>
                  </div>
                </div>
                <div className="form-group"><label>Email</label><input type="email" value={staffForm.email} onChange={e => { setStaffForm({...staffForm,email:e.target.value}); setStaffError("") }} placeholder="you@example.com" /></div>
                <div className="form-group">
                  <label>Password</label>
                  <div className="password-field">
                    <input type={showStaffPw ? "text" : "password"} value={staffForm.password} onChange={e => { setStaffForm({...staffForm,password:e.target.value}); setStaffError("") }} placeholder="Password" />
                    <button type="button" className="toggle-pw" onClick={() => setShowStaffPw(!showStaffPw)}>{showStaffPw ? "Hide" : "Show"}</button>
                  </div>
                </div>
                <button type="submit" className="btn-login">Sign In</button>
              </form>
            </div>
          )}
          {modal === "candidate-login" && (
            <div className="lp-modal" onClick={e => e.stopPropagation()}>
              <button className="lp-modal-close" onClick={closeModal}>X</button>
              <h3>Candidate Login</h3>
              <p className="lp-modal-sub">Sign in to view matching jobs and apply</p>
              {candidateError && <div className="login-error">{candidateError}</div>}
              <form onSubmit={handleCandidateLogin} className="lp-modal-form">
                <div className="form-group"><label>Email</label><input type="email" value={candidateForm.email} onChange={e => { setCandidateForm({...candidateForm,email:e.target.value}); setCandidateError("") }} placeholder="you@gmail.com" /></div>
                <div className="form-group">
                  <label>Password</label>
                  <div className="password-field">
                    <input type={showCandPw ? "text" : "password"} value={candidateForm.password} onChange={e => { setCandidateForm({...candidateForm,password:e.target.value}); setCandidateError("") }} placeholder="Password" />
                    <button type="button" className="toggle-pw" onClick={() => setShowCandPw(!showCandPw)}>{showCandPw ? "Hide" : "Show"}</button>
                  </div>
                </div>
                <button type="submit" className="btn-login" style={{ background:"#34a853" }}>Sign In</button>
              </form>
              <p className="lp-modal-footer">No account? <span onClick={() => { setModal("register"); setRegStep(1) }}>Create one</span></p>
            </div>
          )}
          {modal === "register" && (
            <div className="lp-modal" onClick={e => e.stopPropagation()}>
              <button className="lp-modal-close" onClick={closeModal}>X</button>
              <h3>Create Candidate Account</h3>
              <p className="lp-modal-sub">Step {regStep} of 2</p>
              {regErrors.submit && <div className="login-error">{regErrors.submit}</div>}
              {regDone ? (
                <div>
                  <div className="alert alert-success">Account created! You can now sign in.</div>
                  <button className="btn-login" style={{ background:"#34a853", width:"100%", marginTop:12 }} onClick={() => { navigate("/login?role=candidate"); setRegDone(false); setRegStep(1) }}>Go to Login</button>
                </div>
              ) : (
                <form onSubmit={regStep===1 ? (e)=>{ e.preventDefault(); nextRegStep() } : handleRegister} className="lp-modal-form">
                  {regStep===1 && (
                    <>
                      <div className="form-row-2">
                        <div className="form-group"><label>Full Name</label><input value={regForm.full_name} onChange={e=>setRegForm({...regForm,full_name:e.target.value})} placeholder="Alice Mukamana" />{regErrors.full_name && <span className="field-error">{regErrors.full_name}</span>}</div>
                        <div className="form-group"><label>Email</label><input type="email" value={regForm.email} onChange={e=>setRegForm({...regForm,email:e.target.value})} placeholder="you@gmail.com" />{regErrors.email && <span className="field-error">{regErrors.email}</span>}</div>
                      </div>
                      <div className="form-row-2">
                        <div className="form-group"><label>Phone</label><input value={regForm.phone} onChange={e=>setRegForm({...regForm,phone:e.target.value})} placeholder="+250788000000" />{regErrors.phone && <span className="field-error">{regErrors.phone}</span>}</div>
                        <div className="form-group"><label>Gender</label><select value={regForm.gender} onChange={e=>setRegForm({...regForm,gender:e.target.value})}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></div>
                      </div>
                      <div className="form-row-2">
                        <div className="form-group"><label>Password</label><input type="password" value={regForm.password} onChange={e=>setRegForm({...regForm,password:e.target.value})} placeholder="Min. 6 chars" />{regErrors.password && <span className="field-error">{regErrors.password}</span>}</div>
                        <div className="form-group"><label>Confirm Password</label><input type="password" value={regForm.confirm_password} onChange={e=>setRegForm({...regForm,confirm_password:e.target.value})} placeholder="Repeat" />{regErrors.confirm_password && <span className="field-error">{regErrors.confirm_password}</span>}</div>
                      </div>
                      <button type="submit" className="btn-login" style={{ background:"#34a853" }}>Next</button>
                    </>
                  )}
                  {regStep===2 && (
                    <>
                      <div className="form-group"><label>Education Level</label><select value={regForm.education} onChange={e=>setRegForm({...regForm,education:e.target.value})}><option value="">Select</option>{EDU_OPTIONS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>{regErrors.education && <span className="field-error">{regErrors.education}</span>}</div>
                      <div className="form-group"><label>Skills (comma-separated)</label><input value={regForm.skills} onChange={e=>setRegForm({...regForm,skills:e.target.value})} placeholder="e.g. JavaScript, React, Python" />{regErrors.skills && <span className="field-error">{regErrors.skills}</span>}</div>
                      <div className="form-group"><label>Years of Experience</label><input type="number" min="0" value={regForm.experience} onChange={e=>setRegForm({...regForm,experience:e.target.value})} placeholder="e.g. 2" /></div>
                      <div style={{ display:"flex", gap:10 }}>
                        <button type="button" className="btn-login" style={{ background:"#5f6368", flex:1 }} onClick={() => setRegStep(1)}>Back</button>
                        <button type="submit" className="btn-login" style={{ background:"#34a853", flex:2 }}>Create Account</button>
                      </div>
                    </>
                  )}
                </form>
              )}
              <p className="lp-modal-footer">Already have an account? <span onClick={() => { navigate("/login?role=candidate"); setRegStep(1) }}>Sign in</span></p>
            </div>
          )}
          {jobModal && !modal && (
            <div className="lp-modal" style={{ maxWidth:560 }} onClick={e => e.stopPropagation()}>
              <button className="lp-modal-close" onClick={() => setJobModal(null)}>X</button>
              <h3>{jobModal.title}</h3>
              <div className="pub-job-meta" style={{ marginBottom:16 }}>
                <span>{jobModal.location}</span>
                <span>Deadline: {jobModal.deadline ? jobModal.deadline.split("T")[0] : ""}</span>
                <span>{jobModal.required_experience}+ yrs experience</span>
              </div>
              <div className="jd-section"><span className="jd-label">Required Education</span><span>{EDU_LABEL[jobModal.required_education]||jobModal.required_education}</span></div>
              <div className="jd-section"><span className="jd-label">Required Skills</span><div className="pub-job-skills">{(jobModal.required_skills||"").split(",").map(s=><span key={s} className="pub-skill-tag">{s.trim()}</span>)}</div></div>
              {renderEligibility(jobModal)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}


