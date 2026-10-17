-- ==========================================================
-- WORKFORCE MIGRATION 002: REAL TELEPHONE ENHANCEMENTS
-- Idempotent, safe enhancements for Exotel integration
-- ==========================================================

-- 1. Add booking_id reference to telephone_calls if not present
ALTER TABLE telephone_calls
ADD COLUMN IF NOT EXISTS booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL;

-- 2. Add recording_url if not present
ALTER TABLE telephone_calls
ADD COLUMN IF NOT EXISTS recording_url TEXT;

-- 3. Add indexes for high-performance webhook lookups
CREATE INDEX IF NOT EXISTS idx_telephone_calls_provider_call_id
ON telephone_calls(provider_call_id);

CREATE INDEX IF NOT EXISTS idx_telephone_calls_booking_id
ON telephone_calls(booking_id);
