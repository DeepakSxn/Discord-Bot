import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { checkAdminPassword } from '@/lib/auth'

export async function GET(request) {
  try {
    const password = request.headers.get('x-admin-password')
    if (!checkAdminPassword(password)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data, error } = await supabaseAdmin
      .from('agent_configs')
      .select('*')
      .order('updated_at', { ascending: false })

    if (error) {
      throw error
    }

    return NextResponse.json(data || [])
  } catch (error) {
    console.error('Error fetching agents:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const password = request.headers.get('x-admin-password')
    if (!checkAdminPassword(password)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { guild_id, name, system_prompt, rag_enabled } = body

    if (!guild_id || !system_prompt) {
      return NextResponse.json(
        { error: 'guild_id and system_prompt are required' },
        { status: 400 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from('agent_configs')
      .insert({
        guild_id: String(guild_id),
        name: name || null,
        system_prompt: String(system_prompt),
        rag_enabled: rag_enabled !== false,
      })
      .select()
      .single()

    if (error) {
      throw error
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Error creating agent:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
