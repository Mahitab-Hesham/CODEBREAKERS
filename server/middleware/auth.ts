import { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const JWT_SECRET = process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
  ? process.env.JWT_SECRET.trim()
  : (() => {
      console.error('[FATAL] JWT_SECRET environment variable is missing or too short. Please set a stable JWT_SECRET in .env');
      process.exit(1);
    })();

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    email: string;
  };
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : req.cookies?.token;

  if (!token) {
    res.status(401).json({ error: 'Authentication required. No token provided.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; email: string };
    if (!decoded?.userId || !UUID_REGEX.test(decoded.userId)) {
      res.status(401).json({ error: 'Invalid session identity. Please sign in again.' });
      return;
    }
    req.user = decoded;
    next();
  } catch (err: any) {
    const errName = err?.name;
    if (errName === 'TokenExpiredError' || errName === 'JsonWebTokenError' || errName === 'NotBeforeError') {
      res.status(401).json({ error: 'Token expired or invalid. Please sign in again.' });
      return;
    }
    res.status(401).json({ error: 'Authentication failed.' });
  }
}

export function extractOptionalUserId(req: Request): string | null {
  const authHeader = req.headers.authorization;
  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : undefined;

  if (!token) return null;

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId?: string };
    if (decoded?.userId && UUID_REGEX.test(decoded.userId)) {
      return decoded.userId;
    }
  } catch {
    // Invalid/expired token falls back to anonymous guest bucket
  }
  return null;
}

export function signToken(userId: string, email: string): string {
  return jwt.sign({ userId, email }, JWT_SECRET, { expiresIn: '7d' });
}
