'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

export default function Home() {
  const [agents, setAgents] = useState([])
  const [loading, setLoading] = useState(true)
  const [scopes, setScopes] = useState([])
  const [scopesLoading, setScopesLoading] = useState(false)
  const [selectedScope, setSelectedScope] = useState('')
  const [memoryResetting, setMemoryResetting] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)

  useEffect(() => {
    // Check if already authenticated
    const savedPassword = localStorage.getItem('admin_password')
    const savedToken = localStorage.getItem('admin_token')
    if (savedPassword || savedToken) {
      setAuthenticated(true)
      // Use password for API calls (token is just for session tracking)
      const pwd = savedPassword || savedToken
      fetchAgents(pwd)
      fetchScopes(pwd)
    } else {
      setLoading(false)
    }
  }, [])

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoginError('')
    
    // Validation
    if (!email.trim()) {
      setLoginError('Please enter your email address')
      return
    }
    
    if (!password.trim()) {
      setLoginError('Please enter your password')
      return
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      setLoginError('Please enter a valid email address')
      return
    }

    setIsLoggingIn(true)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })

      const data = await response.json()

      if (response.ok && data.success) {
        // Store token for session
        if (data.token) {
          localStorage.setItem('admin_token', data.token)
        }
        // Legacy support - also store password for API calls
        localStorage.setItem('admin_password', password)
        setAuthenticated(true)
        fetchAgents(password)
        fetchScopes(password)
      } else {
        // Show specific error message
        const errorMsg = data.error || 'Invalid email or password'
        setLoginError(errorMsg)
        // Clear password on error for security
        setPassword('')
        // Shake animation will be handled by CSS
      }
    } catch (error) {
      console.error('Login error:', error)
      setLoginError('Failed to connect to server. Please check your connection and try again.')
      setPassword('')
    } finally {
      setIsLoggingIn(false)
    }
  }

  const fetchAgents = async (pwd) => {
    setLoading(true)
    try {
      const response = await fetch('/api/agents', {
        headers: { 'x-admin-password': pwd },
      })
      if (response.ok) {
        const data = await response.json()
        console.log('Fetched agents:', data) // Debug log
        // Prioritize "global" agent - show it first
        const sorted = (data || []).sort((a, b) => {
          if (a.guild_id === 'global') return -1
          if (b.guild_id === 'global') return 1
          return 0
        })
        setAgents(sorted)
        if (sorted.length === 0) {
          console.warn('No agents found in database')
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        console.error('Failed to fetch agents:', response.status, errorData)
      }
    } catch (error) {
      console.error('Error fetching agents:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchScopes = async (pwd) => {
    setScopesLoading(true)
    try {
      const response = await fetch('/api/memory/scopes', {
        headers: { 'x-admin-password': pwd },
      })
      if (response.ok) {
        const data = await response.json()
        setScopes(data || [])
      }
    } catch (error) {
      console.error('Error fetching scopes:', error)
    } finally {
      setScopesLoading(false)
    }
  }

  const handleResetMemory = async (e) => {
    e.preventDefault()

    const pwd = localStorage.getItem('admin_password')
    if (!pwd) {
      alert('Not authenticated')
      return
    }

    if (!selectedScope) {
      alert('Please select a channel/thread to reset')
      return
    }

    const scope = scopes.find(s => s.scope_id === selectedScope)
    if (!scope) {
      alert('Selected scope not found')
      return
    }

    if (!window.confirm(`This will clear conversation memory for:\n\n${scope.display_name}\nScope type: ${scope.scope_type}\nScope ID: ${scope.scope_id}\nMessages: ${scope.message_count}\n\nAre you sure?`)) {
      return
    }

    setMemoryResetting(true)
    try {
      const response = await fetch('/api/memory/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': pwd,
        },
        body: JSON.stringify({
          scope_type: scope.scope_type,
          scope_id: scope.scope_id,
        }),
      })

      if (response.ok) {
        alert('Conversation memory cleared successfully.')
        // Refresh scopes list
        fetchScopes(pwd)
        setSelectedScope('')
      } else {
        const error = await response.json()
        alert(`Error: ${error.error || 'Failed to reset memory'}`)
      }
    } catch (err) {
      console.error('Error resetting memory:', err)
      alert('Failed to reset memory')
    } finally {
      setMemoryResetting(false)
    }
  }

  if (!authenticated) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        padding: '2rem'
      }}>
        <div 
          className="card" 
          style={{ 
            maxWidth: '420px', 
            width: '100%',
            boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
            animation: loginError ? 'shake 0.5s' : 'none'
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <h1 style={{ 
              margin: '0 0 0.5rem 0', 
              fontSize: '2rem',
              color: '#333',
              fontWeight: '600'
            }}>
              🤖 Bot Admin
            </h1>
            <p style={{ color: '#666', margin: 0 }}>
              Sign in to manage your Discord bot
            </p>
          </div>

          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label style={{ 
                display: 'block', 
                marginBottom: '0.5rem', 
                fontWeight: '500',
                color: '#333'
              }}>
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setLoginError('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && password.trim()) {
                    handleLogin(e)
                  }
                }}
                placeholder="admin@example.com"
                required
                autoComplete="email"
                autoFocus
                disabled={isLoggingIn}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  border: loginError ? '2px solid #ed4245' : '1px solid #ddd',
                  borderRadius: '6px',
                  fontSize: '1rem',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  boxSizing: 'border-box',
                  backgroundColor: isLoggingIn ? '#f5f5f5' : 'white',
                  cursor: isLoggingIn ? 'not-allowed' : 'text'
                }}
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label style={{ 
                display: 'block', 
                marginBottom: '0.5rem', 
                fontWeight: '500',
                color: '#333'
              }}>
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setLoginError('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && email.trim() && password.trim()) {
                    handleLogin(e)
                  }
                }}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                disabled={isLoggingIn}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  border: loginError ? '2px solid #ed4245' : '1px solid #ddd',
                  borderRadius: '6px',
                  fontSize: '1rem',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  boxSizing: 'border-box',
                  backgroundColor: isLoggingIn ? '#f5f5f5' : 'white',
                  cursor: isLoggingIn ? 'not-allowed' : 'text'
                }}
              />
            </div>

            {loginError && (
              <div style={{
                padding: '0.75rem 1rem',
                backgroundColor: '#fee',
                border: '1px solid #fcc',
                borderRadius: '6px',
                color: '#c33',
                marginBottom: '1rem',
                fontSize: '0.875rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                animation: 'fadeIn 0.3s'
              }}>
                <span style={{ fontSize: '1.2rem' }}>⚠️</span>
                <span>{loginError}</span>
              </div>
            )}

            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={isLoggingIn}
              style={{
                width: '100%',
                padding: '0.875rem',
                fontSize: '1rem',
                fontWeight: '500',
                borderRadius: '6px',
                border: 'none',
                cursor: isLoggingIn ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s',
                opacity: isLoggingIn ? 0.7 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                position: 'relative'
              }}
            >
              {isLoggingIn ? (
                <>
                  <span style={{
                    width: '16px',
                    height: '16px',
                    border: '2px solid rgba(255,255,255,0.3)',
                    borderTopColor: 'white',
                    borderRadius: '50%',
                    animation: 'spin 0.8s linear infinite',
                    display: 'inline-block'
                  }}></span>
                  Signing in...
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <span style={{ fontSize: '1.2rem' }}>→</span>
                </>
              )}
            </button>
          </form>

          <div style={{ 
            marginTop: '1.5rem', 
            paddingTop: '1.5rem', 
            borderTop: '1px solid #eee',
            textAlign: 'center'
          }}>
            <p style={{ 
              fontSize: '0.875rem', 
              color: '#999',
              margin: 0
            }}>
              Configure credentials in environment variables
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1>Discord Bot Admin</h1>
        <div>
          <Link href="/chats" className="btn btn-secondary" style={{ marginRight: '0.5rem' }}>
            Running Chats
          </Link>
          <Link href="/knowledge" className="btn btn-secondary" style={{ marginRight: '0.5rem' }}>
            Global Knowledge
          </Link>
          <button
            className="btn btn-secondary"
            onClick={() => {
              localStorage.removeItem('admin_password')
              localStorage.removeItem('admin_token')
              setAuthenticated(false)
              setEmail('')
              setPassword('')
            }}
          >
            Logout
          </button>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ margin: 0 }}>Agent Configurations</h2>
          <button
            className="btn btn-secondary"
            onClick={() => {
              const pwd = localStorage.getItem('admin_password') || localStorage.getItem('admin_token')
              if (pwd) {
                fetchAgents(pwd)
              }
            }}
            disabled={loading}
            style={{ fontSize: '0.875rem', padding: '0.25rem 0.75rem' }}
          >
            {loading ? 'Loading...' : '🔄 Refresh'}
          </button>
        </div>
        {loading ? (
          <p>Loading agent configurations...</p>
        ) : agents.length === 0 ? (
          <div>
            <p style={{ marginBottom: '1rem' }}>No agents configured yet.</p>
            <Link href="/agent/global" className="btn btn-primary">
              Create Global Agent
            </Link>
          </div>
        ) : (
          <>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '1.5rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #ddd' }}>
                  <th style={{ padding: '0.5rem', textAlign: 'left' }}>Guild ID</th>
                  <th style={{ padding: '0.5rem', textAlign: 'left' }}>Name</th>
                  <th style={{ padding: '0.5rem', textAlign: 'left' }}>RAG Enabled</th>
                  <th style={{ padding: '0.5rem', textAlign: 'left' }}>System Prompt</th>
                  <th style={{ padding: '0.5rem', textAlign: 'left' }}>Last Updated</th>
                  <th style={{ padding: '0.5rem', textAlign: 'left' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((agent) => (
                  <tr key={agent.guild_id} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: '0.5rem' }}>{agent.guild_id}</td>
                    <td style={{ padding: '0.5rem' }}>{agent.name || 'Unnamed'}</td>
                    <td style={{ padding: '0.5rem' }}>{agent.rag_enabled ? '✅' : '❌'}</td>
                    <td style={{ padding: '0.5rem' }}>
                      {agent.system_prompt ? (
                        <span style={{ fontSize: '0.875rem', color: '#666' }}>
                          {agent.system_prompt.length} chars
                          {agent.system_prompt.length > 0 && (
                            <div style={{ 
                              marginTop: '0.25rem',
                              padding: '0.5rem',
                              backgroundColor: '#f5f5f5',
                              borderRadius: '4px',
                              fontSize: '0.75rem',
                              fontFamily: 'monospace',
                              maxHeight: '100px',
                              overflowY: 'auto',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word'
                            }}>
                              {agent.system_prompt.substring(0, 200)}
                              {agent.system_prompt.length > 200 ? '...' : ''}
                            </div>
                          )}
                        </span>
                      ) : (
                        <span style={{ color: '#999', fontStyle: 'italic' }}>Not set</span>
                      )}
                    </td>
                    <td style={{ padding: '0.5rem', fontSize: '0.875rem', color: '#666' }}>
                      {agent.updated_at ? new Date(agent.updated_at).toLocaleString() : 'N/A'}
                    </td>
                    <td style={{ padding: '0.5rem' }}>
                      <Link href={`/agent/${agent.guild_id}`} className="btn btn-primary" style={{ fontSize: '0.875rem', padding: '0.25rem 0.75rem' }}>
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ margin: 0 }}>Memory Tools</h2>
          <Link href="/chats" className="btn btn-primary" style={{ fontSize: '0.875rem', padding: '0.25rem 0.75rem' }}>
            View Running Chats →
          </Link>
        </div>
        <p style={{ marginBottom: '1rem', color: '#666' }}>
          Reset the stored conversation memory for a specific channel or private thread. Select from the list of active conversations below.
        </p>

        <form onSubmit={handleResetMemory}>
          <div className="form-group">
            <label>Select Channel/Thread</label>
            {scopesLoading ? (
              <p>Loading conversations...</p>
            ) : scopes.length === 0 ? (
              <p style={{ color: '#666', fontStyle: 'italic' }}>
                No active conversations found. Conversations will appear here once users start chatting with the bot.
              </p>
            ) : (
              <>
                <select
                  value={selectedScope}
                  onChange={(e) => setSelectedScope(e.target.value)}
                  style={{ width: '100%', padding: '0.5rem' }}
                  required
                >
                  <option value="">-- Select a conversation --</option>
                  {scopes.map((scope) => (
                    <option key={scope.scope_id} value={scope.scope_id}>
                      [{scope.scope_type}] {scope.display_name} ({scope.message_count} messages)
                    </option>
                  ))}
                </select>
                {selectedScope && (() => {
                  const scope = scopes.find(s => s.scope_id === selectedScope)
                  return scope ? (
                    <div style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: '#f5f5f5', borderRadius: '4px', fontSize: '0.875rem' }}>
                      <strong>Scope Details:</strong><br />
                      Type: {scope.scope_type === 'shared' ? 'Shared (Channel)' : 'Private (User Thread)'}<br />
                      Guild ID: {scope.guild_id}<br />
                      {scope.scope_type === 'shared' ? `Channel ID: ${scope.channel_or_user_id}` : `User ID: ${scope.channel_or_user_id}`}<br />
                      Messages: {scope.message_count}<br />
                      {scope.last_summarized_at && `Last summarized: ${new Date(scope.last_summarized_at).toLocaleString()}`}
                    </div>
                  ) : null
                })()}
              </>
            )}
            <small style={{ color: '#666', marginTop: '0.25rem', display: 'block' }}>
              This will permanently delete all conversation messages and summaries for the selected scope. This action cannot be undone.
            </small>
          </div>

          <button 
            type="submit" 
            className="btn btn-danger" 
            disabled={memoryResetting || !selectedScope || scopes.length === 0}
          >
            {memoryResetting ? 'Resetting...' : 'Reset Conversation Memory'}
          </button>
        </form>
      </div>
    </div>
  )
}
