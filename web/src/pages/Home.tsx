
import { useEffect, useState } from 'react'

function Home() {
  const [message, setMessage] = useState('Checking your session...')

  useEffect(() => {
    async function checkSession() {
      const token = localStorage.getItem('sessionToken')

      if (!token) {
        setMessage('Please sign in first.')
        return
      }

      try {
        const response = await fetch('http://localhost:3000/api/auth/me', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        const data = await response.json()

        if (!response.ok) {
          localStorage.removeItem('sessionToken')
          setMessage('Session expired. Please sign in again.')
          return
        }

        setMessage(`Welcome, ${data.user.name}!`)
      } catch {
        setMessage('Unable to verify your session.')
      }
    }

    checkSession()
  }, [])

  async function handleLogout() {
    const token = localStorage.getItem('sessionToken')

    try {
      const response = await fetch('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Logout failed')
      }

      localStorage.removeItem('sessionToken')
      setMessage('You have successfully logged out.')
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Logout failed'
      )
    }
  }

  return (
    <div>
      <h1>Home</h1>
      <p>{message}</p>
      <button onClick={handleLogout}>Sign Out</button>
    </div>
  )
}

export default Home
