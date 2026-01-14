import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { checkAdminPassword } from '@/lib/auth'

export async function POST(request) {
  try {
    const password = request.headers.get('x-admin-password')
    if (!checkAdminPassword(password)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { scope_type, scope_id } = body || {}

    if (!scope_type || !scope_id) {
      return NextResponse.json(
        { error: 'scope_type and scope_id are required' },
        { status: 400 }
      )
    }

    if (scope_type !== 'shared' && scope_type !== 'private') {
      return NextResponse.json(
        { error: 'scope_type must be "shared" or "private"' },
        { status: 400 }
      )
    }

    // Normalize to strings to match how the bot stores them
    const normalizedScopeType = String(scope_type)
    const normalizedScopeId = String(scope_id)

    // Delete conversation messages for this scope
    const { error: messagesError } = await supabaseAdmin
      .from('conversation_messages')
      .delete()
      .eq('scope_type', normalizedScopeType)
      .eq('scope_id', normalizedScopeId)

    if (messagesError) {
      throw messagesError
    }

    // Delete thread summary for this scope
    const { error: summaryError } = await supabaseAdmin
      .from('thread_summaries')
      .delete()
      .eq('scope_type', normalizedScopeType)
      .eq('scope_id', normalizedScopeId)

    if (summaryError) {
      throw summaryError
    }

    return NextResponse.json({
      success: true,
      scope_type: normalizedScopeType,
      scope_id: normalizedScopeId,
    })
  } catch (error) {
    console.error('Error resetting memory:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

