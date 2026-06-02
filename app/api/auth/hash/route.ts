import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'

// GET /api/auth/hash?pw=suasenha
// Usado APENAS no setup inicial para gerar os hashes dos usuários
// Remova ou proteja esta rota após o setup
export async function GET(req: NextRequest) {
  const pw = req.nextUrl.searchParams.get('pw')
  if (!pw) return NextResponse.json({ error: 'Passe ?pw=suasenha' }, { status: 400 })
  const hash = await bcrypt.hash(pw, 12)
  return NextResponse.json({ hash })
}
