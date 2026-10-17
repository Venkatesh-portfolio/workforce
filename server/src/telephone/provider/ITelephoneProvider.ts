export interface OutboundCallOptions {
  to: string;
  from?: string;
  callId?: string;
  workerId?: string;
  employerId?: string;
  jobId?: string;
  offerId?: string;
  language?: 'en' | 'te' | 'hi';
  callbackUrl?: string;
}

export interface InboundCallContext {
  callerNumber: string;
  callId: string;
  provider: string;
  timestamp: string;
  status: string;
}

export interface VoiceResponsePayload {
  text: string;
  language: 'en' | 'te' | 'hi';
  playAudioUrl?: string;
  dtmfOptions?: Array<{ key: string; label: string; action: string }>;
  endCall?: boolean;
}

export interface ITelephoneProvider {
  name: string;

  /**
   * Initiates an outbound telephone call to a destination number
   */
  initiateOutboundCall(options: OutboundCallOptions): Promise<{
    callId: string;
    status: string;
    provider: string;
  }>;

  /**
   * Formats a voice response and DTMF collection directive for the provider
   */
  generateVoiceResponse(payload: VoiceResponsePayload): any;

  /**
   * Transfers active call to human support agent
   */
  transferToAgent(callId: string, agentPhoneNumber: string): Promise<{
    success: boolean;
    transferredTo: string;
  }>;

  /**
   * Gracefully terminates an active call session
   */
  endCall(callId: string): Promise<boolean>;

  /**
   * Retrieves live status of a call
   */
  getCallStatus(callId: string): Promise<{
    callId: string;
    status: string;
    durationSeconds?: number;
  }>;
}
