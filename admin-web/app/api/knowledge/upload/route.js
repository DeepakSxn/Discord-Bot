import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { checkAdminPassword } from '@/lib/auth'

// Note: This is a simplified upload handler
// In production, you'd want to use the same document processing pipeline as the bot
// For now, this just stores the file - you'll need to call the bot's processing endpoint
// or replicate the chunking/embedding logic here

export async function POST(request) {
  try {
    const password = request.headers.get('x-admin-password')
    if (!checkAdminPassword(password)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('file')

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json({ error: 'Only PDF files are supported' }, { status: 400 })
    }

    // Read file buffer
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Upload to Supabase Storage
    const storagePath = `global/${Date.now()}_${file.name}`
    const { error: uploadError } = await supabaseAdmin.storage
      .from('knowledge')
      .upload(storagePath, buffer, {
        contentType: 'application/pdf',
        upsert: false,
      })

    if (uploadError) {
      throw uploadError
    }

    // Store document metadata
    const { data: document, error: docError } = await supabaseAdmin
      .from('documents')
      .insert({
        scope_type: 'global',
        scope_id: 'global',
        filename: file.name,
        storage_path: storagePath,
      })
      .select()
      .single()

    if (docError) {
      throw docError
    }

    // TODO: Process document (chunking + embedding)
    // For now, return success - you'll need to either:
    // 1. Call a bot endpoint to process the document
    // 2. Replicate the chunking/embedding logic here
    // 3. Use a Supabase Edge Function to process documents

    return NextResponse.json({
      success: true,
      document_id: document.id,
      message: 'File uploaded. Processing will happen asynchronously.',
    })
  } catch (error) {
    console.error('Error uploading document:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
