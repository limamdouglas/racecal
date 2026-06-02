import { NextResponse } from 'next/server'
import { destroySession, getSession } from '@/lib/auth'

// GET /api/auth/me — retorna sessão atual
export async function GET() {
  const session = await getSession()
  if (!session) return NextResponse.json({ user: null }, { status: 401 })
  return NextResponse.json({ user: session })
}

// DELETE /api/auth/me — logout
export async function DELETE() {
  await destroySession()
  return NextResponse.json({ ok: true })
}
