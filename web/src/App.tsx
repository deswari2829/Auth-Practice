
import { useState } from 'react'
import ResetPassword from './pages/ResetPassword'
import ForgotPassword from './pages/ForgotPassword'
import SignUp from './pages/SignUp'
import VerifyEmail from './pages/VerifyEmail'
import SignIn from './pages/SignIn'
import Home from './pages/Home'
import './App.css'

function App() {
  const [currentPage, setCurrentPage] = useState('signup')
  const [registeredEmail, setRegisteredEmail] = useState('')

  function handleSignupSuccess(email: string) {
    setRegisteredEmail(email)
    setCurrentPage('verify')
  }

  return (
    <div className="app-container">
      {currentPage === 'signup' && (
        <SignUp onSignupSuccess={handleSignupSuccess} />
      )}

      {currentPage === 'verify' && (
        <VerifyEmail
          email={registeredEmail}
          onVerificationSuccess={() => setCurrentPage('signin')}
        />
      )}

      {currentPage === 'signin' && (
        <SignIn onForgotPassword={() => setCurrentPage('forgot')} />
      )}

      {currentPage === 'home' && <Home />}
      {currentPage === 'forgot' && <ForgotPassword />}
      {currentPage === 'reset' && <ResetPassword />}

      <nav className="bottom-nav">
        <button
          className={currentPage === 'signup' ? 'active' : ''}
          onClick={() => setCurrentPage('signup')}
        >
          Sign Up
        </button>

        <button
          className={currentPage === 'signin' || currentPage === 'forgot' ? 'active' : ''}
          onClick={() => setCurrentPage('signin')}
        >
          Sign In
        </button>

        <button
          className={currentPage === 'home' ? 'active' : ''}
          onClick={() => setCurrentPage('home')}
        >
          Home
        </button>

        <button
          className={currentPage === 'reset' ? 'active' : ''}
          onClick={() => setCurrentPage('reset')}
        >
          Reset Password
        </button>
      </nav>
    </div>
  )
}

export default App
