import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';

// ─── Config ─────────────────────────────────────────────────────
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production-min-32-chars-long!!';
const JWT_ISSUER = 'prd-forge';
const ACCESS_TOKEN_TTL = 15 * 60 * 1000; // 15 minutes
const REFRESH_TOKEN_TTL = 30 * 24 * 60 * 60 * 1000; // 30 days
const BCRYPT_COST = 12;

// ─── Password ───────────────────────────────────────────────────
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ─── Access Token (JWT, RS256-style with HS256 for SQLite env) ─
export interface AccessTokenPayload {
  sub: string;      // userId
  workspaceId?: string;
  role: string;
  iat: number;
  exp: number;
}

const secretKey = new TextEncoder().encode(JWT_SECRET);

export async function signAccessToken(payload: Omit<AccessTokenPayload, 'iat' | 'exp'>): Promise<string> {
  const now = Date.now();
  return new SignJWT({ ...payload, iat: Math.floor(now / 1000) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setIssuer(JWT_ISSUER)
    .setExpirationTime(new Date(now + ACCESS_TOKEN_TTL))
    .sign(secretKey);
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey, {
      issuer: JWT_ISSUER,
    });
    return payload as unknown as AccessTokenPayload;
  } catch {
    return null;
  }
}

// ─── Refresh Token (opaque, hashed) ─────────────────────────────
export async function generateRefreshToken(): Promise<string> {
  const { randomBytes } = await import('crypto');
  return randomBytes(48).toString('hex');
}

export async function hashToken(token: string): Promise<string> {
  const { createHash } = await import('crypto');
  return createHash('sha256').update(token).digest('hex');
}

export function getRefreshTokenExpiry(): Date {
  return new Date(Date.now() + REFRESH_TOKEN_TTL);
}

// ─── Extract user info from request ─────────────────────────────
export function extractClientInfo(request: Request): { userAgent: string; ipAddress: string } {
  const userAgent = request.headers.get('user-agent') || 'unknown';
  const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                    request.headers.get('x-real-ip') || 
                    '127.0.0.1';
  return { userAgent, ipAddress };
}