// Auth helper for API routes — use this instead of middleware
// Avoids Edge Runtime issues with crypto/jose in middleware

import { verifyAccessToken, type AccessTokenPayload } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

export interface AuthContext {
  userId: string;
  role: string;
}

/**
 * Verify the Bearer token and return the authenticated user context.
 * Returns null if authentication fails.
 */
export async function requireAuth(request: NextRequest): Promise<AuthContext | null> {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) return null;

  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  return { userId: payload.sub, role: payload.role };
}

/**
 * Shorthand: returns 401 if auth fails, otherwise continues with context.
 */
export async function withAuth(
  request: NextRequest,
  handler: (ctx: AuthContext, request: NextRequest) => Promise<NextResponse>
): Promise<NextResponse> {
  const ctx = await requireAuth(request);
  if (!ctx) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  return handler(ctx, request);
}

// Re-export for convenience
export type { AccessTokenPayload };