import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/auth'
import { logAction } from '@/lib/logger'

const db = () => supabaseAdmin()

// PATCH /api/events/[id]
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { data: old } = await db().from('events').select().eq('id', params.id).single()
  if (!old) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 })

  const body = await req.json()
  const update = {
    ...body,
    time: body.time || null,
    distance: body.distance || null,
    location: body.location || null,
    goal: body.goal || null,
    notes: body.notes || null,
    updated_by: session.id,
  }

  const { data, error } = await db()
    .from('events')
    .update(update)
    .eq('id', params.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await logAction('events', params.id, 'UPDATE', old, data, session.id)
  return NextResponse.json(data)
}

// DELETE /api/events/[id] — soft delete
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { data: old } = await db().from('events').select().eq('id', params.id).single()
  if (!old) return NextResponse.json({ error: 'Evento não encontrado' }, { status: 404 })

  const { error } = await db()
    .from('events')
    .update({ active: false, updated_by: session.id })
    .eq('id', params.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await logAction('events', params.id, 'DELETE', old, null, session.id)
  return NextResponse.json({ ok: true })
}
