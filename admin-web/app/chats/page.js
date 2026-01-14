'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function ChatsPage() {
  const router = useRouter()
  const [chats, setChats] = useState([])
  const [loading, setLoading] = useState(true)
  const [resetting, setResetting] = useState(false)
  const [viewMode, setViewMode] = useState('list') // 'list' or 'summary'
  const [expandedChat, setExpandedChat] = useState(null) // scope_id of expanded chat
  const [chatMessages, setChatMessages] = useState({}) // { scope_id: [messages] }
  const [loadingMessages, setLoadingMessages] = useState({}) // { scope_id: true/false }

  useEffect(() => {
    const token = localStorage.getItem('admin_token')
    const password = localStorage.getItem('admin_password') // Legacy support
    const auth = password || token
    if (!auth) {
      router.push('/')
      return
    }
    fetchChats(password || '') // Use password for API calls
  }, [router])

  const fetchChats = async (pwd) => {
    setLoading(true)
    try {
      const response = await fetch('/api/memory/scopes', {
        headers: { 'x-admin-password': pwd },
      })
      if (response.ok) {
        const data = await response.json()
        // Show chats that have messages OR summaries (summaries persist even when message_count is reset to 0)
        const activeChats = (data || []).filter(chat => {
          const hasMessages = (chat.message_count || 0) > 0
          const hasSummary = chat.summary && chat.summary.trim().length > 0
          return hasMessages || hasSummary
        })
        setChats(activeChats)
      }
    } catch (error) {
      console.error('Error fetching chats:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchChatMessages = async (chat, pwd) => {
    if (chatMessages[chat.scope_id]) {
      // Already loaded, just toggle expansion
      setExpandedChat(expandedChat === chat.scope_id ? null : chat.scope_id)
      return
    }

    setLoadingMessages(prev => ({ ...prev, [chat.scope_id]: true }))
    try {
      const response = await fetch(
        `/api/memory/messages?scope_type=${encodeURIComponent(chat.scope_type)}&scope_id=${encodeURIComponent(chat.scope_id)}`,
        {
          headers: { 'x-admin-password': pwd },
        }
      )
      if (response.ok) {
        const messages = await response.json()
        setChatMessages(prev => ({ ...prev, [chat.scope_id]: messages || [] }))
        setExpandedChat(chat.scope_id)
      } else {
        alert('Failed to load conversation history')
      }
    } catch (error) {
      console.error('Error fetching messages:', error)
      alert('Failed to load conversation history')
    } finally {
      setLoadingMessages(prev => ({ ...prev, [chat.scope_id]: false }))
    }
  }

  const handleResetAllSessions = async () => {
    const pwd = localStorage.getItem('admin_password')
    if (!pwd) {
      alert('Not authenticated')
      return
    }

    if (!window.confirm(`⚠️ WARNING: This will permanently delete ALL conversation memory for ALL ${chats.length} active chats. This cannot be undone!\n\nAre you absolutely sure?`)) {
      return
    }

    if (!window.confirm('This is your last chance. This will delete everything. Continue?')) {
      return
    }

    setResetting(true)
    try {
      let successCount = 0
      let errorCount = 0

      for (const chat of chats) {
        try {
          const response = await fetch('/api/memory/reset', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-admin-password': pwd,
            },
            body: JSON.stringify({
              scope_type: chat.scope_type,
              scope_id: chat.scope_id,
            }),
          })

          if (response.ok) {
            successCount++
          } else {
            errorCount++
          }
        } catch (err) {
          errorCount++
          console.error(`Error resetting ${chat.scope_id}:`, err)
        }
      }

      alert(`Reset complete:\n✅ ${successCount} sessions cleared\n❌ ${errorCount} errors`)
      fetchChats(pwd)
    } catch (err) {
      console.error('Error resetting sessions:', err)
      alert('Failed to reset sessions')
    } finally {
      setResetting(false)
    }
  }

  if (loading) {
    return (
      <div className="container">
        <p>Loading running chats...</p>
      </div>
    )
  }

  return (
    <div className="container">
      <div style={{ marginBottom: '1rem' }}>
        <Link href="/">← Back to Admin</Link>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1>Running Chats</h1>
        <div>
          <button
            className="btn btn-secondary"
            onClick={() => {
              const pwd = localStorage.getItem('admin_password')
              if (pwd) fetchChats(pwd)
            }}
            style={{ marginRight: '0.5rem' }}
          >
            Refresh
          </button>
          <Link href="/knowledge" className="btn btn-secondary" style={{ marginRight: '0.5rem' }}>
            Global Knowledge
          </Link>
          <button
            className="btn btn-secondary"
            onClick={() => {
              localStorage.removeItem('admin_password')
              localStorage.removeItem('admin_token')
              router.push('/')
            }}
          >
            Logout
          </button>
        </div>
      </div>

      {/* View Mode Tabs */}
      <div className="card" style={{ padding: '0.5rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            className={`btn ${viewMode === 'list' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('list')}
            style={{ flex: 1 }}
          >
            📋 Chat List
          </button>
          <button
            className={`btn ${viewMode === 'summary' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('summary')}
            style={{ flex: 1 }}
          >
            📝 Summary View
          </button>
        </div>
      </div>

      {chats.length === 0 ? (
        <div className="card">
          <p style={{ color: '#666', fontStyle: 'italic' }}>
            No active conversations found. Conversations will appear here once users start chatting with the bot.
          </p>
        </div>
      ) : (
        <>
          <div className="card" style={{ marginBottom: '1rem' }}>
            <p style={{ color: '#666', marginBottom: '0' }}>
              Showing <strong>{chats.length}</strong> conversation{chats.length !== 1 ? 's' : ''} 
              {chats.some(c => c.message_count > 0) && ' with stored messages'}
              {chats.some(c => c.summary && c.summary.trim()) && chats.some(c => c.message_count === 0) && ' and summaries'}.
            </p>
          </div>

           {/* LIST VIEW - Shows chat list with full conversation history */}
           {viewMode === 'list' && (
             <div style={{ marginBottom: '2rem' }}>
               {chats.map((chat) => {
                 const isExpanded = expandedChat === chat.scope_id
                 const messages = chatMessages[chat.scope_id] || []
                 const isLoading = loadingMessages[chat.scope_id]

                 return (
                   <div key={chat.scope_id} className="card" style={{ marginBottom: '1rem', border: '1px solid #ddd' }}>
                     {/* Chat Header */}
                     <div 
                       style={{ 
                         display: 'flex', 
                         justifyContent: 'space-between', 
                         alignItems: 'center',
                         cursor: 'pointer',
                         padding: '0.5rem'
                       }}
                       onClick={() => {
                         const pwd = localStorage.getItem('admin_password')
                         if (pwd) fetchChatMessages(chat, pwd)
                       }}
                     >
                       <div style={{ flex: 1 }}>
                         <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                           <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '500' }}>
                             {chat.display_name}
                           </h3>
                           <span style={{ 
                             display: 'inline-block', 
                             padding: '0.25rem 0.5rem', 
                             backgroundColor: chat.scope_type === 'shared' ? '#e3f2fd' : '#fce4ec',
                             borderRadius: '4px',
                             fontSize: '0.75rem'
                           }}>
                             {chat.scope_type === 'shared' ? '📢 Shared' : '🔒 Private'}
                           </span>
                         </div>
                         <div style={{ fontSize: '0.875rem', color: '#666' }}>
                           <span>Guild: {chat.guild_id}</span>
                           <span style={{ marginLeft: '1rem' }}>Messages: <strong>{chat.message_count}</strong></span>
                           {chat.last_summarized_at && (
                             <span style={{ marginLeft: '1rem' }}>
                               Last summarized: {new Date(chat.last_summarized_at).toLocaleString()}
                             </span>
                           )}
                         </div>
                       </div>
                       <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                         <button
                           className="btn btn-secondary"
                           style={{ fontSize: '0.875rem', padding: '0.25rem 0.75rem' }}
                           onClick={(e) => {
                             e.stopPropagation()
                             const pwd = localStorage.getItem('admin_password')
                             if (pwd) fetchChatMessages(chat, pwd)
                           }}
                         >
                           {isLoading ? 'Loading...' : isExpanded ? '▼ Hide' : '▶ Show History'}
                         </button>
                         <button
                           className="btn btn-danger"
                           style={{ fontSize: '0.875rem', padding: '0.25rem 0.75rem' }}
                           onClick={async (e) => {
                             e.stopPropagation()
                             if (!window.confirm(`Reset conversation memory for "${chat.display_name}"?`)) return
                             
                             const pwd = localStorage.getItem('admin_password')
                             if (!pwd) return

                             try {
                               const response = await fetch('/api/memory/reset', {
                                 method: 'POST',
                                 headers: {
                                   'Content-Type': 'application/json',
                                   'x-admin-password': pwd,
                                 },
                                 body: JSON.stringify({
                                   scope_type: chat.scope_type,
                                   scope_id: chat.scope_id,
                                 }),
                               })

                               if (response.ok) {
                                 alert('Conversation memory cleared.')
                                 setChatMessages(prev => {
                                   const next = { ...prev }
                                   delete next[chat.scope_id]
                                   return next
                                 })
                                 setExpandedChat(null)
                                 fetchChats(pwd)
                               } else {
                                 const error = await response.json()
                                 alert(`Error: ${error.error || 'Failed to reset'}`)
                               }
                             } catch (err) {
                               alert('Failed to reset memory')
                             }
                           }}
                         >
                           Reset
                         </button>
                       </div>
                     </div>

                     {/* Expanded Conversation History */}
                     {isExpanded && (
                       <div style={{ 
                         marginTop: '1rem', 
                         padding: '1rem', 
                         backgroundColor: '#f9f9f9', 
                         borderRadius: '4px',
                         border: '1px solid #eee',
                         maxHeight: '600px',
                         overflowY: 'auto'
                       }}>
                         {isLoading ? (
                           <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
                             Loading conversation history...
                           </div>
                         ) : messages.length === 0 ? (
                           <div style={{ padding: '2rem', color: '#666' }}>
                             {chat.summary && chat.summary.trim() ? (
                               <div>
                                 <p style={{ marginBottom: '1rem', fontStyle: 'italic', color: '#999' }}>
                                   Messages in this conversation have been summarized. The original messages are no longer stored individually.
                                 </p>
                                 <div style={{ 
                                   padding: '1rem', 
                                   backgroundColor: '#fff', 
                                   borderRadius: '4px',
                                   border: '1px solid #ddd'
                                 }}>
                                   <strong style={{ display: 'block', marginBottom: '0.5rem', color: '#333' }}>
                                     Conversation Summary:
                                   </strong>
                                   <div style={{ 
                                     color: '#555', 
                                     lineHeight: '1.6',
                                     whiteSpace: 'pre-wrap'
                                   }}>
                                     {chat.summary}
                                   </div>
                                 </div>
                                 <p style={{ marginTop: '1rem', fontSize: '0.875rem', color: '#999' }}>
                                   Switch to <strong>Summary View</strong> to see all summaries.
                                 </p>
                               </div>
                             ) : (
                               <div style={{ textAlign: 'center', color: '#999', fontStyle: 'italic' }}>
                                 No messages found in this conversation.
                               </div>
                             )}
                           </div>
                         ) : (
                           <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                             {messages.map((msg, idx) => (
                               <div 
                                 key={msg.id || idx}
                                 style={{
                                   padding: '0.75rem',
                                   backgroundColor: msg.role === 'user' ? '#e3f2fd' : '#fff',
                                   borderRadius: '4px',
                                   borderLeft: `4px solid ${msg.role === 'user' ? '#2196f3' : '#4caf50'}`,
                                   marginLeft: msg.role === 'assistant' ? '2rem' : '0',
                                   marginRight: msg.role === 'user' ? '2rem' : '0'
                                 }}
                               >
                                 <div style={{ 
                                   display: 'flex', 
                                   justifyContent: 'space-between', 
                                   alignItems: 'flex-start',
                                   marginBottom: '0.5rem'
                                 }}>
                                   <strong style={{ 
                                     color: msg.role === 'user' ? '#1976d2' : '#388e3c',
                                     fontSize: '0.875rem'
                                   }}>
                                     {msg.role === 'user' ? '👤 User' : '🤖 Assistant'}
                                   </strong>
                                   <span style={{ fontSize: '0.75rem', color: '#999' }}>
                                     {new Date(msg.created_at).toLocaleString()}
                                   </span>
                                 </div>
                                 <div style={{ 
                                   color: '#333', 
                                   lineHeight: '1.6',
                                   whiteSpace: 'pre-wrap',
                                   wordBreak: 'break-word'
                                 }}>
                                   {msg.content}
                                 </div>
                               </div>
                             ))}
                           </div>
                         )}
                       </div>
                     )}
                   </div>
                 )
               })}
             </div>
           )}

          {/* SUMMARY VIEW - Shows summaries in detail */}
          {viewMode === 'summary' && (
            <div style={{ display: 'grid', gap: '1rem', marginBottom: '2rem' }}>
              {chats.map((chat) => (
                <div key={chat.scope_id} className="card" style={{ border: '1px solid #ddd' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                    <div style={{ flex: 1 }}>
                      <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem' }}>
                        {chat.display_name}
                      </h3>
                      <div style={{ fontSize: '0.875rem', color: '#666', marginBottom: '0.5rem' }}>
                        <span style={{ 
                          display: 'inline-block', 
                          padding: '0.25rem 0.5rem', 
                          backgroundColor: chat.scope_type === 'shared' ? '#e3f2fd' : '#fce4ec',
                          borderRadius: '4px',
                          marginRight: '0.5rem'
                        }}>
                          {chat.scope_type === 'shared' ? '📢 Shared' : '🔒 Private'}
                        </span>
                        <span>Guild: {chat.guild_id}</span>
                        <span style={{ marginLeft: '1rem' }}>Messages: {chat.message_count}</span>
                        {chat.last_summarized_at && (
                          <span style={{ marginLeft: '1rem' }}>
                            Last summarized: {new Date(chat.last_summarized_at).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      className="btn btn-danger"
                      style={{ fontSize: '0.875rem', padding: '0.25rem 0.75rem' }}
                      onClick={async () => {
                        if (!window.confirm(`Reset conversation memory for "${chat.display_name}"?`)) return
                        
                        const pwd = localStorage.getItem('admin_password')
                        if (!pwd) return

                        try {
                          const response = await fetch('/api/memory/reset', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                              'x-admin-password': pwd,
                            },
                            body: JSON.stringify({
                              scope_type: chat.scope_type,
                              scope_id: chat.scope_id,
                            }),
                          })

                          if (response.ok) {
                            alert('Conversation memory cleared.')
                            fetchChats(pwd)
                          } else {
                            const error = await response.json()
                            alert(`Error: ${error.error || 'Failed to reset'}`)
                          }
                        } catch (err) {
                          alert('Failed to reset memory')
                        }
                      }}
                    >
                      Reset This
                    </button>
                  </div>

                  <div style={{ 
                    marginTop: '1rem', 
                    padding: '1rem', 
                    backgroundColor: '#f9f9f9', 
                    borderRadius: '4px',
                    border: '1px solid #eee'
                  }}>
                    <strong style={{ display: 'block', marginBottom: '0.5rem', color: '#333' }}>
                      Conversation Summary:
                    </strong>
                    {chat.summary && chat.summary.trim() ? (
                      <div style={{ 
                        color: '#555', 
                        lineHeight: '1.6',
                        whiteSpace: 'pre-wrap',
                        maxHeight: '400px',
                        overflowY: 'auto'
                      }}>
                        {chat.summary}
                      </div>
                    ) : (
                      <div style={{ color: '#999', fontStyle: 'italic' }}>
                        No summary available yet. Summaries are generated automatically when conversations reach 10 messages.
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

           <div className="card" style={{ 
             position: 'sticky', 
             bottom: 0, 
             backgroundColor: '#fff',
             border: '2px solid #ddd',
             padding: '1.5rem'
           }}>
             <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
               <button
                 className="btn btn-danger"
                 onClick={handleResetAllSessions}
                 disabled={resetting || chats.length === 0}
               >
                 {resetting ? 'Resetting...' : 'Reset All Sessions'}
               </button>
             </div>
             <p style={{ marginTop: '1rem', fontSize: '0.875rem', color: '#666', textAlign: 'center' }}>
               <strong>Reset All Sessions:</strong> Permanently deletes all conversation memory for all active chats. This cannot be undone!<br />
               <em>Note: Summaries are automatically generated by the bot when conversations reach 10 messages.</em>
             </p>
           </div>
        </>
      )}
    </div>
  )
}
