import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/auth'
import { logAction } from '@/lib/logger'

const db = () => supabaseAdmin()

// GET /api/events — lista todos eventos ativos com categoria
export async function GET() {
  const { data, error } = await db()
    .from('events')
    .select(`*, category:categories(id,name,slug,icon,color), creator:users!created_by(display_name,color), updater:users!updated_by(display_name,color)`)
    .eq('active', true)
    .order('date', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

// POST /api/events — cria evento (requer auth)
export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const body = await req.json()
  const { name, date, time, who, category_id, distance, location, goal, notes, highlight } = body

  if (!name || !date || !who || !category_id)
    return NextResponse.json({ error: 'Campos obrigatórios ausentes' }, { status: 400 })

  const { data, error } = await db()
    .from('events')
    .insert({
      name, date, time: time || null, who, category_id,
      distance: distance || null, location: location || null,
      goal: goal || null, notes: notes || null,
      highlight: highlight || false,
      created_by: session.id, updated_by: session.id,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await logAction('events', data.id, 'INSERT', null, data, session.id)
  return NextResponse.json(data, { status: 201 })
}
