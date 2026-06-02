import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getSession } from '@/lib/auth'
import { logAction } from '@/lib/logger'

const db = () => supabaseAdmin()

export async function GET() {
  const { data, error } = await db()
    .from('categories')
    .select('*, creator:users!created_by(display_name)')
    .eq('active', true)
    .order('name')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { name, slug, icon, color } = await req.json()
  if (!name || !slug) return NextResponse.json({ error: 'name e slug são obrigatórios' }, { status: 400 })

  const { data, error } = await db()
    .from('categories')
    .insert({ name, slug: slug.toLowerCase(), icon: icon || '📌', color: color || '#64748b', created_by: session.id })
    .select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await logAction('categories', data.id, 'INSERT', null, data, session.id)
  return NextResponse.json(data, { status: 201 })
}
