import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { supabaseAdmin } from '@/lib/supabase'
import { createSession } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const { username, password } = await req.json()

  if (!username || !password)
    return NextResponse.json({ error: 'Campos obrigatórios' }, { status: 400 })

  const db = supabaseAdmin()
  const { data: user, error } = await db
    .from('users')
    .select('id, username, display_name, color, password_hash')
    .eq('username', username.toLowerCase())
    .single()

  if (error || !user)
    return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 401 })

  const valid = await bcrypt.compare(password, user.password_hash)
  if (!valid)
    return NextResponse.json({ error: 'Senha incorreta' }, { status: 401 })

  await createSession({
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    color: user.color,
  })

  return NextResponse.json({ ok: true, user: { id: user.id, username: user.username, display_name: user.display_name, color: user.color } })
}
