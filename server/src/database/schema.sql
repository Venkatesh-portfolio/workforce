-- ==========================================================
-- WORKFORCE DATABASE SCHEMA (PostgreSQL 18+)
-- Source of truth with UUIDs, constraints, and audit logging
-- ==========================================================

-- Enable pgcrypto for UUID generation if needed
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(30) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('WORKER', 'EMPLOYER', 'ADMIN')),
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login TIMESTAMPTZ
);

-- 2. LOCATIONS TABLE
CREATE TABLE IF NOT EXISTS locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    latitude NUMERIC(10, 6) NOT NULL,
    longitude NUMERIC(10, 6) NOT NULL,
    region VARCHAR(100) NOT NULL
);

-- 3. WORKERS TABLE
CREATE TABLE IF NOT EXISTS workers (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    photo_url TEXT,
    preferred_wage NUMERIC(10, 2) NOT NULL DEFAULT 500.00,
    wage_type VARCHAR(20) NOT NULL DEFAULT 'DAILY' CHECK (wage_type IN ('DAILY', 'HOURLY')),
    experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
    availability_status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (availability_status IN ('AVAILABLE', 'WORKING', 'UNAVAILABLE', 'OFFLINE')),
    verification_status VARCHAR(30) NOT NULL DEFAULT 'NOT_VERIFIED' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED', 'NOT_VERIFIED')),
    cancellation_count INTEGER NOT NULL DEFAULT 0,
    languages TEXT[] DEFAULT ARRAY['English'],
    work_type VARCHAR(30) DEFAULT 'DAILY_WAGE' CHECK (work_type IN ('FULL_TIME', 'PART_TIME', 'DAILY_WAGE')),
    voice_enabled BOOLEAN DEFAULT true,
    voice_job_alerts BOOLEAN DEFAULT true,
    callback_enabled BOOLEAN DEFAULT true,
    voice_pin VARCHAR(10) DEFAULT '1234',
    preferred_call_window_start TIME DEFAULT '07:00:00',
    preferred_call_window_end TIME DEFAULT '20:00:00',
    consent_status VARCHAR(20) DEFAULT 'OPTED_IN',
    consent_timestamp TIMESTAMPTZ DEFAULT NOW(),
    last_call_at TIMESTAMPTZ
);

-- 4. EMPLOYERS TABLE
CREATE TABLE IF NOT EXISTS employers (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    business_name VARCHAR(255) NOT NULL,
    contact_name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
    verification_status VARCHAR(30) NOT NULL DEFAULT 'NOT_VERIFIED' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED', 'NOT_VERIFIED')),
    cancellation_count INTEGER NOT NULL DEFAULT 0
);

-- 5. SKILLS TABLE
CREATE TABLE IF NOT EXISTS skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    category VARCHAR(100) NOT NULL
);

-- 6. WORKER_SKILLS JUNCTION TABLE
CREATE TABLE IF NOT EXISTS worker_skills (
    worker_id UUID REFERENCES workers(user_id) ON DELETE CASCADE,
    skill_id UUID REFERENCES skills(id) ON DELETE CASCADE,
    proficiency_level VARCHAR(20) DEFAULT 'INTERMEDIATE' CHECK (proficiency_level IN ('BEGINNER', 'INTERMEDIATE', 'EXPERT')),
    PRIMARY KEY (worker_id, skill_id)
);

-- 7. JOBS TABLE
CREATE TABLE IF NOT EXISTS jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employer_id UUID NOT NULL REFERENCES employers(user_id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
    workers_needed INTEGER NOT NULL CHECK (workers_needed > 0),
    workers_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (workers_confirmed >= 0 AND workers_confirmed <= workers_needed),
    date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    wage NUMERIC(10, 2) NOT NULL CHECK (wage >= 0),
    payment_frequency VARCHAR(20) NOT NULL DEFAULT 'DAILY' CHECK (payment_frequency IN ('DAILY', 'HOURLY', 'TOTAL')),
    min_experience INTEGER NOT NULL DEFAULT 0 CHECK (min_experience >= 0),
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('DRAFT', 'OPEN', 'PARTIALLY_FILLED', 'FILLED', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'EXPIRED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. JOB_REQUIREMENTS JUNCTION TABLE
CREATE TABLE IF NOT EXISTS job_requirements (
    job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
    skill_id UUID REFERENCES skills(id) ON DELETE CASCADE,
    PRIMARY KEY (job_id, skill_id)
);

-- 9. AVAILABILITY TABLE
CREATE TABLE IF NOT EXISTS availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL REFERENCES workers(user_id) ON DELETE CASCADE,
    date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'BOOKED', 'UNAVAILABLE'))
);

-- 10. MATCHES TABLE (Scores & Algorithm Breakdown)
CREATE TABLE IF NOT EXISTS matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES workers(user_id) ON DELETE CASCADE,
    skill_score NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    location_score NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    availability_score NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    wage_score NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    experience_score NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    total_score NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    match_reasons JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (job_id, worker_id)
);

