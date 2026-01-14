'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function AgentPage({ params }) {
  const router = useRouter()
  const guildId = params.guildId === 'new' ? null : params.guildId
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [agent, setAgent] = useState({
    guild_id: guildId || '',
    name: '',
    system_prompt: '',
    rag_enabled: true,
  })

  useEffect(() => {
    const password = localStorage.getItem('admin_password')
    if (!password) {
      router.push('/')
      return
    }

    if (guildId) {
      fetchAgent(guildId, password)
    } else {
      setLoading(false)
    }
  }, [guildId, router])

  const fetchAgent = async (id, pwd) => {
    try {
      const response = await fetch(`/api/agents/${id}`, {
        headers: { 'x-admin-password': pwd },
      })
      if (response.ok) {
        const data = await response.json()
        setAgent(data)
      } else if (response.status === 404) {
        // Agent doesn't exist yet, use defaults
        setAgent({
          guild_id: id,
          name: '',
          system_prompt: '',
          rag_enabled: true,
        })
      }
    } catch (error) {
      console.error('Error fetching agent:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const password = localStorage.getItem('admin_password')
    if (!password) {
      alert('Not authenticated')
      return
    }

    setSaving(true)
    try {
      const url = guildId ? `/api/agents/${guildId}` : '/api/agents'
      const method = guildId ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': password,
        },
        body: JSON.stringify(agent),
      })

      if (response.ok) {
        alert('Agent saved successfully!')
        router.push('/')
      } else {
        const error = await response.json()
        alert(`Error: ${error.error || 'Failed to save'}`)
      }
    } catch (error) {
      console.error('Error saving agent:', error)
      alert('Failed to save agent')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="container">
        <p>Loading...</p>
      </div>
    )
  }

  return (
    <div className="container">
      <div style={{ marginBottom: '1rem' }}>
        <Link href="/">← Back to Agents</Link>
      </div>

      <div className="card">
        <h1>{guildId ? 'Edit Agent' : 'Create New Agent'}</h1>
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label>Guild ID *</label>
            <input
              type="text"
              value={agent.guild_id}
              onChange={(e) => setAgent({ ...agent, guild_id: e.target.value })}
              required
              disabled={!!guildId}
              placeholder="Discord Server (Guild) ID"
            />
            <small style={{ color: '#666', marginTop: '0.25rem', display: 'block' }}>
              {guildId ? 'Guild ID cannot be changed' : 'Get this from Discord: Right-click server → Server Settings → Widget → Server ID'}
            </small>
          </div>

          <div className="form-group">
            <label>Agent Name (Optional)</label>
            <input
              type="text"
              value={agent.name}
              onChange={(e) => setAgent({ ...agent, name: e.target.value })}
              placeholder="e.g., Tempest AI - Brannon"
            />
          </div>

          <div className="form-group">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="rag_enabled"
                checked={agent.rag_enabled}
                onChange={(e) => setAgent({ ...agent, rag_enabled: e.target.checked })}
              />
              <label htmlFor="rag_enabled" style={{ margin: 0 }}>
                Enable RAG (Knowledge Retrieval)
              </label>
            </div>
            <small style={{ color: '#666', marginTop: '0.25rem', display: 'block' }}>
              When enabled, the bot will search uploaded documents to answer questions. When disabled, the bot uses only conversation context and general knowledge.
            </small>
          </div>

          <div className="form-group">
            <label>System Prompt *</label>
            <textarea
              value={agent.system_prompt}
              onChange={(e) => setAgent({ ...agent, system_prompt: e.target.value })}
              required
              placeholder="Enter the system prompt that defines how the AI behaves..."
              style={{ minHeight: '400px', fontFamily: 'monospace', fontSize: '0.875rem' }}
            />
            <small style={{ color: '#666', marginTop: '0.25rem', display: 'block' }}>
              This is the "brain" of your agent. Define its personality, behavior, and how it should respond. The bot will automatically append THREAD SUMMARY, KNOWLEDGE CONTEXT, and RECENT MESSAGES sections below this prompt.
            </small>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Agent'}
            </button>
            <Link href="/" className="btn btn-secondary">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
