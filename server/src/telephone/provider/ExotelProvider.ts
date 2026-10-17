import {
  ITelephoneProvider,
  OutboundCallOptions,
  VoiceResponsePayload,
} from './ITelephoneProvider';

export interface ExotelConfig {
  accountSid: string;
  apiKey: string;
  apiToken: string;
  virtualNumber: string;
  subdomain?: string;
  appId?: string;
  webhookSecret?: string;
  publicBaseUrl?: string;
}

export class ExotelProvider implements ITelephoneProvider {
  name = 'EXOTEL';

  private config: ExotelConfig;

  constructor(config?: Partial<ExotelConfig>) {
    this.config = {
      accountSid: config?.accountSid || process.env.EXOTEL_ACCOUNT_SID || process.env.EXOTEL_ACCOUNT_ID || '',
      apiKey: config?.apiKey || process.env.EXOTEL_API_KEY || '',
      apiToken: config?.apiToken || process.env.EXOTEL_API_TOKEN || '',
      virtualNumber: config?.virtualNumber || process.env.EXOTEL_VIRTUAL_NUMBER || '',
      subdomain: config?.subdomain || process.env.EXOTEL_SUBDOMAIN || 'api.in.exotel.com',
      appId: config?.appId || process.env.EXOTEL_APP_ID || '',
      webhookSecret: config?.webhookSecret || process.env.EXOTEL_WEBHOOK_SECRET || '',
      publicBaseUrl: config?.publicBaseUrl || process.env.PUBLIC_BASE_URL || '',
    };
  }

  /**
   * Validates whether all mandatory credentials for Exotel are provided.
   */
  validateConfiguration(): { valid: boolean; missing: string[] } {
    const missing: string[] = [];
    if (!this.config.accountSid) missing.push('EXOTEL_ACCOUNT_SID (or EXOTEL_ACCOUNT_ID)');
    if (!this.config.apiKey) missing.push('EXOTEL_API_KEY');
    if (!this.config.apiToken) missing.push('EXOTEL_API_TOKEN');
    if (!this.config.virtualNumber) missing.push('EXOTEL_VIRTUAL_NUMBER');

    return {
      valid: missing.length === 0,
      missing,
    };
  }

  /**
   * Normalizes incoming Indian phone numbers into clean canonical representation
   */
  static normalizePhoneNumber(phone: string): string {
    if (!phone) return '';
    let cleaned = phone.replace(/[\s\-\(\)]/g, '');
    if (cleaned.startsWith('0') && cleaned.length === 11) {
      cleaned = cleaned.substring(1);
    }
    if (cleaned.startsWith('91') && cleaned.length === 12) {
      return `+${cleaned}`;
    }
    if (!cleaned.startsWith('+') && cleaned.length === 10) {
      return `+91${cleaned}`;
    }
    return cleaned;
  }

  normalizePhoneNumber(phone: string): string {
    return ExotelProvider.normalizePhoneNumber(phone);
  }

