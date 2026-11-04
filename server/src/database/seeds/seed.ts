import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { Pool } from 'pg';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'workforce_db',
});

async function seed() {
  console.log('[Seed] Starting database seeding...');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Locations
    console.log('[Seed] Inserting locations...');
    const locationsData = [
      { name: 'Hyderabad', lat: 17.385044, lng: 78.486671, region: 'Telangana' },
      { name: 'Karimnagar', lat: 18.438555, lng: 79.128838, region: 'Telangana' },
      { name: 'Nizamabad', lat: 18.672523, lng: 78.094055, region: 'Telangana' },
      { name: 'Warangal', lat: 17.968901, lng: 79.594055, region: 'Telangana' },
      { name: 'Khammam', lat: 17.247253, lng: 80.151443, region: 'Telangana' },
    ];

    const locationMap = new Map<string, string>();
    for (const loc of locationsData) {
      const res = await client.query(
        `INSERT INTO locations (name, latitude, longitude, region)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (name) DO UPDATE SET latitude = $2, longitude = $3, region = $4
         RETURNING id, name;`,
        [loc.name, loc.lat, loc.lng, loc.region]
      );
      locationMap.set(loc.name, res.rows[0].id);
    }

    // 2. Skills
    console.log('[Seed] Inserting skills...');
    const skillsData = [
      { name: 'Construction', category: 'Civil & Building' },
      { name: 'Plumbing', category: 'Facility & Maintenance' },
      { name: 'Electrical', category: 'Facility & Maintenance' },
      { name: 'Carpentry', category: 'Woodwork' },
      { name: 'Painting', category: 'Civil & Building' },
      { name: 'Domestic Help', category: 'Household' },
      { name: 'Cooking', category: 'Household & Hospitality' },
      { name: 'Cleaning', category: 'Household & Commercial' },
      { name: 'Gardening', category: 'Landscaping' },
      { name: 'Farm Labor', category: 'Agriculture' },
      { name: 'Retail Sales', category: 'Commercial' },
      { name: 'Delivery', category: 'Logistics' },
    ];

    const skillMap = new Map<string, string>();
    for (const s of skillsData) {
      const res = await client.query(
        `INSERT INTO skills (name, category)
         VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET category = $2
         RETURNING id, name;`,
        [s.name, s.category]
      );
      skillMap.set(s.name, res.rows[0].id);
    }

    // 3. Demo Admin Account
    console.log('[Seed] Inserting admin user...');
    const adminPasswordHash = await bcrypt.hash('AdminPass123!', 10);
    const adminRes = await client.query(
      `INSERT INTO users (email, phone, password_hash, role, status)
       VALUES ($1, $2, $3, 'ADMIN', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET password_hash = $3, status = 'ACTIVE'
       RETURNING id;`,
      ['admin@workforce.local', '+919876543210', adminPasswordHash]
    );
    const adminId = adminRes.rows[0].id;

    // Audit log for admin creation
    await client.query(
      `INSERT INTO audit_logs (event_type, user_id, affected_id, changes)
       VALUES ('USER_REGISTERED', $1, $1, $2);`,
      [adminId, JSON.stringify({ role: 'ADMIN', email: 'admin@workforce.local' })]
    );

    // 3b. Demo Super Admin (founder) account — development/staging only
    const superHash = await bcrypt.hash('FounderPass123!', 10);
    await client.query(
      `INSERT INTO users (email, phone, password_hash, role, status)
       VALUES ($1, $2, $3, 'SUPER_ADMIN', 'ACTIVE')
       ON CONFLICT (email) DO UPDATE SET password_hash = $3, role = 'SUPER_ADMIN', status = 'ACTIVE';`,
      ['founder@workforce.local', '+919876543200', superHash]
    );

    // 4. Employers
    console.log('[Seed] Inserting employers...');
    const employersData = [
      {
        email: 'employer@workforce.local',
        phone: '+919876543211',
        password: 'EmployerPass123!',
        business_name: 'ABC Construction',
        contact_name: 'Ramesh Reddy',
        category: 'Construction & Civil',
        description: 'Leading residential and commercial builder in Telangana.',
        location: 'Karimnagar',
      },
      {
        email: 'farm@workforce.local',
        phone: '+919876543212',
        password: 'EmployerPass123!',
        business_name: 'Local Farm',
        contact_name: 'Venkat Rao',
        category: 'Agriculture',
        description: 'Organic farming and seasonal crops producer.',
        location: 'Warangal',
      },
      {
        email: 'homeservices@workforce.local',
        phone: '+919876543213',
        password: 'EmployerPass123!',
        business_name: 'City Home Services',
        contact_name: 'Priya Sharma',
        category: 'Facility Management',
        description: 'Providing trusted domestic helpers, cooks, and cleaners.',
        location: 'Hyderabad',
      },
      {
        email: 'retail@workforce.local',
        phone: '+919876543214',
        password: 'EmployerPass123!',
        business_name: 'Retail Business',
        contact_name: 'Mahesh Gupta',
        category: 'Retail & Commercial',
        description: 'Multi-brand retail supermarket chain.',
        location: 'Nizamabad',
      },
      {
        email: 'events@workforce.local',
        phone: '+919876543215',
        password: 'EmployerPass123!',
        business_name: 'Event Services',
        contact_name: 'Sunita Reddy',
        category: 'Events & Hospitality',
        description: 'Wedding and corporate event setup and operations.',
        location: 'Hyderabad',
      },
    ];

    const employerMap = new Map<string, string>();
    for (const emp of employersData) {
      const passHash = await bcrypt.hash(emp.password, 10);
      const uRes = await client.query(
        `INSERT INTO users (email, phone, password_hash, role, status)
         VALUES ($1, $2, $3, 'EMPLOYER', 'ACTIVE')
         ON CONFLICT (email) DO UPDATE SET password_hash = $3, status = 'ACTIVE'
         RETURNING id;`,
        [emp.email, emp.phone, passHash]
      );
      const userId = uRes.rows[0].id;
      employerMap.set(emp.business_name, userId);

      await client.query(
        `INSERT INTO employers (user_id, business_name, contact_name, category, description, location_id, verification_status)
         VALUES ($1, $2, $3, $4, $5, $6, 'VERIFIED')
         ON CONFLICT (user_id) DO UPDATE SET
           business_name = $2, contact_name = $3, category = $4, description = $5, location_id = $6, verification_status = 'VERIFIED';`,
        [userId, emp.business_name, emp.contact_name, emp.category, emp.description, locationMap.get(emp.location)]
      );

      await client.query(
        `INSERT INTO audit_logs (event_type, user_id, affected_id, changes)
         VALUES ('USER_REGISTERED', $1, $1, $2);`,
        [userId, JSON.stringify({ role: 'EMPLOYER', business: emp.business_name })]
      );
    }

    // 5. Workers
    console.log('[Seed] Inserting realistic workers...');
    const workersData = [
      {
        email: 'worker@workforce.local',
        phone: '+919876543220',
        password: 'WorkerPass123!',
        name: 'Ramesh Kumar',
        skill: 'Construction',
        location: 'Karimnagar',
        wage: 600,
        exp: 5,
        languages: ['Telugu', 'Hindi'],
        work_type: 'DAILY_WAGE',
      },
      {
        email: 'suresh@workforce.local',
        phone: '+919876543221',
        password: 'WorkerPass123!',
        name: 'Suresh',
        skill: 'Plumbing',
        location: 'Hyderabad',
        wage: 700,
        exp: 3,
        languages: ['Telugu', 'English'],
        work_type: 'DAILY_WAGE',
      },
      {
        email: 'anitha@workforce.local',
        phone: '+919876543222',
        password: 'WorkerPass123!',
        name: 'Anitha',
        skill: 'Domestic Help',
        location: 'Hyderabad',
        wage: 400,
        exp: 2,
        languages: ['Telugu', 'Hindi'],
        work_type: 'DAILY_WAGE',
      },
      {
        email: 'lakshmi@workforce.local',
        phone: '+919876543223',
        password: 'WorkerPass123!',
        name: 'Lakshmi',
        skill: 'Farm Labor',
        location: 'Warangal',
        wage: 500,
        exp: 8,
        languages: ['Telugu'],
        work_type: 'DAILY_WAGE',
      },
      {
        email: 'rajesh@workforce.local',
        phone: '+919876543224',
        password: 'WorkerPass123!',
        name: 'Rajesh',
        skill: 'Electrical',
        location: 'Hyderabad',
        wage: 900,
        exp: 6,
        languages: ['Telugu', 'Hindi', 'English'],
        work_type: 'DAILY_WAGE',
      },
      {
        email: 'imran@workforce.local',
        phone: '+919876543225',
        password: 'WorkerPass123!',
        name: 'Imran',
        skill: 'Construction',
        location: 'Karimnagar',
        wage: 650,
        exp: 4,
        languages: ['Telugu', 'Hindi', 'Urdu'],
        work_type: 'DAILY_WAGE',
      },
    ];

    const workerMap = new Map<string, string>();
    for (const w of workersData) {
      const passHash = await bcrypt.hash(w.password, 10);
      const uRes = await client.query(
        `INSERT INTO users (email, phone, password_hash, role, status)
         VALUES ($1, $2, $3, 'WORKER', 'ACTIVE')
         ON CONFLICT (email) DO UPDATE SET password_hash = $3, status = 'ACTIVE'
         RETURNING id;`,
        [w.email, w.phone, passHash]
      );
      const userId = uRes.rows[0].id;
      workerMap.set(w.name, userId);

      await client.query(
        `INSERT INTO workers (user_id, name, preferred_wage, wage_type, experience_years, location_id, availability_status, verification_status, languages, work_type)
         VALUES ($1, $2, $3, 'DAILY', $4, $5, 'AVAILABLE', 'VERIFIED', $6, $7)
         ON CONFLICT (user_id) DO UPDATE SET
           name = $2, preferred_wage = $3, experience_years = $4, location_id = $5, availability_status = 'AVAILABLE', verification_status = 'VERIFIED';`,
        [userId, w.name, w.wage, w.exp, locationMap.get(w.location), w.languages, w.work_type]
      );

      // Assign skill
      const skillId = skillMap.get(w.skill);
      if (skillId) {
        await client.query(
          `INSERT INTO worker_skills (worker_id, skill_id, proficiency_level)
           VALUES ($1, $2, 'EXPERT')
           ON CONFLICT (worker_id, skill_id) DO NOTHING;`,
          [userId, skillId]
        );
      }

      await client.query(
        `INSERT INTO audit_logs (event_type, user_id, affected_id, changes)
         VALUES ('USER_REGISTERED', $1, $1, $2);`,
        [userId, JSON.stringify({ role: 'WORKER', name: w.name, skill: w.skill })]
      );
    }

    // 6. Realistic Jobs
    console.log('[Seed] Inserting realistic jobs...');
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateStr = tomorrow.toISOString().split('T')[0];

    const jobsData = [
      {
        employer_name: 'ABC Construction',
        title: 'Construction Helpers Needed',
        category: 'Construction',
        description: 'Need skilled helpers for concrete mixing, brick carrying, and site cleanup.',
        location: 'Karimnagar',
        workers_needed: 3,
        date: dateStr,
        start_time: '08:00:00',
        end_time: '17:00:00',
        wage: 800,
        payment_frequency: 'DAILY',
        min_experience: 1,
        skill: 'Construction',
      },
      {
        employer_name: 'City Home Services',
        title: 'Urgent Commercial Electrician',
        category: 'Electrical',
        description: 'Complete rewiring and distribution board setup for office space.',
        location: 'Hyderabad',
        workers_needed: 2,
        date: dateStr,
        start_time: '09:00:00',
        end_time: '18:00:00',
        wage: 950,
        payment_frequency: 'DAILY',
        min_experience: 3,
        skill: 'Electrical',
      },
      {
        employer_name: 'City Home Services',
        title: 'House Cleaning & Cooking Assistant',
        category: 'Domestic Help',
        description: 'Full house deep cleaning and South Indian meal preparation.',
        location: 'Hyderabad',
        workers_needed: 1,
        date: dateStr,
        start_time: '07:30:00',
        end_time: '15:30:00',
        wage: 450,
        payment_frequency: 'DAILY',
        min_experience: 1,
        skill: 'Domestic Help',
      },
      {
        employer_name: 'Local Farm',
        title: 'Seasonal Harvest Workers',
        category: 'Farm Labor',
        description: 'Cotton picking and crop loading into transport trucks.',
        location: 'Warangal',
        workers_needed: 5,
        date: dateStr,
        start_time: '06:30:00',
        end_time: '14:30:00',
        wage: 550,
        payment_frequency: 'DAILY',
        min_experience: 0,
        skill: 'Farm Labor',
      },
    ];

    for (const j of jobsData) {
      const empId = employerMap.get(j.employer_name);
      const locId = locationMap.get(j.location);
      if (!empId || !locId) continue;
      // Idempotent: skip if this demo job already exists for the employer
      const exists = await client.query('SELECT 1 FROM jobs WHERE employer_id = $1 AND title = $2 LIMIT 1;', [empId, j.title]);
      if (exists.rowCount) continue;

      const jobRes = await client.query(
        `INSERT INTO jobs (employer_id, title, category, description, location_id, workers_needed, workers_confirmed, date, start_time, end_time, wage, payment_frequency, min_experience, status)
         VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9, $10, $11, $12, 'OPEN')
         RETURNING id;`,
        [empId, j.title, j.category, j.description, locId, j.workers_needed, j.date, j.start_time, j.end_time, j.wage, j.payment_frequency, j.min_experience]
      );
      const jobId = jobRes.rows[0].id;

      const skillId = skillMap.get(j.skill);
      if (skillId) {
        await client.query(
          `INSERT INTO job_requirements (job_id, skill_id)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING;`,
          [jobId, skillId]
        );
      }

      await client.query(
        `INSERT INTO audit_logs (event_type, user_id, affected_id, changes)
         VALUES ('JOB_CREATED', $1, $2, $3);`,
        [empId, jobId, JSON.stringify({ title: j.title, workers_needed: j.workers_needed, wage: j.wage })]
      );
    }

    await client.query('COMMIT');
    console.log('[Seed] Database seeding completed successfully!');
  } catch (err: any) {
    await client.query('ROLLBACK');
    console.error('[Seed] Error seeding database:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

if (process.env.NODE_ENV === 'production') {
  console.error('[Seed] Refusing to seed demo accounts in production.');
  process.exit(1);
}
seed().catch(() => process.exit(1));
