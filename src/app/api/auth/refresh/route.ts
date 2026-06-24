import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { signAccessToken, generateRefreshToken, hashToken, getRefreshTokenExpiry, extractClientInfo } from '@/lib/auth';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { cache } from '@/lib/cache';

export async function POST(request: NextRequest) {
  try {
    const { userAgent, ipAddress } = extractClientInfo(request);
    const rawToken = request.cookies.get('refresh-token')?.value;

    if (!rawToken) {
      return NextResponse.json({ error: 'Refresh token not found.' }, { status: 401 });
    }

    const tokenHash = await hashToken(rawToken);

    // Look up the stored token
    const storedToken = await db.refreshToken.findUnique({ where: { tokenHash } });
    if (!storedToken) {
      clearRefreshCookie(NextResponse.json({ error: 'Invalid refresh token.' }, { status: 401 }));
      return NextResponse.json({ error: 'Invalid refresh token.' }, { status: 401 });
    }

    // TOKEN THEFT DETECTION: if this token was already revoked, revoke ALL user tokens
    if (storedToken.revokedAt) {
      await db.refreshToken.updateMany({
        where: {
          userId: storedToken.userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { revokedAt: new Date() },
      });
      // Also invalidate user cache
      cache.delete(`user:${storedToken.userId}`);
      const resp = NextResponse.json(
        { error: 'token_compromised', message: 'All sessions have been revoked. Please log in again.' },
        { status: 401 }
      );
      clearRefreshCookie(resp);
      return resp;
    }

    // Check expiration
    if (storedToken.expiresAt < new Date()) {
      const resp = NextResponse.json({ error: 'Refresh token expired.' }, { status: 401 });
      clearRefreshCookie(resp);
      return resp;
    }

    // Rate limit by user
    const rateResult = rateLimiter.check(
      `refresh:${storedToken.userId}`,
      RATE_LIMITS.AUTH_REFRESH.limit,
      RATE_LIMITS.AUTH_REFRESH.windowMs
    );
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Too many refresh attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) },
        }
      );
    }

    // Look up user
    const user = await db.user.findUnique({ where: { id: storedToken.userId } });
    if (!user) {
      const resp = NextResponse.json({ error: 'User not found.' }, { status: 401 });
      clearRefreshCookie(resp);
      return resp;
    }

    // TOKEN ROTATION: revoke current token and create new one
    const newRawToken = await generateRefreshToken();
    const newTokenHash = await hashToken(newRawToken);
    const newExpiresAt = getRefreshTokenExpiry();

    // Revoke old and create new in a transaction
    await db.$transaction([
      db.refreshToken.update({
        where: { id: storedToken.id },
        data: {
          revokedAt: new Date(),
          replacedByToken: newTokenHash,
        },
      }),
      db.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: newTokenHash,
          expiresAt: newExpiresAt,
          userAgent,
          ipAddress,
        },
      }),
    ]);

    // Issue new access token
    const accessToken = await signAccessToken({ sub: user.id, role: user.role });

    // Update cache
    cache.set(
      `user:${user.id}`,
      { id: user.id, email: user.email, name: user.name, role: user.role },
      5 * 60 * 1000,
      [`user:${user.id}`]
    );

    const response = NextResponse.json({ accessToken });

    response.cookies.set('refresh-token', newRawToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('Token refresh error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}

function clearRefreshCookie(response: NextResponse) {
  response.cookies.set('refresh-token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
}