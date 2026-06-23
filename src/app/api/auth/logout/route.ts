import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashToken } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const rawToken = request.cookies.get('refresh-token')?.value;

    if (!rawToken) {
      return NextResponse.json({ success: true });
    }

    const tokenHash = await hashToken(rawToken);

    await db.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    const response = NextResponse.json({ success: true });

    response.cookies.set('refresh-token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}