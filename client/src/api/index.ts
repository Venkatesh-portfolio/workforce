const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

let authToken: string | null = null;
type AuthTokenListener = (token: string | null) => void;
const authTokenListeners = new Set<AuthTokenListener>();

export function getAuthToken(): string | null {
  return authToken;
}

export function setAuthToken(token: string | null): void {
  if (authToken === token) return;
  authToken = token;
  authTokenListeners.forEach((listener) => listener(token));
}

export function subscribeAuthToken(listener: AuthTokenListener): () => void{
  authTokenListeners.add(listener);
  return () => {
    authTokenListeners.delete(listener);
  };
}

let refreshInFlight: Promise<boolean> | null = null;

/** Rotates the refresh token (HttpOnly cookie). Single-flight so parallel 401s don't trigger reuse detection. */
export function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(async (r) => {
        if (!r.ok) {
          setAuthToken(null);
          return false;
        }

        const data: unknown = await r.json();
        if (
          typeof data !== 'object' ||
          data === null ||
          !('token' in data) ||
          typeof data.token !== 'string'
        ) {
          setAuthToken(null);
          return false;
        }

        setAuthToken(data.token);
        return true;
      })
      .catch(() => {
        setAuthToken(null);
        return false;
      })
      .finally(() => {
        setTimeout(() => (refreshInFlight = null), 0);
      });
  }
  return refreshInFlight;
}

async function request<T>(endpoint: string, options: RequestInit = {}, retried = false): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && !retried && !endpoint.startsWith('/auth/')) {
    if (await refreshSession()) return request<T>(endpoint, options, true);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `HTTP error ${response.status}`);
  }

  return data as T;
}

