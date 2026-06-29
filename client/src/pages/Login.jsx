import { LoginShell } from '../components/LoginShell'
import { SignInForm } from '../components/SignInForm'
import './Login.css'

export default function Login() {
  return (
    <LoginShell>
      <div className="login-card">
        <SignInForm showClose={false} />
      </div>
    </LoginShell>
  )
}
