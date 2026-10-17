-- ==========================================================
-- WORKFORCE MIGRATION 003: PLATFORM UPGRADES & SOCIETAL IMPACT AI
-- Non-destructive, idempotent migration
-- ==========================================================

-- 1. Job table enhancements
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS closing_at TIMESTAMPTZ;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS additional_conditions TEXT;

-- 2. Work Agreements Table
CREATE TABLE IF NOT EXISTS work_agreements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES workers(user_id) ON DELETE CASCADE,
    employer_id UUID NOT NULL REFERENCES employers(user_id) ON DELETE CASCADE,
    agreed_wage NUMERIC(10, 2) NOT NULL,
    payment_frequency VARCHAR(20) NOT NULL DEFAULT 'DAILY',
    agreed_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    location_name VARCHAR(255),
    responsibilities TEXT,
    worker_confirmed BOOLEAN DEFAULT false,
    worker_confirmed_at TIMESTAMPTZ,
    employer_confirmed BOOLEAN DEFAULT true,
    employer_confirmed_at TIMESTAMPTZ DEFAULT NOW(),
    status VARCHAR(30) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED', 'MODIFIED')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_work_agreements_booking ON work_agreements(booking_id);
CREATE INDEX IF NOT EXISTS idx_work_agreements_worker ON work_agreements(worker_id);
CREATE INDEX IF NOT EXISTS idx_work_agreements_employer ON work_agreements(employer_id);

-- 3. Memberships Table
CREATE TABLE IF NOT EXISTS memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tier VARCHAR(30) NOT NULL DEFAULT 'FREE_WORKER' CHECK (tier IN ('FREE_WORKER', 'FREE_EMPLOYER', 'PRO_EMPLOYER')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'CANCELLED')),
    started_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    payment_reference VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships(user_id);

-- 4. AI Workflow Logs Table
CREATE TABLE IF NOT EXISTS ai_workflow_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id VARCHAR(100) NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    agent_role VARCHAR(50) NOT NULL,
    tool_name VARCHAR(100) NOT NULL,
    input_params JSONB DEFAULT '{}'::jsonb,
    output_result JSONB DEFAULT '{}'::jsonb,
    status VARCHAR(30) NOT NULL CHECK (status IN ('STARTED', 'COMPLETED', 'FAILED', 'AWAITING_APPROVAL', 'CANCELLED')),
    error_message TEXT,
    approval_required BOOLEAN DEFAULT false,
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_workflow_logs_workflow ON ai_workflow_logs(workflow_id);
CREATE INDEX IF NOT EXISTS idx_ai_workflow_logs_user ON ai_workflow_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_workflow_logs_created ON ai_workflow_logs(created_at DESC);
