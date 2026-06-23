import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyPassword, signAccessToken, generateRefreshToken, hashToken, getRefreshTokenExpiry, extractClientInfo } from '@/lib/auth';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { cache } from '@/lib/cache';

export async function POST(request: NextRequest) {
  try {
    const { userAgent, ipAddress } = extractClientInfo(request);
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const rateKey = `login:${ipAddress}:${email.toLowerCase()}`;
    const rateResult = rateLimiter.check(rateKey, RATE_LIMITS.AUTH_LOGIN.limit, RATE_LIMITS.AUTH_LOGIN.windowMs);
    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) },
        }
      );
    }

    const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    // Issue tokens
    const accessToken = await signAccessToken({ sub: user.id, role: user.role });
    const rawRefreshToken = await generateRefreshToken();
    const refreshTokenHash = await hashToken(rawRefreshToken);
    const expiresAt = getRefreshTokenExpiry();

    await db.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        expiresAt,
        userAgent,
        ipAddress,
      },
    });

    // Cache user data
    cache.set(
      `user:${user.id}`,
      { id: user.id, email: user.email, name: user.name, role: user.role },
      5 * 60 * 1000,
      [`user:${user.id}`]
    );

    // Get user's workspace
    const userWorkspace = await db.workspace.findFirst({
      where: { ownerId: user.id },
      select: { id: true, name: true, slug: true },
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
      workspace: userWorkspace || null,
      accessToken,
    });

    response.cookies.set('refresh-token', rawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}