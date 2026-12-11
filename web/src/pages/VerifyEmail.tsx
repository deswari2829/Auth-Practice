
import { useState } from 'react'

function VerifyEmail({
  email,
  onVerificationSuccess,
}: {
  email: string
  onVerificationSuccess: () => void
}) {
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('Verifying...')

    try {
      const response = await fetch(
        'http://localhost:3000/api/auth/verify-email',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, code }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Verification failed')
      }

      setMessage(data.message || 'Email verified successfully!')
      onVerificationSuccess()
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong'
      )
    }
  }

  return (
    <div className="auth-card">
      <h1>Verify Your Email</h1>

      <p className="form-subtitle">
        Enter the 6-digit verification code sent to:
      </p>

      <p>{email}</p>

      <form onSubmit={handleSubmit}>
        <div>
          <label>Verification Code</label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            pattern="[0-9]{6}"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Enter your 6-digit code"
            required
          />
        </div>

        <button type="submit">Verify Email</button>
      </form>

      {message && <p className="form-message">{message}</p>}
    </div>
  )
}

export default VerifyEmail
