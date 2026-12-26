export type OtpDeliveryChannel = 'email' | 'phone';
export type OtpPurpose = 'verify_account' | 'reset_password';

export interface OtpGatewayStatus {
  emailConfigured: boolean;
  emailProvider: 'resend' | 'brevo' | 'none';
  smsConfigured: boolean;
  smsProvider: 'twilio_sms' | 'twilio_whatsapp' | 'none';
}

export interface SendOtpResponse {
  ok: boolean;
  challengeId?: string;
  channel?: OtpDeliveryChannel;
  maskedDestination?: string;
  delivered?: boolean;
  mode?: 'live' | 'preview';
  provider?: string;
  expiresInSec?: number;
  resendAfterSec?: number;
  previewCode?: string;
  error?: string;
  retryAfterSec?: number;
}

export interface VerifyOtpResponse {
  ok: boolean;
  verified?: boolean;
  channel?: OtpDeliveryChannel;
  maskedDestination?: string;
  attemptsLeft?: number;
  error?: string;
}

export function formatProviderLabel(provider?: string): string {
  switch (provider) {
    case 'resend':
      return 'Resend Email';
    case 'brevo':
      return 'Brevo Email';
    case 'twilio_sms':
      return 'Twilio SMS';
    case 'twilio_whatsapp':
      return 'Twilio WhatsApp';
    default:
      return 'Preview Mode';
  }
}

export async function fetchOtpGatewayStatus(): Promise<OtpGatewayStatus | null> {
  try {
    const res = await fetch('/api/otp/status', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as OtpGatewayStatus;
  } catch {
    return null;
  }
}

export async function sendServerOtp(
  channel: OtpDeliveryChannel,
  destination: string,
  purpose: OtpPurpose
): Promise<SendOtpResponse> {
  try {
    const res = await fetch('/api/otp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, destination, purpose }),
    });
    const data = (await res.json()) as SendOtpResponse;
    if (!res.ok) {
      return { ok: false, error: data.error || 'Could not send OTP right now.', retryAfterSec: data.retryAfterSec };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Unable to reach OTP server. Check your internet connection and try again.',
    };
  }
}

export async function verifyServerOtp(
  challengeId: string,
  code: string
): Promise<VerifyOtpResponse> {
  try {
    const res = await fetch('/api/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId, code }),
    });
    const data = (await res.json()) as VerifyOtpResponse;
    if (!res.ok) {
      return { ok: false, error: data.error || 'OTP verification failed.', attemptsLeft: data.attemptsLeft };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Unable to reach OTP server. Check your internet connection and try again.',
    };
  }
}