-- 11. JOB_OFFERS TABLE
CREATE TABLE IF NOT EXISTS job_offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES workers(user_id) ON DELETE CASCADE,
    employer_id UUID NOT NULL REFERENCES employers(user_id) ON DELETE CASCADE,
    wage NUMERIC(10, 2) NOT NULL,
    date DATE NOT NULL,
    time TIME NOT NULL,
    expiry TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELLED')),
    message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. BOOKINGS TABLE
CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES workers(user_id) ON DELETE CASCADE,
    employer_id UUID NOT NULL REFERENCES employers(user_id) ON DELETE CASCADE,
    offer_id UUID REFERENCES job_offers(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'ACTIVE', 'COMPLETED', 'CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

-- 13. PAYMENTS TABLE
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    employer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED')),
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reference VARCHAR(100) NOT NULL,
    method VARCHAR(50) NOT NULL DEFAULT 'DEMO_UPI'
);

-- 14. RATINGS TABLE
CREATE TABLE IF NOT EXISTS ratings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rater_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ratee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK (score >= 1 AND score <= 5),
    feedback TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (rater_id, ratee_id, booking_id)
);

-- 15. DISPUTES TABLE
CREATE TABLE IF NOT EXISTS disputes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL CHECK (category IN ('PAYMENT_ISSUE', 'WORKER_DID_NOT_ARRIVE', 'EMPLOYER_CANCELLED', 'JOB_MISMATCH', 'SAFETY_CONCERN', 'OTHER')),
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'CLOSED')),
    resolution TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- 16. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    message TEXT NOT NULL,
    related_id UUID,
    read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. WORK_HISTORY TABLE
CREATE TABLE IF NOT EXISTS work_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL REFERENCES workers(user_id) ON DELETE CASCADE,
    employer_id UUID NOT NULL REFERENCES employers(user_id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'CANCELLED'))
);

-- 18. WORKER_DOCUMENTS TABLE
CREATE TABLE IF NOT EXISTS worker_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL REFERENCES workers(user_id) ON DELETE CASCADE,
    doc_type VARCHAR(50) NOT NULL,
    url TEXT NOT NULL,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED'))
);

-- 19. IVR_SESSIONS TABLE
CREATE TABLE IF NOT EXISTS ivr_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL REFERENCES workers(user_id) ON DELETE CASCADE,
    session_code VARCHAR(50),
    action VARCHAR(50) NOT NULL,
    result VARCHAR(50) NOT NULL,
    transcript JSONB DEFAULT '[]'::jsonb,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. AUDIT_LOGS TABLE
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(50) NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    affected_id UUID,
    changes JSONB DEFAULT '{}'::jsonb,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. TELEPHONE_CALLS TABLE
CREATE TABLE IF NOT EXISTS telephone_calls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID REFERENCES workers(user_id) ON DELETE SET NULL,
    employer_id UUID REFERENCES employers(user_id) ON DELETE SET NULL,
    job_id UUID REFERENCES jobs(id) ON DELETE SET NULL,
    offer_id UUID REFERENCES job_offers(id) ON DELETE SET NULL,
    call_direction VARCHAR(20) NOT NULL CHECK (call_direction IN ('INBOUND', 'OUTBOUND', 'CALLBACK')),
    provider VARCHAR(50) NOT NULL DEFAULT 'SIMULATION',
    provider_call_id VARCHAR(100),
    caller_number_masked VARCHAR(30),
    destination_number_masked VARCHAR(30),
    status VARCHAR(30) NOT NULL DEFAULT 'INITIATED' CHECK (status IN ('INITIATED', 'RINGING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER')),
    language VARCHAR(10) NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'te', 'hi')),
    current_state VARCHAR(50) NOT NULL DEFAULT 'IDLE',
    last_dtmf VARCHAR(10),
    started_at TIMESTAMPTZ DEFAULT NOW(),
    answered_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    duration_seconds INTEGER DEFAULT 0,
    transcript JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDEXES FOR HIGH-PERFORMANCE QUERYING
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_location ON jobs(location_id);
CREATE INDEX IF NOT EXISTS idx_matches_job ON matches(job_id);
CREATE INDEX IF NOT EXISTS idx_matches_worker ON matches(worker_id);
CREATE INDEX IF NOT EXISTS idx_matches_total ON matches(total_score DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_worker ON bookings(worker_id);
CREATE INDEX IF NOT EXISTS idx_bookings_employer ON bookings(employer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_job_offers_worker ON job_offers(worker_id);
CREATE INDEX IF NOT EXISTS idx_job_offers_status ON job_offers(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_event ON audit_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_telephone_calls_worker ON telephone_calls(worker_id);
CREATE INDEX IF NOT EXISTS idx_telephone_calls_status ON telephone_calls(status);
CREATE INDEX IF NOT EXISTS idx_telephone_calls_created ON telephone_calls(created_at DESC);

