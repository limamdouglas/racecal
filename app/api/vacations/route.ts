import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/auth'
import { logAction } from '@/lib/logger'

const db = () => supabaseAdmin()

export async function GET() {
  const { data, error } = await db()
    .from('vacations')
    .select('*, creator:users!created_by(display_name,color), updater:users!updated_by(display_name,color)')
    .eq('active', true)
    .order('start_date')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { title, who, start_date, end_date, destination, notes, color } = await req.json()
  if (!title || !who || !start_date || !end_date)
    return NextResponse.json({ error: 'Campos obrigatórios ausentes' }, { status: 400 })

  if (new Date(end_date) < new Date(start_date))
    return NextResponse.json({ error: 'Data fim deve ser após data início' }, { status: 400 })

  const { data, error } = await db()
    .from('vacations')
    .insert({
      title, who, start_date, end_date,
      destination: destination || null,
      notes: notes || null,
      color: color || '#c084fc',
      created_by: session.id, updated_by: session.id,
    })
    .select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await logAction('vacations', data.id, 'INSERT', null, data, session.id)
  return NextResponse.json(data, { status: 201 })
}
