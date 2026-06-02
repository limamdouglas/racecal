import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/auth'
import { logAction } from '@/lib/logger'

const db = () => supabaseAdmin()

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { data: old } = await db().from('vacations').select().eq('id', params.id).single()
  if (!old) return NextResponse.json({ error: 'Férias não encontradas' }, { status: 404 })

  const body = await req.json()
  const { data, error } = await db()
    .from('vacations')
    .update({ ...body, updated_by: session.id })
    .eq('id', params.id).select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await logAction('vacations', params.id, 'UPDATE', old, data, session.id)
  return NextResponse.json(data)
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { data: old } = await db().from('vacations').select().eq('id', params.id).single()
  const { error } = await db()
    .from('vacations')
    .update({ active: false, updated_by: session.id })
    .eq('id', params.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await logAction('vacations', params.id, 'DELETE', old, null, session.id)
  return NextResponse.json({ ok: true })
}
