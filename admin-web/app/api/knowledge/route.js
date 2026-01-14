import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { checkAdminPassword } from '@/lib/auth'

export async function GET(request) {
  try {
    const password = request.headers.get('x-admin-password')
    if (!checkAdminPassword(password)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get global documents
    const { data: documents, error } = await supabaseAdmin
      .from('documents')
      .select('id, filename, created_at')
      .eq('scope_type', 'global')
      .eq('scope_id', 'global')
      .order('created_at', { ascending: false })

    if (error) {
      throw error
    }

    // Get chunk counts for each document
    const documentsWithCounts = await Promise.all(
      (documents || []).map(async (doc) => {
        const { count } = await supabaseAdmin
          .from('document_chunks')
          .select('*', { count: 'exact', head: true })
          .eq('document_id', doc.id)

        return {
          ...doc,
          chunks_count: count || 0,
        }
      })
    )

    return NextResponse.json(documentsWithCounts)
  } catch (error) {
    console.error('Error fetching documents:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
