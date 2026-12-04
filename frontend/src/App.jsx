import { useEffect, useState } from 'react'
import { getCurrentUser, signIn, signOut, requestPasswordReset, submitTwoFactorCode, submitTwoFactorRecoveryCode, createTicket } from './authApi'
import './App.css'
import SetPasswordPage from './pages/SetPasswordPage'
import LoginPage from './pages/LoginPage'
import TwoFactorChallengePage from './pages/TwoFactorChallengePage'
import MfaSetupPage from './pages/MfaSetupPage'
import AccountPage from './pages/AccountPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import AssetsPage from './pages/AssetsPage'
import EmployeesPage from './pages/EmployeesPage'
import TicketsPage from './pages/TicketsPage'
import AssetDetailPage from './pages/AssetDetailPage'
import AuditLogsPage from './pages/AuditLogsPage'
import RolesPage from './pages/RolesPage'

function App() {
  const isSetPasswordPage = window.location.pathname === '/set-password'
  const isForgotPasswordPage = window.location.pathname === '/request-password-reset'
  const isEmployeesPage = window.location.pathname === '/employees'
  const isTicketsPage = window.location.pathname === '/tickets'
  const assetDetailMatch = window.location.pathname.match(/^\/assets\/(\d+)$/)
  const isAuditLogsPage = window.location.pathname === '/audit-logs'
  const isRolesPage = window.location.pathname === '/roles'
  const assetDetailId = assetDetailMatch?.[1]


  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] = useState(!isSetPasswordPage && !isForgotPasswordPage)
  const [challengeRequired, setChallengeRequired] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [mfaSetupRequired, setMfaSetupRequired] = useState(false)

  useEffect(() => {
    if (isSetPasswordPage || isForgotPasswordPage) return

    let active = true

    getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser)
      })
      .catch(() => {
        if (active) setError('Could not check your sign-in session. Please try again.')
      })
      .finally(() => {
        if (active) setCheckingSession(false)
      })

    return () => {
      active = false
    }
  }, [isSetPasswordPage, isForgotPasswordPage])

  useEffect(() => {
    let active = true

    async function handleMfaSetupRequired() {
      setMfaSetupRequired(true)

      try {
        const currentUser = await getCurrentUser()
        if (active && currentUser) setUser(currentUser)
      } catch {
        // Keep the MFA setup screen visible; the setup page can show its own load error.
      }
    }

    window.addEventListener('appsuite:mfa-setup-required', handleMfaSetupRequired)

    return () => {
      active = false
      window.removeEventListener('appsuite:mfa-setup-required', handleMfaSetupRequired)
    }
  }, [])

  async function handleSignIn(email, password) {
    setError('')
    setSubmitting(true)

    try {
      const result = await signIn(email, password)
      setChallengeRequired(result.challengeRequired)
      setUser(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }



  async function handlePasswordResetRequest(email) {
    setError('')
    setSubmitting(true)

    try {
      await requestPasswordReset(email)
      return true
    } catch (requestError) {
      setError(requestError.message)
      return false
    } finally {
      setSubmitting(false)
    }
  }

  async function handleTwoFactor(credential, method) {
    setError('')
    setSubmitting(true)

    try {
      const currentUser = method === 'recovery'
        ? await submitTwoFactorRecoveryCode(credential)
        : await submitTwoFactorCode(credential)

      setUser(currentUser)
      setChallengeRequired(false)
      return true
    } catch (requestError) {
      setError(requestError.message)
      return false
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSignOut() {
    setError('')
    setSubmitting(true)

    try {
      await signOut()
      setUser(null)
      setChallengeRequired(false)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  let page

  if (isSetPasswordPage) {
    page = <SetPasswordPage />
  } else if (isForgotPasswordPage) {
    page = (
      <ForgotPasswordPage
        onSubmit={handlePasswordResetRequest}
        onBack={() => {
          window.location.href = '/'
        }}
        submitting={submitting}
        error={error}
      />
    )
  } else if (checkingSession) {
    page = <section className="form-card"><p>Checking your session…</p></section>
  } else if (challengeRequired) {
    page = (
      <TwoFactorChallengePage
        onSubmit={handleTwoFactor}
        onMethodChange={() => setError('')}
        onBack={() => {
          setChallengeRequired(false)
          setError('')
        }}
        submitting={submitting}
        error={error}
      />
    )
  } else if (
    mfaSetupRequired ||
    (user?.requires_mfa && !user?.mfa_confirmed)
  ) {
    page = (
      <MfaSetupPage
        onComplete={(currentUser) => {
          setUser(currentUser)
          setMfaSetupRequired(false)
        }}
      />
    )
  } else if (isRolesPage) {
    page = <RolesPage />
  } else if (!user) {
    page = (
      <LoginPage
        onSubmit={handleSignIn}
        submitting={submitting}
        error={error}
      />
    )
  } else if (user.requires_mfa && !user.mfa_confirmed) {
    page = <MfaSetupPage onComplete={setUser} />

  } else if (assetDetailId) {
    page = <AssetDetailPage assetId={assetDetailId} user={user} />
  } else if (isEmployeesPage) {
    page = <EmployeesPage user={user} />
  } else if (isAuditLogsPage) {
    page = <AuditLogsPage />
  } else if (isTicketsPage) {
    page = <TicketsPage user={user} />
  } else {
    page = (
      <AssetsPage
        user={user}
        onSignOut={handleSignOut}
        signingOut={submitting}
        error={error}
      />
    )
  }

  return (
    <main className="app-shell">
      <header className="site-header">Company Asset Register</header>
      <div className="page-content">{page}</div>
      <footer className="site-footer">IT asset management</footer>
    </main>
  )
}

export default App