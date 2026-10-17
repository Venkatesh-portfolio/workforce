-- ==========================================================
-- WORKFORCE MIGRATION 001: TELEPHONE TABLES & WORKER VOICE PREFERENCES
-- Safe, idempotent, non-destructive migration
-- ==========================================================

-- 1. Create telephone_calls table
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

CREATE INDEX IF NOT EXISTS idx_telephone_calls_worker ON telephone_calls(worker_id);
CREATE INDEX IF NOT EXISTS idx_telephone_calls_status ON telephone_calls(status);
CREATE INDEX IF NOT EXISTS idx_telephone_calls_created ON telephone_calls(created_at DESC);

-- 2. Add Worker Voice Preferences (if not already present)
ALTER TABLE workers ADD COLUMN IF NOT EXISTS voice_enabled BOOLEAN DEFAULT true;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS voice_job_alerts BOOLEAN DEFAULT true;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS callback_enabled BOOLEAN DEFAULT true;
ALTER TABLE workers ADD COLUMN IF NOT EXISTS voice_pin VARCHAR(10) DEFAULT '1234';
ALTER TABLE workers ADD COLUMN IF NOT EXISTS preferred_call_window_start TIME DEFAULT '07:00:00';
ALTER TABLE workers ADD COLUMN IF NOT EXISTS preferred_call_window_end TIME DEFAULT '20:00:00';
ALTER TABLE workers ADD COLUMN IF NOT EXISTS consent_status VARCHAR(20) DEFAULT 'OPTED_IN';
ALTER TABLE workers ADD COLUMN IF NOT EXISTS consent_timestamp TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE workers ADD COLUMN IF NOT EXISTS last_call_at TIMESTAMPTZ;