export const api = {
  // Auth
  register: (body: any) => request<any>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: any) => request<any>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => request<any>('/auth/me'),
  logout: () => request<any>('/auth/logout', { method: 'POST' }),
  logoutAll: () => request<any>('/auth/logout-all', { method: 'POST' }),
  requestOtp: (phone: string) => request<any>('/auth/otp/request', { method: 'POST', body: JSON.stringify({ phone }) }),
  verifyOtp: (challengeId: string, code: string) =>
    request<any>('/auth/otp/verify', { method: 'POST', body: JSON.stringify({ challengeId, code }) }),
  requestPasswordReset: (phone: string) => request<any>('/auth/password/reset-request', { method: 'POST', body: JSON.stringify({ phone }) }),
  resetPassword: (body: { challengeId: string; code: string; newPassword: string }) =>
    request<any>('/auth/password/reset', { method: 'POST', body: JSON.stringify(body) }),
  requestPinReset: (phone: string) => request<any>('/auth/pin/reset-request', { method: 'POST', body: JSON.stringify({ phone }) }),
  resetPin: (body: { challengeId: string; code: string; newPin: string }) =>
    request<any>('/auth/pin/reset', { method: 'POST', body: JSON.stringify(body) }),
  getSessions: () => request<any[]>('/auth/sessions'),
  revokeSession: (id: string) => request<any>(`/auth/sessions/${id}`, { method: 'DELETE' }),
  requestAccountDeletion: (reason: string) =>
    request<any>('/auth/account/deletion-request', { method: 'POST', body: JSON.stringify({ reason }) }),
  getAccountDeletion: () => request<any>('/auth/account/deletion-request'),

  // Preferences & consent
  getNotificationPrefs: () => request<any>('/preferences/notifications'),
  updateNotificationPrefs: (body: any) => request<any>('/preferences/notifications', { method: 'PUT', body: JSON.stringify(body) }),

  // Dispatch & attendance
  getLiveOffers: () => request<any[]>('/dispatch/my-live-offers'),
  dispatchJob: (jobId: string) => request<any>(`/dispatch/jobs/${jobId}`, { method: 'POST' }),
  getDispatchStatus: (jobId: string) => request<any>(`/dispatch/jobs/${jobId}`),
  attendance: (bookingId: string, event: 'check-in' | 'check-out' | 'confirm-complete') =>
    request<any>(`/attendance/bookings/${bookingId}/${event}`, { method: 'POST' }),
  cancelBooking: (bookingId: string, reason: string) =>
    request<any>(`/attendance/bookings/${bookingId}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
  generateJobDescription: (body: any) => request<any>('/jobs/generate-description', { method: 'POST', body: JSON.stringify(body) }),

  // Support
  createTicket: (body: any) => request<any>('/support/tickets', { method: 'POST', body: JSON.stringify(body) }),
  getTickets: (status?: string) => request<any[]>(`/support/tickets${status ? `?status=${status}` : ''}`),
  getTicket: (id: string) => request<any>(`/support/tickets/${id}`),
  replyTicket: (id: string, message: string) =>
    request<any>(`/support/tickets/${id}/messages`, { method: 'POST', body: JSON.stringify({ message }) }),
  setTicketStatus: (id: string, status: string) =>
    request<any>(`/support/tickets/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),

  // Super Admin
  getSuperOverview: () => request<any>('/superadmin/overview'),
  getSuperOperations: () => request<any>('/superadmin/operations'),
  getSuperAnalytics: (period: string) => request<any>(`/superadmin/analytics?period=${period}`),
  getSuperSettings: () => request<any>('/superadmin/settings'),
  updateSuperSetting: (key: string, value: any) =>
    request<any>(`/superadmin/settings/${key}`, { method: 'PUT', body: JSON.stringify({ value }) }),

  // Meta
  getSkills: () => request<any[]>('/meta/skills'),
  getLocations: () => request<any[]>('/meta/locations'),

  // Worker
  getWorkers: (params: Record<string, any> = {}) => {
    const q = new URLSearchParams(params).toString();
    return request<any[]>(`/workers?${q}`);
  },
  getWorkerProfile: (id: string) => request<any>(`/workers/${id}`),
  updateWorkerProfile: (body: any) => request<any>('/workers/me', { method: 'PUT', body: JSON.stringify(body) }),
  updateAvailability: (status: string) =>
    request<any>('/workers/me/availability', { method: 'PUT', body: JSON.stringify({ status }) }),

  // Employer
  getEmployerProfile: (id: string) => request<any>(`/employers/${id}`),
  updateEmployerProfile: (body: any) => request<any>('/employers/me', { method: 'PUT', body: JSON.stringify(body) }),

  // Jobs
  getJobs: (params: Record<string, any> = {}) => {
    const q = new URLSearchParams(params).toString();
    return request<any[]>(`/jobs?${q}`);
  },
  getMyJobs: () => request<any[]>('/jobs/my-jobs'),
  getJobById: (id: string) => request<any>(`/jobs/${id}`),
  createJob: (body: any) => request<any>('/jobs', { method: 'POST', body: JSON.stringify(body) }),
  updateJob: (id: string, body: any) => request<any>(`/jobs/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  parseNLJob: (prompt: string) => request<any>('/jobs/parse-nl', { method: 'POST', body: JSON.stringify({ prompt }) }),
  cancelJob: (id: string) => request<any>(`/jobs/${id}/cancel`, { method: 'POST' }),

  // AI Conversational Assistant & Workflows
  chatWithAI: (body: { message: string; language?: string; contextState?: any }) =>
    request<any>('/ai/assistant/chat', { method: 'POST', body: JSON.stringify(body) }),
  getAIWorkflowLogs: () => request<any[]>('/ai/workflows'),

  // Work Agreements
  getWorkAgreement: (bookingId: string) => request<any>(`/agreements/booking/${bookingId}`),
  acknowledgeAgreement: (id: string) => request<any>(`/agreements/${id}/acknowledge`, { method: 'POST' }),

  // Cancellation Recovery
  getRecoveryReplacements: (bookingId: string) => request<any>(`/recovery/${bookingId}/replacements`),
  dispatchReplacements: (bookingId: string, workerIds: string[]) =>
    request<any>(`/recovery/${bookingId}/dispatch`, { method: 'POST', body: JSON.stringify({ workerIds }) }),

  // Memberships
  getMembership: () => request<any>('/memberships/me'),
  createMembershipOrder: () => request<any>('/memberships/create-order', { method: 'POST' }),
  verifyMembershipPayment: (body: { orderId: string; paymentReference: string }) =>
    request<any>('/memberships/verify-payment', { method: 'POST', body: JSON.stringify(body) }),

  // Matches
  getJobMatches: (jobId: string) => request<any[]>(`/matches/job/${jobId}`),
  getWorkerMatches: () => request<any[]>('/matches/worker/my-matches'),

  // Offers
  sendOffer: (body: any) => request<any>('/offers/send', { method: 'POST', body: JSON.stringify(body) }),
  acceptOffer: (id: string) => request<any>(`/offers/${id}/accept`, { method: 'POST' }),
  rejectOffer: (id: string) => request<any>(`/offers/${id}/reject`, { method: 'POST' }),
  getWorkerOffers: () => request<any[]>('/offers/worker'),
  getEmployerOffers: () => request<any[]>('/offers/employer'),

  // Bookings
  getWorkerBookings: () => request<any[]>('/bookings/worker'),
  getEmployerBookings: () => request<any[]>('/bookings/employer'),
  startBooking: (id: string) => request<any>(`/bookings/${id}/start`, { method: 'POST' }),
  completeBooking: (id: string) => request<any>(`/bookings/${id}/complete`, { method: 'POST' }),

  // Payments
  getPayments: () => request<any[]>('/payments'),
  confirmPayment: (id: string) => request<any>(`/payments/${id}/confirm`, { method: 'POST' }),

  // Ratings
  submitRating: (body: any) => request<any>('/ratings', { method: 'POST', body: JSON.stringify(body) }),
  getUserRatings: (userId: string) => request<any>(`/ratings/user/${userId}`),

  // Trust
  getTrustProfile: (userId?: string) => request<any>(userId ? `/trust/user/${userId}` : '/trust/me'),

  // Disputes
  createDispute: (body: any) => request<any>('/disputes', { method: 'POST', body: JSON.stringify(body) }),
  getDisputes: () => request<any[]>('/disputes'),
  resolveDispute: (id: string, body: any) => request<any>(`/disputes/${id}/resolve`, { method: 'POST', body: JSON.stringify(body) }),

  // Notifications
  getNotifications: (unreadOnly = false) => request<any[]>(`/notifications?unread=${unreadOnly}`),
  markNotificationRead: (id: string) => request<any>(`/notifications/${id}/read`, { method: 'PUT' }),
  markAllNotificationsRead: () => request<any>('/notifications/read-all', { method: 'PUT' }),

  // IVR & Telephone
  getIVRPrompt: (lang: string) => request<any>(`/ivr/prompt?lang=${lang}`),
  sendIVRKeypad: (body: any) => request<any>('/ivr/keypad', { method: 'POST', body: JSON.stringify(body) }),

  // Telephone / Voice Access Simulation
  simulateIncomingCall: (body: { callerNumber: string; language?: string }) =>
    request<any>('/telephone/simulate/incoming', { method: 'POST', body: JSON.stringify(body) }),
  simulateDtmf: (body: { callId: string; key: string; language?: string }) =>
    request<any>('/telephone/simulate/dtmf', { method: 'POST', body: JSON.stringify(body) }),
  simulateKeypad: (body: { callId: string; key: string; language?: string }) =>
    request<any>('/telephone/simulate/dtmf', { method: 'POST', body: JSON.stringify(body) }),
  callWorker: (body: { offerId?: string; workerId?: string; jobId?: string; language?: string }) =>
    request<any>('/telephone/call-worker', { method: 'POST', body: JSON.stringify(body) }),
  getTelephoneWorkers: () => request<{ workers: any[] }>('/telephone/workers'),
  getWorkerVoiceSettings: () => request<{ settings: any }>('/telephone/worker/settings'),
  updateWorkerVoiceSettings: (body: any) =>
    request<any>('/telephone/worker/settings', { method: 'PUT', body: JSON.stringify(body) }),
  getWorkerVoiceHistory: () => request<{ history: any[] }>('/telephone/worker/history'),
  getTelephoneMetrics: () => request<any>('/telephone/admin/metrics'),
  getTelephoneProviderStatus: () => request<{ provider: string; mode: 'SIMULATION' | 'REAL'; configured: boolean; virtualNumber?: string }>('/telephone/status'),

  // Admin
  getAdminMetrics: () => request<any>('/admin/metrics'),
  getAdminUsers: (params: Record<string, any> = {}) => {
    const q = new URLSearchParams(params).toString();
    return request<any[]>(`/admin/users?${q}`);
  },
  updateUserStatus: (id: string, status: string) =>
    request<any>(`/admin/users/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
  getPendingVerifications: () => request<any[]>('/admin/pending-verifications'),
  verifyUser: (id: string, status: 'VERIFIED' | 'REJECTED') =>
    request<any>(`/admin/verify/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }),
  getAuditLogs: (params: Record<string, any> = {}) => {
    const q = new URLSearchParams(params).toString();
    return request<any[]>(`/admin/audit-logs?${q}`);
  },
};
