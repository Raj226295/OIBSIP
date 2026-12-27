import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound, LoaderCircle, LockKeyhole, Mail, Phone, UserRound } from 'lucide-react'
import { apiRequest } from '../lib/api.js'
import './CustomerAuthPages.css'

const emailFromUrl = () => new URLSearchParams(window.location.search).get('email') || ''
const tokenFromUrl = () => new URLSearchParams(window.location.search).get('token') || ''
const validPassword = (password) => /^\d{8}$/.test(password)

function Field({ icon: Icon, label, type = 'text', value, onChange, autoComplete, required = true, trailing, inputMode, maxLength }) {
  return <label className="customer-auth-field"><Icon size={19} aria-hidden="true"/><span><small>{label}</small><input type={type} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} required={required} inputMode={inputMode} maxLength={maxLength}/></span>{trailing}</label>
}

export default function CustomerAuthPages({ mode, onModeChange, onLogin, onBackToDashboard }) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState(emailFromUrl)
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [terms, setTerms] = useState(false)
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [developmentLink, setDevelopmentLink] = useState('')
  const [verified, setVerified] = useState(false)
  const token = tokenFromUrl()

  useEffect(() => {
    if (mode !== 'verify' || !token) return undefined
    let active = true
    setBusy(true)
    apiRequest('/auth/customer/verify-email', { method: 'POST', body: JSON.stringify({ token }) })
      .then((result) => { if (active) { setVerified(true); setSuccess(result.message); if (result.token && result.user) onLogin({ role: 'customer', ...result }, remember) } })
      .catch((reason) => { if (active) setError(reason.message) })
      .finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [mode, token, onLogin, remember])

  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    setError(''); setSuccess(''); setDevelopmentLink('')
    if ((mode === 'signup' || mode === 'reset') && password !== confirmPassword) { setError('Passwords do not match.'); return }
    if ((mode === 'signup' || mode === 'reset') && !validPassword(password)) { setError('Use exactly 8 digits for your password.'); return }
    if (mode === 'signup' && !terms) { setError('Please accept the Terms and Privacy Policy to create an account.'); return }
    setBusy(true)
    try {
      if (mode === 'login') {
        const result = await apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email: email.trim(), password }) })
        onLogin(result, remember)
        return
      }
      if (mode === 'signup') {
        const result = await apiRequest('/auth/customer/register', { method: 'POST', body: JSON.stringify({ fullName: fullName.trim(), email: email.trim(), phone: phone.trim(), password }) })
        onLogin({ role: 'customer', ...result }, remember)
        return
      }
      if (mode === 'forgot') {
        const result = await apiRequest('/auth/customer/forgot-password', { method: 'POST', body: JSON.stringify({ email: email.trim() }) })
        setSuccess(result.message)
        setDevelopmentLink(result.developmentLink || '')
        return
      }
      if (mode === 'reset') {
        const result = await apiRequest('/auth/customer/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) })
        setSuccess(result.message)
        setPassword(''); setConfirmPassword('')
        return
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.') }
    finally { setBusy(false) }
  }

  const resend = async () => {
    setBusy(true); setError(''); setSuccess(''); setDevelopmentLink('')
    try { const result = await apiRequest('/auth/customer/resend-verification', { method: 'POST', body: JSON.stringify({ email: email.trim() }) }); setSuccess(result.message); setDevelopmentLink(result.developmentLink || '') }
    catch (reason) { setError(reason.message) }
    finally { setBusy(false) }
  }

  const heading = mode === 'signup' ? 'Create Account' : mode === 'forgot' ? 'Forgot Password?' : mode === 'reset' ? 'Reset Password' : mode === 'verify' ? 'Verify Email' : 'Login'
  const passwordField = (isConfirm = false) => <Field icon={LockKeyhole} label={isConfirm ? 'Confirm Password' : 'Password'} type={(isConfirm ? showConfirm : showPassword) ? 'text' : 'password'} value={isConfirm ? confirmPassword : password} onChange={(value) => (isConfirm ? setConfirmPassword : setPassword)(mode === 'login' ? value : value.replace(/\D/g, '').slice(0, 8))} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} inputMode={mode === 'login' ? undefined : 'numeric'} maxLength={mode === 'login' ? undefined : 8} trailing={<button className="customer-auth-visibility" type="button" onClick={() => isConfirm ? setShowConfirm((show) => !show) : setShowPassword((show) => !show)} aria-label={(isConfirm ? showConfirm : showPassword) ? 'Hide password' : 'Show password'}>{(isConfirm ? showConfirm : showPassword) ? <EyeOff size={18}/> : <Eye size={18}/>}</button>}/> 

  return <main className={`customer-auth-page customer-auth-${mode}-page`}>
    <section className="customer-auth-form-panel"><div className="customer-auth-card">
      <div className="customer-auth-card-brand"><span><img src="/admin-logo.png" alt=""/></span><strong>Tasty <i>Bites Pizza</i></strong></div>
      {mode === 'login' && <button className="customer-auth-back" type="button" onClick={onBackToDashboard}><ArrowLeft size={16}/>Back to User Dashboard</button>}
      <header className="customer-auth-heading"><span className="customer-auth-heading-icon">{mode === 'verify' ? <Mail size={22}/> : mode === 'forgot' || mode === 'reset' ? <KeyRound size={22}/> : mode === 'signup' ? <UserRound size={22}/> : <LockKeyhole size={22}/>}</span><div><h1>{heading}</h1></div></header>

      {mode === 'verify' ? <div className="customer-auth-verify-content"><span className={`customer-auth-verify-mark ${verified ? 'success' : error ? 'failed' : ''}`}>{busy ? <LoaderCircle className="customer-auth-spinner" size={28}/> : verified ? <Check size={30}/> : <Mail size={27}/>}</span><p>{busy ? 'Checking your secure verification link…' : success || error || `We sent a verification link to ${email || 'your email address'}. Open it to verify your account.`}</p>{developmentLink && <a className="customer-auth-dev-link" href={developmentLink}>Open local verification link</a>}{!verified && <><Field icon={Mail} label="Email Address" type="email" value={email} onChange={setEmail} autoComplete="email"/><button className="customer-auth-secondary-button" type="button" onClick={resend} disabled={busy}>{busy ? 'Sending…' : 'Resend Verification Email'}</button></>}{verified && <button className="customer-auth-primary-button" onClick={() => onModeChange('login')}><span>Back to Login</span><ArrowRight size={18}/></button>}</div> : <form className="customer-auth-form" onSubmit={submit}>
        {mode === 'signup' && <Field icon={UserRound} label="Full Name" value={fullName} onChange={setFullName} autoComplete="name"/>}
        {(mode === 'login' || mode === 'signup' || mode === 'forgot') && <Field icon={Mail} label="Email Address" type="email" value={email} onChange={setEmail} autoComplete="email"/>}
        {mode === 'signup' && <Field icon={Phone} label="Phone Number" type="tel" value={phone} onChange={setPhone} autoComplete="tel"/>}
        {(mode === 'login' || mode === 'signup' || mode === 'reset') && passwordField()}
        {(mode === 'signup' || mode === 'reset') && <>
          <p className="customer-auth-password-hint">Password must be exactly 8 digits.</p>
          {passwordField(true)}
        </>}
        {mode === 'login' && <div className="customer-auth-options"><label><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)}/> Remember me</label><button type="button" onClick={() => onModeChange('forgot')}>Forgot Password?</button></div>}
        {mode === 'signup' && <label className="customer-auth-terms"><input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)}/><span>I agree to the <a href="#terms" onClick={(event) => event.preventDefault()}>Terms</a> and <a href="#privacy" onClick={(event) => event.preventDefault()}>Privacy Policy</a>.</span></label>}
        {error && <p className="customer-auth-feedback error" role="alert">{error}</p>}{success && <p className="customer-auth-feedback success" role="status">{success}</p>}{developmentLink && <a className="customer-auth-dev-link" href={developmentLink}>{mode === 'reset' ? 'Open local password reset link' : 'Open local verification link'}</a>}
        <button className="customer-auth-primary-button" type="submit" disabled={busy}>{busy ? <><LoaderCircle className="customer-auth-spinner" size={18}/><span>Please wait…</span></> : <><span>{mode === 'signup' ? 'Create Account' : mode === 'forgot' ? 'Send Reset Link' : mode === 'reset' ? 'Save New Password' : 'Login'}</span><ArrowRight size={19}/></>}</button>
      </form>}
      {mode === 'login' && <p className="customer-auth-switch">New to Tasty Bites? <button onClick={() => onModeChange('signup')}>Create an Account</button></p>}
      {mode === 'signup' && <p className="customer-auth-switch">Already have an account? <button onClick={() => onModeChange('login')}>Login Here</button></p>}
      {(mode === 'forgot' || mode === 'reset' || mode === 'verify') && !verified && <p className="customer-auth-switch">Remember your password? <button onClick={() => onModeChange('login')}>Back to Login</button></p>}
    </div></section>
  </main>
}
