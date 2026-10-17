import {
  ITelephoneProvider,
  OutboundCallOptions,
  VoiceResponsePayload,
} from './ITelephoneProvider';

export class SimulationProvider implements ITelephoneProvider {
  name = 'SIMULATION';

  async initiateOutboundCall(options: OutboundCallOptions): Promise<{
    callId: string;
    status: string;
    provider: string;
  }> {
    const callId = options.callId || `SIM-OUT-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    return {
      callId,
      status: 'INITIATED',
      provider: 'SIMULATION',
    };
  }

  generateVoiceResponse(payload: VoiceResponsePayload): any {
    return {
      provider: 'SIMULATION',
      speechText: payload.text,
      language: payload.language,
      dtmfOptions: payload.dtmfOptions || [],
      endCall: payload.endCall || false,
      timestamp: new Date().toISOString(),
    };
  }

  async transferToAgent(callId: string, agentPhoneNumber: string): Promise<{
    success: boolean;
    transferredTo: string;
  }> {
    return {
      success: true,
      transferredTo: agentPhoneNumber,
    };
  }

  async endCall(callId: string): Promise<boolean> {
    return true;
  }

  async getCallStatus(callId: string): Promise<{
    callId: string;
    status: string;
    durationSeconds?: number;
  }> {
    return {
      callId,
      status: 'COMPLETED',
      durationSeconds: 45,
    };
  }
}
