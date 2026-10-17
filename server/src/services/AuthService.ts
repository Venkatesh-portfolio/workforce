import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, withTransaction } from '../config/db';
import { User, UserRole } from '../types';
import { AuditService } from './AuditService';

const JWT_SECRET = process.env.JWT_SECRET || 'workforce-dev-jwt-secret-key-super-secure-2026!';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AuthService {
  private static normalizeEmail(value: string): string {
    return value.trim().toLowerCase();
  }

  private static normalizePhone(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) return '';

    const digits = trimmed.replace(/\D/g, '');
    if (!digits) return trimmed;

    if (digits.length === 10) {
      return `+91${digits}`;
    }

    return `+${digits}`;
  }

  private static isEmailIdentifier(value: string): boolean {
    return EMAIL_PATTERN.test(value.trim());
  }

  private static getPhoneLookupVariants(value: string): string[] {
    const trimmed = value.trim();
    const digits = trimmed.replace(/\D/g, '');
    const variants = new Set<string>();

    if (trimmed) variants.add(trimmed);
    if (digits) {
      variants.add(digits);
      variants.add(`+${digits}`);
      if (digits.length === 10) variants.add(`+91${digits}`);
    }

    return [...variants].filter(Boolean);
  }

  private static maskIdentifier(value: string): string {
    const trimmed = value.trim();
    if (trimmed.includes('@')) {
      const [local, domain] = trimmed.split('@');
      const maskedLocal = local.length > 2 ? `${local[0]}***${local[local.length - 1]}` : '***';
      return `${maskedLocal}@${domain}`;
    }
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length >= 4) {
      return `••••••${digits.slice(-4)}`;
    }
    return '••••';
  }

  static async register(data: {
    email: string;
    phone: string;
    password: string;
    confirm_password?: string;
    confirmPassword?: string;
    role: UserRole;
    name?: string;
    business_name?: string;
    contact_name?: string;
    category?: string;
    description?: string;
    location_id?: string;
    preferred_wage?: number;
    experience_years?: number;
    languages?: string[];
  }): Promise<{ user: User; token: string }> {
    // Non-negotiable: Admin must NOT be freely selectable through public signup
    if (data.role === 'ADMIN') {
      throw new Error('ADMIN role cannot be selected via public registration.');
    }

    if (!['WORKER', 'EMPLOYER'].includes(data.role)) {
      throw new Error('Invalid user role specified.');
    }

    // Email validation & normalization
    if (!data.email || !this.isEmailIdentifier(data.email)) {
      throw new Error('Please provide a valid email address (e.g. name@gmail.com).');
    }

    // Phone validation
    const phoneNormalized = this.normalizePhone(data.phone);
    if (!phoneNormalized || phoneNormalized.length < 10) {
      throw new Error('Please provide a valid 10-digit mobile number.');
    }

    // Password validation
    if (!data.password || data.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    // Confirm password validation
    const confirmPass = data.confirm_password || data.confirmPassword;
    if (confirmPass !== undefined && data.password !== confirmPass) {
      throw new Error('Password and confirmation password do not match.');
    }

    // Role-specific validation
    if (data.role === 'WORKER' && !data.name?.trim()) {
      throw new Error('Full name is required for worker registration.');
    }
    if (data.role === 'EMPLOYER' && !data.business_name?.trim() && !data.contact_name?.trim() && !data.name?.trim()) {
      throw new Error('Business name or contact person name is required for employer registration.');
    }

    const emailNormalized = this.normalizeEmail(data.email);
    const phoneVariants = this.getPhoneLookupVariants(phoneNormalized);

    // Check unique email and phone
    const existing = await query(
      `SELECT id, email, phone FROM users WHERE LOWER(email) = $1 OR phone = ANY($2::text[])`,
      [emailNormalized, phoneVariants]
    );
    if (existing.rowCount && existing.rowCount > 0) {
      const match = existing.rows[0];
      if (match.email.toLowerCase() === emailNormalized) {
        throw new Error('An account with this email address already exists. Please log in.');
      }
      throw new Error('An account with this phone number already exists.');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    return await withTransaction(async (client) => {
      // 1. Insert user with timestamp and explicit PENDING verification
      const userRes = await client.query(
        `INSERT INTO users (email, phone, password_hash, role, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, 'ACTIVE', NOW(), NOW())
         RETURNING id, email, phone, role, status, created_at, updated_at;`,
        [emailNormalized, phoneNormalized, passwordHash, data.role]
      );
      const user: User = userRes.rows[0];

      // 2. Insert role-specific profile
      if (data.role === 'WORKER') {
        const workerName = data.name?.trim() || emailNormalized.split('@')[0];
        await client.query(
          `INSERT INTO workers (user_id, name, preferred_wage, experience_years, location_id, languages, availability_status, verification_status)
           VALUES ($1, $2, $3, $4, $5, $6, 'AVAILABLE', 'PENDING');`,
          [
            user.id,
            workerName,
            data.preferred_wage || 500,
            data.experience_years || 0,
            data.location_id || null,
            data.languages || ['English'],
          ]
        );

        // 3. Insert baseline Free Worker Membership
        await client.query(
          `INSERT INTO memberships (user_id, tier, status)
           VALUES ($1, 'FREE_WORKER', 'ACTIVE')
           ON CONFLICT DO NOTHING;`,
          [user.id]
        );
      } else if (data.role === 'EMPLOYER') {
        const businessName = data.business_name?.trim() || 'Individual Employer';
        const contactName = data.contact_name?.trim() || data.name?.trim() || emailNormalized.split('@')[0];
        const category = data.category?.trim() || 'General';
        await client.query(
          `INSERT INTO employers (user_id, business_name, contact_name, category, description, location_id, verification_status)
           VALUES ($1, $2, $3, $4, $5, $6, 'PENDING');`,
          [user.id, businessName, contactName, category, data.description || null, data.location_id || null]
        );

        // 3. Insert baseline Free Employer Membership
        await client.query(
          `INSERT INTO memberships (user_id, tier, status)
           VALUES ($1, 'FREE_EMPLOYER', 'ACTIVE')
           ON CONFLICT DO NOTHING;`,
          [user.id]
        );
      }

      // 4. Audit log (Never log passwords)
      await AuditService.log('USER_REGISTERED', user.id, user.id, {
        role: user.role,
        email: emailNormalized,
        phone_masked: this.maskIdentifier(phoneNormalized),
      });

      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN } as any
      );

      return { user, token };
    });
  }

  static async login(
    identifier: string,
    password: string
  ): Promise<{ user: User; profile: any; token: string }> {
    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      throw new Error('Email/phone and password are required.');
    }

    const isEmail = this.isEmailIdentifier(trimmedIdentifier);

    let res;
    if (isEmail) {
      const email = this.normalizeEmail(trimmedIdentifier);
      res = await query(`SELECT * FROM users WHERE LOWER(email) = $1;`, [email]);
    } else {
      const phoneVariants = this.getPhoneLookupVariants(trimmedIdentifier);
      res = await query(`SELECT * FROM users WHERE phone = ANY($1::text[]);`, [phoneVariants]);
    }

    if (res.rowCount === 0) {
      // Audit failed login attempt safely
      await AuditService.log('LOGIN_FAILED', null, null, {
        identifier_masked: this.maskIdentifier(trimmedIdentifier),
        reason: 'USER_NOT_FOUND',
      }).catch(() => {});
      throw new Error('Invalid email/phone or password.');
    }

    const userRow = res.rows[0];
    if (userRow.status === 'SUSPENDED') {
      await AuditService.log('LOGIN_FAILED', userRow.id, userRow.id, {
        reason: 'ACCOUNT_SUSPENDED',
      }).catch(() => {});
      throw new Error('Your account is suspended. Please contact platform administrators.');
    }

    const match = await bcrypt.compare(password, userRow.password_hash);
    if (!match) {
      // Audit failed login attempt safely
      await AuditService.log('LOGIN_FAILED', userRow.id, userRow.id, {
        reason: 'INVALID_CREDENTIALS',
      }).catch(() => {});
      throw new Error('Invalid email/phone or password.');
    }

    // Update last_login
    await query(`UPDATE users SET last_login = NOW() WHERE id = $1;`, [userRow.id]);

    // Audit successful login
    await AuditService.log('LOGIN_SUCCESS', userRow.id, userRow.id, {
      role: userRow.role,
    }).catch(() => {});

    let profile: any = null;
    if (userRow.role === 'WORKER') {
      const wRes = await query(
        `SELECT w.*, l.name as location_name
         FROM workers w
         LEFT JOIN locations l ON w.location_id = l.id
         WHERE w.user_id = $1;`,
        [userRow.id]
      );
      if (wRes.rowCount && wRes.rowCount > 0) {
        const skillsRes = await query(
          `SELECT s.id, s.name, ws.proficiency_level
           FROM worker_skills ws
           JOIN skills s ON ws.skill_id = s.id
           WHERE ws.worker_id = $1;`,
          [userRow.id]
        );
        profile = { ...wRes.rows[0], skills: skillsRes.rows };
      }
    } else if (userRow.role === 'EMPLOYER') {
      const eRes = await query(
        `SELECT e.*, l.name as location_name
         FROM employers e
         LEFT JOIN locations l ON e.location_id = l.id
         WHERE e.user_id = $1;`,
        [userRow.id]
      );
      if (eRes.rowCount && eRes.rowCount > 0) {
        profile = eRes.rows[0];
      }
    }

    const user: User = {
      id: userRow.id,
      email: userRow.email,
      phone: userRow.phone,
      role: userRow.role,
      status: userRow.status,
      created_at: userRow.created_at,
      updated_at: userRow.updated_at,
      last_login: userRow.last_login,
    };

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN } as any
    );

    return { user, profile, token };
  }

  static async getMe(userId: string) {
    const uRes = await query(
      `SELECT id, email, phone, role, status, created_at, updated_at, last_login
       FROM users WHERE id = $1;`,
      [userId]
    );

    if (uRes.rowCount === 0) {
      throw new Error('User not found.');
    }

    const user: User = uRes.rows[0];
    let profile: any = null;

    if (user.role === 'WORKER') {
      const wRes = await query(
        `SELECT w.*, l.name as location_name
         FROM workers w
         LEFT JOIN locations l ON w.location_id = l.id
         WHERE w.user_id = $1;`,
        [userId]
      );
      if (wRes.rowCount && wRes.rowCount > 0) {
        const skillsRes = await query(
          `SELECT s.id, s.name, ws.proficiency_level
           FROM worker_skills ws
           JOIN skills s ON ws.skill_id = s.id
           WHERE ws.worker_id = $1;`,
          [userId]
        );
        profile = { ...wRes.rows[0], skills: skillsRes.rows };
      }
    } else if (user.role === 'EMPLOYER') {
      const eRes = await query(
        `SELECT e.*, l.name as location_name
         FROM employers e
         LEFT JOIN locations l ON e.location_id = l.id
         WHERE e.user_id = $1;`,
        [userId]
      );
      if (eRes.rowCount && eRes.rowCount > 0) {
        profile = eRes.rows[0];
      }
    }

    return { user, profile };
  }
}
