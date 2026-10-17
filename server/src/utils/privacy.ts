import jwt from 'jsonwebtoken';
import { query } from '../config/db';

const JWT_SECRET = process.env.JWT_SECRET || 'workforce-dev-jwt-secret-key-super-secure-2026!';

/**
 * Masks phone numbers to protect worker/employer privacy before booking confirmation
 * e.g., '+919876543220' -> '+91 ••••• ••220'
 */
export function maskPhone(phone?: string | null): string {
  if (!phone) return '••••••••••';
  const clean = phone.replace(/[\s\-\(\)]/g, '');
  if (clean.length >= 4) {
    const lastDigits = clean.slice(-3);
    const prefix = clean.startsWith('+91') ? '+91 ' : (clean.startsWith('+') ? clean.slice(0, 3) + ' ' : '');
    return `${prefix}••••• ••${lastDigits}`;
  }
  return '••••••••••';
}

/**
 * Masks email addresses to protect user privacy
 * e.g., 'ramesh@gmail.com' -> 'r***@g••••.com'
 */
export function maskEmail(email?: string | null): string {
  if (!email || !email.includes('@')) return '••••@•••••.com';
  const [local, domain] = email.split('@');
  const maskedLocal = local.length > 2 ? `${local[0]}***${local[local.length - 1]}` : '***';
  const domainParts = domain.split('.');
  const domainName = domainParts[0];
  const domainExt = domainParts.slice(1).join('.');
  const maskedDomain = domainName.length > 1 ? `${domainName[0]}••••` : '••••';
  return `${maskedLocal}@${maskedDomain}.${domainExt || 'com'}`;
}

/**
 * Determines whether a viewer has permission to view a worker's full contact details
 */
export async function canAccessWorkerContact(
  workerId: string,
  viewerId?: string,
  viewerRole?: string
): Promise<boolean> {
  if (!viewerId) return false;
  if (viewerId === workerId) return true;
  if (viewerRole === 'ADMIN') return true;

  // An employer can view worker contact details ONLY if they have an active or confirmed booking together
  const bookingRes = await query(
    `SELECT id FROM bookings
     WHERE worker_id = $1 AND employer_id = $2 AND status IN ('CONFIRMED', 'ACTIVE', 'COMPLETED');`,
    [workerId, viewerId]
  );
  return (bookingRes.rowCount ?? 0) > 0;
}

/**
 * Determines whether a viewer has permission to view an employer's full contact details
 */
export async function canAccessEmployerContact(
  employerId: string,
  viewerId?: string,
  viewerRole?: string
): Promise<boolean> {
  if (!viewerId) return false;
  if (viewerId === employerId) return true;
  if (viewerRole === 'ADMIN') return true;

  // A worker can view employer contact details ONLY if they have a confirmed booking or pending offer
  const bookingRes = await query(
    `SELECT id FROM bookings
     WHERE employer_id = $1 AND worker_id = $2 AND status IN ('CONFIRMED', 'ACTIVE', 'COMPLETED');`,
    [employerId, viewerId]
  );
  if ((bookingRes.rowCount ?? 0) > 0) return true;

  const offerRes = await query(
    `SELECT id FROM job_offers
     WHERE employer_id = $1 AND worker_id = $2 AND status = 'PENDING';`,
    [employerId, viewerId]
  );
  return (offerRes.rowCount ?? 0) > 0;
}

/**
 * Extracts viewer information from auth header safely
 */
export function extractViewerFromToken(authHeader?: string): { id: string; role: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    return { id: decoded.id, role: decoded.role };
  } catch {
    return null;
  }
}
