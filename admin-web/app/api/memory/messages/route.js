import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { checkAdminPassword } from '@/lib/auth'

/**
 * GET /api/memory/messages?scope_type=shared&scope_id=GUILD_ID:CHANNEL_ID
 * Returns all conversation messages for a specific scope
 */
export async function GET(request) {
  try {
    const password = request.headers.get('x-admin-password')
    if (!checkAdminPassword(password)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const scopeType = searchParams.get('scope_type')
    const scopeId = searchParams.get('scope_id')

    if (!scopeType || !scopeId) {
      return NextResponse.json(
        { error: 'scope_type and scope_id are required' },
        { status: 400 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from('conversation_messages')
      .select('id, role, content, created_at')
      .eq('scope_type', scopeType)
      .eq('scope_id', scopeId)
      .order('created_at', { ascending: true }) // Chronological order from start

    if (error) {
      throw error
    }

    return NextResponse.json(data || [])
  } catch (error) {
    console.error('Error fetching messages:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
