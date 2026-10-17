import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { query } from '../config/db';
import { UserRole, UserStatus } from '../types';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    phone: string;
    role: UserRole;
    status: UserStatus;
  };
}

const JWT_SECRET = process.env.JWT_SECRET || 'workforce-dev-jwt-secret-key-super-secure-2026!';

export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      id: string;
      email: string;
      role: UserRole;
    };

    // Re-verify in DB to prevent stale permissions or suspended users
    const userRes = await query(
      'SELECT id, email, phone, role, status FROM users WHERE id = $1',
      [decoded.id]
    );

    if (userRes.rowCount === 0) {
      res.status(401).json({ error: 'User account not found.' });
      return;
    }

    const user = userRes.rows[0];
    if (user.status === 'SUSPENDED') {
      res.status(403).json({ error: 'Your account has been suspended. Please contact support.' });
      return;
    }

    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access forbidden. Requires role: ${roles.join(' or ')} (Current: ${req.user.role}).`,
      });
      return;
    }

    next();
  };
}
