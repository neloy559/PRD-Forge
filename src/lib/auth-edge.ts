// Edge-compatible auth utilities (JWT verification only — no Node.js crypto, no bcrypt)
// This file can be imported in Edge Runtime (middleware)

import { jwtVerify } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production-min-32-chars-long!!';
const JWT_ISSUER = 'prd-forge';
const secretKey = new TextEncoder().encode(JWT_SECRET);

export interface AccessTokenPayload {
  sub: string;      // userId
  workspaceId?: string;
  role: string;
  iat: number;
  exp: number;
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