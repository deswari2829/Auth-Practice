
import { useState } from 'react'

function ResetPassword() {
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [message, setMessage] = useState('')

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('Resetting password...')

    try {
      const response = await fetch(
        'http://localhost:3000/api/auth/reset-password',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ resetToken, newPassword }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Password reset failed')
      }

      setMessage(data.message || 'Password reset successful!')
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Something went wrong'
      )
    }
  }

  return (
    <div>
      <h1>Reset Password</h1>

      <form onSubmit={handleSubmit}>
        <div>
          <label>Reset Token</label>
          <input
            type="text"
            value={resetToken}
            onChange={(event) => setResetToken(event.target.value)}
            placeholder="Enter your reset token"
            required
          />
        </div>

        <div>
          <label>New Password</label>
          <input
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="Enter your new password"
            required
          />
        </div>

        <button type="submit">Reset Password</button>
      </form>

      <p>{message}</p>
    </div>
  )
}

export default ResetPassword
