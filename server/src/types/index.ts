export type UserRole = 'WORKER' | 'EMPLOYER' | 'ADMIN' | 'SUPER_ADMIN' | 'RECRUITMENT_PARTNER';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';

export interface User {
  id: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  updated_at: string;
  last_login?: string;
}

export type AvailabilityStatus = 'AVAILABLE' | 'WORKING' | 'UNAVAILABLE' | 'OFFLINE';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'NOT_VERIFIED';
export type WageType = 'DAILY' | 'HOURLY';
export type WorkType = 'FULL_TIME' | 'PART_TIME' | 'DAILY_WAGE';

export interface WorkerProfile {
  user_id: string;
  name: string;
  photo_url?: string;
  preferred_wage: number;
  wage_type: WageType;
  experience_years: number;
  location_id?: string;
  location_name?: string;
  availability_status: AvailabilityStatus;
  verification_status: VerificationStatus;
  cancellation_count: number;
  languages: string[];
  work_type: WorkType;
  skills?: Array<{ id: string; name: string; proficiency_level: string }>;
}

export interface EmployerProfile {
  user_id: string;
  business_name: string;
  contact_name: string;
  category: string;
  description?: string;
  location_id?: string;
  location_name?: string;
  verification_status: VerificationStatus;
  cancellation_count: number;
}

export type JobStatus =
  | 'DRAFT'
  | 'OPEN'
  | 'PARTIALLY_FILLED'
  | 'FILLED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export type PaymentFrequency = 'DAILY' | 'HOURLY' | 'TOTAL';

export interface Job {
  id: string;
  employer_id: string;
  employer_name?: string;
  title: string;
  category: string;
  description?: string;
  location_id?: string;
  location_name?: string;
  workers_needed: number;
  workers_confirmed: number;
  date: string;
  start_time: string;
  end_time: string;
  wage: number;
  payment_frequency: PaymentFrequency;
  min_experience: number;
  status: JobStatus;
  closing_at?: string;
  additional_conditions?: string;
  created_at: string;
  updated_at: string;
  required_skills?: Array<{ id: string; name: string }>;
}

export interface WorkAgreement {
  id: string;
  booking_id: string;
  job_id: string;
  job_title?: string;
  worker_id: string;
  worker_name?: string;
  employer_id: string;
  employer_name?: string;
  agreed_wage: number;
  payment_frequency: PaymentFrequency;
  agreed_date: string;
  start_time: string;
  end_time: string;
  location_name?: string;
  responsibilities?: string;
  worker_confirmed: boolean;
  worker_confirmed_at?: string;
  employer_confirmed: boolean;
  employer_confirmed_at?: string;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'MODIFIED';
  created_at: string;
  updated_at: string;
}

export type MembershipTier = 'FREE_WORKER' | 'FREE_EMPLOYER' | 'PRO_EMPLOYER';

export interface Membership {
  id: string;
  user_id: string;
  tier: MembershipTier;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  started_at: string;
  expires_at?: string;
  payment_reference?: string;
  created_at: string;
  updated_at: string;
}

export interface AIWorkflowLog {
  id: string;
  workflow_id: string;
  user_id?: string;
  agent_role: string;
  tool_name: string;
  input_params: any;
  output_result: any;
  status: 'STARTED' | 'COMPLETED' | 'FAILED' | 'AWAITING_APPROVAL' | 'CANCELLED';
  error_message?: string;
  approval_required: boolean;
  approved_by?: string;
  approved_at?: string;
  created_at: string;
}

export interface MatchResult {
  job_id: string;
  worker_id: string;
  worker_name?: string;
  worker_photo?: string;
  total_score: number;
  skill_score: number;
  location_score: number;
  availability_score: number;
  wage_score: number;
  experience_score: number;
  match_reasons: {
    skills: string;
    location: string;
    availability: string;
    wage: string;
    experience: string;
  };
}

export type OfferStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';

export interface JobOffer {
  id: string;
  job_id: string;
  job_title?: string;
  worker_id: string;
  worker_name?: string;
  employer_id: string;
  employer_name?: string;
  wage: number;
  date: string;
  time: string;
  expiry: string;
  status: OfferStatus;
  message?: string;
  created_at: string;
}

export type BookingStatus = 'CONFIRMED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface Booking {
  id: string;
  job_id: string;
  job_title?: string;
  worker_id: string;
  worker_name?: string;
  employer_id: string;
  employer_name?: string;
  offer_id?: string;
  status: BookingStatus;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  wage?: number;
}

export type PaymentStatus = 'PENDING' | 'COMPLETED';

export interface Payment {
  id: string;
  payer_id: string;
  worker_id: string;
  employer_id: string;
  booking_id: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  timestamp: string;
  reference: string;
  method: string;
  is_demo?: boolean;
}

export interface Rating {
  id: string;
  rater_id: string;
  rater_name?: string;
  ratee_id: string;
  booking_id: string;
  score: number;
  feedback?: string;
  created_at: string;
}

export type DisputeCategory =
  | 'PAYMENT_ISSUE'
  | 'WORKER_DID_NOT_ARRIVE'
  | 'EMPLOYER_CANCELLED'
  | 'JOB_MISMATCH'
  | 'SAFETY_CONCERN'
  | 'OTHER';

export type DisputeStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'CLOSED';

export interface Dispute {
  id: string;
  creator_id: string;
  creator_name?: string;
  booking_id: string;
  category: DisputeCategory;
  description: string;
  status: DisputeStatus;
  resolution?: string;
  created_at: string;
  resolved_at?: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  message: string;
  related_id?: string;
  read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  event_type: string;
  user_id?: string;
  affected_id?: string;
  changes: any;
  timestamp: string;
}

export type CallDirection = 'INBOUND' | 'OUTBOUND' | 'CALLBACK';
export type CallStatus =
  | 'INITIATED'
  | 'RINGING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'FAILED'
  | 'BUSY'
  | 'NO_ANSWER';
export type TelephoneLanguage = 'en' | 'te' | 'hi';

export interface TelephoneCall {
  id: string;
  worker_id?: string;
  employer_id?: string;
  job_id?: string;
  offer_id?: string;
  call_direction: CallDirection;
  provider: string;
  provider_call_id?: string;
  caller_number_masked?: string;
  destination_number_masked?: string;
  status: CallStatus;
  language: TelephoneLanguage;
  current_state: string;
  last_dtmf?: string;
  started_at?: string;
  answered_at?: string;
  ended_at?: string;
  duration_seconds: number;
  transcript: any[];
  created_at: string;
  updated_at: string;
}

export interface WorkerVoicePreferences {
  voice_enabled: boolean;
  voice_job_alerts: boolean;
  callback_enabled: boolean;
  voice_pin: string;
  preferred_call_window_start: string;
  preferred_call_window_end: string;
  consent_status: string;
  consent_timestamp: string;
  last_call_at?: string;
}