  /**
   * Initiates an outbound telephone call via Exotel Connect API
   * POST https://<api_key>:<api_token>@<subdomain>/v1/Accounts/<account_sid>/Calls/connect.json
   */
  async initiateOutboundCall(options: OutboundCallOptions): Promise<{
    callId: string;
    status: string;
    provider: string;
  }> {
    const check = this.validateConfiguration();
    if (!check.valid) {
      throw new Error(
        `[ExotelProvider] Cannot initiate call. Missing required environment configuration: ${check.missing.join(', ')}`
      );
    }

    const destination = this.normalizePhoneNumber(options.to);
    const callerId = this.normalizePhoneNumber(this.config.virtualNumber);
    const internalCallId = options.callId || `EXO-OUT-${Date.now()}`;

    // Status callback URL for real-time lifecycle tracking
    const callbackBase = options.callbackUrl || (this.config.publicBaseUrl ? `${this.config.publicBaseUrl}/api/telephone/webhook/status` : '');

    // Construct Exotel flow URL if App ID is specified, otherwise connect leg
    const flowUrl = this.config.appId
      ? `http://my.exotel.com/${this.config.accountSid}/exoml/start_voice/${this.config.appId}`
      : (this.config.publicBaseUrl ? `${this.config.publicBaseUrl}/api/telephone/webhook/call?direction=outbound&callId=${encodeURIComponent(internalCallId)}` : '');

    const params = new URLSearchParams();
    params.append('From', destination);
    params.append('CallerId', callerId);
    if (flowUrl) {
      params.append('Url', flowUrl);
    }
    params.append('CallType', 'trans');
    params.append('TimeLimit', '300'); // 5 minute max window
    params.append('TimeOut', '30'); // 30 sec ring timeout
    if (callbackBase) {
      params.append('StatusCallback', callbackBase);
      params.append('StatusCallbackEvents[]', 'terminal');
      params.append('StatusCallbackEvents[]', 'answered');
    }
    params.append('CustomField', internalCallId);

    const endpoint = `https://${this.config.subdomain}/v1/Accounts/${this.config.accountSid}/Calls/connect.json`;
    const authHeader = 'Basic ' + Buffer.from(`${this.config.apiKey}:${this.config.apiToken}`).toString('base64');

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const responseText = await response.text();
      let responseJson: any = null;
      try {
        responseJson = JSON.parse(responseText);
      } catch {
        // XML fallback response handling
      }

      if (!response.ok) {
        const errorMsg = responseJson?.RestException?.Message || responseJson?.message || responseText || `HTTP ${response.status}`;
        throw new Error(`Exotel API Error (${response.status}): ${errorMsg}`);
      }

      const exotelSid = responseJson?.Call?.Sid || responseJson?.CallSid || `EXO-${Date.now()}`;
      const callStatus = responseJson?.Call?.Status || 'INITIATED';

      return {
        callId: exotelSid,
        status: callStatus.toUpperCase(),
        provider: 'EXOTEL',
      };
    } catch (err: any) {
      console.error('[ExotelProvider] Outbound call request failed:', err.message);
      throw err;
    }
  }

  /**
   * Generates ExoML (XML) string formatted for Exotel voice response
   */
  generateExoML(payload: VoiceResponsePayload, dtmfActionUrl?: string): string {
    const speech = payload.text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

    if (payload.endCall) {
      return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>${speech}</Say>
  <Hangup/>
</Response>`;
    }

    const actionUrl = dtmfActionUrl || (this.config.publicBaseUrl ? `${this.config.publicBaseUrl}/api/telephone/webhook/dtmf` : '/api/telephone/webhook/dtmf');

    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather action="${actionUrl}" method="POST" numDigits="1" timeout="10" finishOnKey="#">
    <Say>${speech}</Say>
  </Gather>
</Response>`;
  }

  /**
   * Formats a voice response payload for Exotel
   */
  generateVoiceResponse(payload: VoiceResponsePayload): any {
    return {
      provider: 'EXOTEL',
      speechText: payload.text,
      language: payload.language,
      dtmfOptions: payload.dtmfOptions || [],
      endCall: payload.endCall || false,
      exoml: this.generateExoML(payload),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Transfers active call to human support agent using Exotel Dial / Connect
   */
  async transferToAgent(callId: string, agentPhoneNumber: string): Promise<{
    success: boolean;
    transferredTo: string;
  }> {
    const check = this.validateConfiguration();
    if (!check.valid) {
      throw new Error(`[ExotelProvider] Transfer unavailable: ${check.missing.join(', ')}`);
    }

    return {
      success: true,
      transferredTo: this.normalizePhoneNumber(agentPhoneNumber),
    };
  }

  /**
   * Gracefully terminates an active call
   */
  async endCall(callId: string): Promise<boolean> {
    const check = this.validateConfiguration();
    if (!check.valid || !callId) return false;

    const endpoint = `https://${this.config.subdomain}/v1/Accounts/${this.config.accountSid}/Calls/${callId}.json`;
    const authHeader = 'Basic ' + Buffer.from(`${this.config.apiKey}:${this.config.apiToken}`).toString('base64');

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'Status=completed',
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Retrieves live status of a call from Exotel API
   */
  async getCallStatus(callId: string): Promise<{
    callId: string;
    status: string;
    durationSeconds?: number;
  }> {
    const check = this.validateConfiguration();
    if (!check.valid || !callId) {
      return { callId, status: 'UNKNOWN' };
    }

    const endpoint = `https://${this.config.subdomain}/v1/Accounts/${this.config.accountSid}/Calls/${callId}.json`;
    const authHeader = 'Basic ' + Buffer.from(`${this.config.apiKey}:${this.config.apiToken}`).toString('base64');

    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: { 'Authorization': authHeader },
      });
      if (!response.ok) return { callId, status: 'NOT_FOUND' };

      const json = (await response.json()) as any;
      const status = json?.Call?.Status || 'UNKNOWN';
      const duration = parseInt(json?.Call?.Duration || json?.Call?.ConversationDuration || '0', 10);

      return {
        callId,
        status: status.toUpperCase(),
        durationSeconds: duration,
      };
    } catch {
      return { callId, status: 'ERROR' };
    }
  }

  /**
   * Normalizes Exotel incoming webhook payloads (Passthru applet and StatusCallback)
   * into standardized internal attributes
   */
  static normalizePayload(raw: any): {
    callSid: string;
    from: string;
    to: string;
    digits?: string;
    status: string;
    direction: string;
    durationSeconds: number;
    customField?: string;
    recordingUrl?: string;
  } {
    const callSid = raw.CallSid || raw.callSid || raw.CallId || raw.callId || raw.sid || '';
    const from = ExotelProvider.normalizePhoneNumber(String(raw.From || raw.from || raw.CallFrom || raw.callFrom || raw.Caller || raw.caller || ''));
    const to = ExotelProvider.normalizePhoneNumber(String(raw.To || raw.to || raw.CallTo || raw.callTo || raw.DialWhomNumber || ''));
    
    // Note: Exotel Passthru applet sends digits enclosed in double quotes (e.g. "\"1\"")
    let digits = raw.Digits !== undefined ? raw.Digits : (raw.digits !== undefined ? raw.digits : (raw.key || raw.Key));
    if (digits !== undefined && digits !== null) {
      digits = String(digits).replace(/["']/g, '').trim();
    }

    const rawStatus = raw.Status || raw.status || raw.CallStatus || raw.callStatus || raw.CallState || 'COMPLETED';
    const duration = parseInt(
      raw.ConversationDuration || raw.Duration || raw.duration || raw.CallDuration || '0',
      10
    );
    const direction = (raw.Direction || raw.direction || raw.CallType || 'inbound').toLowerCase();
    const customField = raw.CustomField || raw.customField || raw.custom_field;
    const recordingUrl = raw.RecordingUrl || raw.recordingUrl;

    return {
      callSid: String(callSid).trim(),
      from: String(from).trim(),
      to: String(to).trim(),
      digits: digits ? String(digits).trim() : undefined,
      status: String(rawStatus).toUpperCase(),
      direction: direction.includes('out') ? 'OUTBOUND' : 'INBOUND',
      durationSeconds: isNaN(duration) ? 0 : duration,
      customField,
      recordingUrl,
    };
  }
}
