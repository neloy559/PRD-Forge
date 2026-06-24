import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashPassword, signAccessToken, generateRefreshToken, hashToken, getRefreshTokenExpiry, extractClientInfo } from '@/lib/auth';
import { rateLimiter, RATE_LIMITS } from '@/lib/rate-limit';
import { cache } from '@/lib/cache';

export async function POST(request: NextRequest) {
  try {
    const { userAgent, ipAddress } = extractClientInfo(request);
    const rateResult = rateLimiter.check(
      `register:${ipAddress}`,
      RATE_LIMITS.AUTH_REGISTER.limit,
      RATE_LIMITS.AUTH_REGISTER.windowMs
    );

    if (!rateResult.allowed) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(Math.ceil((rateResult.retryAfterMs ?? 60000) / 1000)) },
        }
      );
    }

    const body = await request.json();
    const { email, password, name } = body;

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: 'Invalid email format.' }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
    }

    const existingUser = await db.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existingUser) {
      return NextResponse.json({ error: 'Email already registered.' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);

    const user = await db.user.create({
      data: {
        email: email.toLowerCase(),
        name: name || null,
        passwordHash,
      },
    });

    // Create default workspace
    const slug = `my-workspace-${user.id.slice(0, 8)}`;
    const workspace = await db.workspace.create({
      data: {
        name: 'My Workspace',
        slug,
        ownerId: user.id,
      },
    });

    await db.workspaceMember.create({
      data: {
        workspaceId: workspace.id,
        userId: user.id,
        role: 'owner',
      },
    });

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

    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
        workspace: {
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
        },
        accessToken,
      },
      { status: 201 }
    );

    response.cookies.set('refresh-token', rawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    return response;
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}