'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function KnowledgePage() {
  const router = useRouter()
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    const password = localStorage.getItem('admin_password')
    if (!password) {
      router.push('/')
      return
    }
    fetchDocuments(password)
  }, [router])

  const fetchDocuments = async (pwd) => {
    setLoading(true)
    try {
      const response = await fetch('/api/knowledge', {
        headers: { 'x-admin-password': pwd },
      })
      if (response.ok) {
        const data = await response.json()
        setDocuments(data)
      }
    } catch (error) {
      console.error('Error fetching documents:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    const password = localStorage.getItem('admin_password')
    if (!password) {
      alert('Not authenticated')
      return
    }

    const fileInput = e.target.file
    const file = fileInput.files[0]
    if (!file) {
      alert('Please select a file')
      return
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      alert('Only PDF files are supported')
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/knowledge/upload', {
        method: 'POST',
        headers: { 'x-admin-password': password },
        body: formData,
      })

      if (response.ok) {
        const result = await response.json()
        const message = result.is_duplicate
          ? `Document already indexed: ${result.message}`
          : `Document uploaded and indexed successfully! ${result.chunks_count || 0} chunks created.`
        alert(message)
        fileInput.value = ''
        fetchDocuments(password)
      } else {
        const error = await response.json()
        alert(`Error: ${error.error || 'Failed to upload'}`)
      }
    } catch (error) {
      console.error('Error uploading document:', error)
      alert('Failed to upload document')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="container">
      <div style={{ marginBottom: '1rem' }}>
        <Link href="/">← Back to Agents</Link>
      </div>

      <div className="card">
        <h1>Global Knowledge Base</h1>
        <p style={{ marginBottom: '1.5rem', color: '#666' }}>
          Upload PDF documents here. These will be accessible to all agents across all Discord servers.
        </p>

        <form onSubmit={handleUpload}>
          <div className="form-group">
            <label>Upload PDF Document</label>
            <input
              type="file"
              name="file"
              accept=".pdf"
              required
              disabled={uploading}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={uploading}>
            {uploading ? 'Uploading and indexing...' : 'Upload Document'}
          </button>
        </form>
      </div>

      <div className="card">
        <h2>Uploaded Documents</h2>
        {loading ? (
          <p>Loading...</p>
        ) : documents.length === 0 ? (
          <p>No documents uploaded yet.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #ddd' }}>
                <th style={{ padding: '0.5rem', textAlign: 'left' }}>Filename</th>
                <th style={{ padding: '0.5rem', textAlign: 'left' }}>Uploaded</th>
                <th style={{ padding: '0.5rem', textAlign: 'left' }}>Chunks</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id} style={{ borderBottom: '1px solid #eee' }}>
                  <td style={{ padding: '0.5rem' }}>{doc.filename}</td>
                  <td style={{ padding: '0.5rem' }}>
                    {new Date(doc.created_at).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '0.5rem' }}>{doc.chunks_count || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
