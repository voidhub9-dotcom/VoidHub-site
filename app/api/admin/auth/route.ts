import { isAdminKey, sameSite, sessionResponse, adminRequest } from '@/lib/admin-auth'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// Server-side password check. The single source of truth is the
// ADMIN_PASSWORD environment variable (set in Vercel / .env.local).
export async function POST(request: NextRequest) {
  try {
    if (!sameSite(request)) return new Response(null, {status:403})
    const { password, remember } = await request.json()
    if (typeof password === 'string' && password.length > 0 && isAdminKey(password) && !password.startsWith('vh1.')) {
      return sessionResponse(remember === true)
    }
    return NextResponse.json({ ok: false, error: 'Invalid password' }, { status: 401 })
  } catch {
    return NextResponse.json({ ok: false, error: 'Bad request' }, { status: 400 })
  }
}

export function GET(request: Request) {
  const ok = adminRequest(request)
  return Response.json({ok}, { status:ok ? 200 : 401, headers:{'Cache-Control':'no-store'} })
}
export function DELETE(request: Request) {
  return sameSite(request) ? sessionResponse(false,true) : new Response(null,{status:403})
}
