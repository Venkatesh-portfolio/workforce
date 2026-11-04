import { isProduction } from '../config/env';

/**
 * SMS adapter. Providers:
 *  - mock_testing : development only. Nothing is sent; OTP is returned to the caller as a clearly labelled dev code.
 *  - exotel       : Exotel SMS API (needs EXOTEL_* credentials + DLT-approved sender id EXOTEL_SMS_SENDER).
 */
export class SmsService {
  static provider() {
    return process.env.SMS_OTP_PROVIDER || 'mock_testing';
  }

  static isMock() {
    return this.provider() === 'mock_testing';
  }

  static isAvailable() {
    if (this.isMock()) return !isProduction();
    if (this.provider() === 'exotel') {
      return !!(process.env.EXOTEL_ACCOUNT_SID && process.env.EXOTEL_API_KEY && process.env.EXOTEL_API_TOKEN && process.env.EXOTEL_SMS_SENDER);
    }
    return false;
  }

  static async send(to: string, body: string): Promise<{ sent: boolean; provider: string }> {
    const provider = this.provider();
    if (!this.isAvailable()) throw new Error('SMS provider is not configured.');
    if (provider === 'mock_testing') {
      return { sent: false, provider };
    }
    const sid = process.env.EXOTEL_ACCOUNT_SID!;
    const sub = process.env.EXOTEL_SUBDOMAIN || 'api.in.exotel.com';
    const auth = Buffer.from(`${process.env.EXOTEL_API_KEY}:${process.env.EXOTEL_API_TOKEN}`).toString('base64');
    const form = new URLSearchParams({ From: process.env.EXOTEL_SMS_SENDER!, To: to, Body: body });
    const resp = await fetch(`https://${sub}/v1/Accounts/${sid}/Sms/send.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    if (!resp.ok) throw new Error(`SMS provider error (${resp.status}).`);
    return { sent: true, provider };
  }
}
