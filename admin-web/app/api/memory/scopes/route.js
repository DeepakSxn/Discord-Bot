import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { checkAdminPassword } from '@/lib/auth'

/**
 * GET /api/memory/scopes
 * Returns all conversation scopes (channels/threads) from thread_summaries
 * Used by admin UI to populate dropdown
 */
export async function GET(request) {
  try {
    const password = request.headers.get('x-admin-password')
    if (!checkAdminPassword(password)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data, error } = await supabaseAdmin
      .from('thread_summaries')
      .select('scope_type, scope_id, channel_name, thread_name, guild_id, message_count, last_summarized_at, summary')
      .order('last_summarized_at', { ascending: false, nullsFirst: false })

    if (error) {
      throw error
    }

    // Format data for UI
    const scopes = (data || []).map(row => {
      // Extract channel/user ID from scope_id (format: "GUILD_ID:CHANNEL_OR_USER_ID")
      const parts = row.scope_id.split(':')
      const guildId = parts[0] || row.guild_id
      const channelOrUserId = parts[1] || row.scope_id

      return {
        scope_type: row.scope_type,
        scope_id: row.scope_id,
        guild_id: guildId,
        channel_or_user_id: channelOrUserId,
        channel_name: row.channel_name || `Channel ${channelOrUserId}`,
        thread_name: row.thread_name || null,
        message_count: row.message_count || 0,
        last_summarized_at: row.last_summarized_at,
        summary: row.summary || '',
        display_name: row.thread_name 
          ? `${row.channel_name || 'Channel'} → ${row.thread_name}`
          : (row.channel_name || `Channel ${channelOrUserId}`)
      }
    })

    return NextResponse.json(scopes)
  } catch (error) {
    console.error('Error fetching scopes:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
