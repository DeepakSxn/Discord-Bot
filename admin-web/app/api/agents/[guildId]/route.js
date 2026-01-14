import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { checkAdminPassword } from '@/lib/auth'

export async function GET(request, { params }) {
  try {
    const password = request.headers.get('x-admin-password')
    if (!checkAdminPassword(password)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { guildId } = params

    const { data, error } = await supabaseAdmin
      .from('agent_configs')
      .select('*')
      .eq('guild_id', guildId)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Not found' }, { status: 404 })
      }
      throw error
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error fetching agent:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PUT(request, { params }) {
  try {
    const password = request.headers.get('x-admin-password')
    if (!checkAdminPassword(password)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { guildId } = params
    const body = await request.json()
    const { name, system_prompt, rag_enabled } = body

    if (!system_prompt) {
      return NextResponse.json(
        { error: 'system_prompt is required' },
        { status: 400 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from('agent_configs')
      .update({
        name: name || null,
        system_prompt: String(system_prompt),
        rag_enabled: rag_enabled !== false,
        updated_at: new Date().toISOString(),
      })
      .eq('guild_id', guildId)
      .select()
      .single()

    if (error) {
      throw error
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error updating agent:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
