import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { checkAdminPassword } from '@/lib/auth'
import { extractText, chunkText, generateEmbeddings, calculateFileHash } from '@/lib/documentProcessor'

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

    // Calculate file hash for duplicate detection
    const fileHash = calculateFileHash(buffer)

    // Check if document already exists (by hash)
    const { data: existing } = await supabaseAdmin
      .from('documents')
      .select('id')
      .eq('file_hash', fileHash)
      .eq('scope_type', 'global')
      .eq('scope_id', 'global')
      .maybeSingle()

    if (existing) {
      // Count existing chunks
      const { count } = await supabaseAdmin
        .from('document_chunks')
        .select('*', { count: 'exact', head: true })
        .eq('document_id', existing.id)

      return NextResponse.json({
        success: true,
        document_id: existing.id,
        chunks_count: count || 0,
        is_duplicate: true,
        message: `Document already indexed: ${file.name} (${count || 0} chunks)`,
      })
    }

    // Upload to Supabase Storage
    const storagePath = `global/${Date.now()}_${file.name}`
    const { error: uploadError } = await supabaseAdmin.storage
      .from('knowledge')
      .upload(storagePath, buffer, {
        contentType: 'application/pdf',
        upsert: false,
      })

    if (uploadError) {
      // If bucket doesn't exist, continue without storage (document will still be indexed)
      if (uploadError.message && uploadError.message.includes('Bucket not found')) {
        console.warn('⚠️  Storage bucket "knowledge" not found, continuing without storage upload')
      } else {
        throw uploadError
      }
    }

    // Extract text from PDF
    console.log(`📄 Extracting text from ${file.name}...`)
    const text = await extractText(buffer, file.name)

    // Chunk the text
    console.log(`✂️  Chunking text...`)
    const chunks = chunkText(text)

    if (chunks.length === 0) {
      throw new Error('No chunks created from document')
    }

    // Generate embeddings
    console.log(`🧮 Generating embeddings for ${chunks.length} chunks...`)
    const embeddings = await generateEmbeddings(chunks)

    if (embeddings.length !== chunks.length) {
      throw new Error(`Embedding count mismatch: ${chunks.length} chunks but ${embeddings.length} embeddings`)
    }

    // Store document metadata
    const { data: document, error: docError } = await supabaseAdmin
      .from('documents')
      .insert({
        scope_type: 'global',
        scope_id: 'global',
        filename: file.name,
        storage_path: storagePath,
        file_hash: fileHash,
      })
      .select()
      .single()

    if (docError) {
      throw docError
    }

    // Store chunks with embeddings
    const chunksToInsert = chunks.map((chunk, index) => ({
      document_id: document.id,
      chunk_index: index,
      content: chunk,
      embedding: embeddings[index],
    }))

    // Insert chunks in batches (Supabase has limits)
    const batchSize = 100
    for (let i = 0; i < chunksToInsert.length; i += batchSize) {
      const batch = chunksToInsert.slice(i, i + batchSize)
      const { error: chunksError } = await supabaseAdmin
        .from('document_chunks')
        .insert(batch)

      if (chunksError) {
        console.error(`❌ Error inserting chunks batch ${i / batchSize + 1}:`, chunksError)
        throw chunksError
      }
    }

    console.log(`✅ Successfully processed document: ${file.name} (${chunks.length} chunks)`)

    return NextResponse.json({
      success: true,
      document_id: document.id,
      chunks_count: chunks.length,
      message: `Document uploaded and indexed: ${file.name} (${chunks.length} chunks)`,
    })
  } catch (error) {
    console.error('Error uploading document:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
