import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MessageSquareCode,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { AdminAccount, School } from '../types/mne';
import {
  clearFailedLogin,
  generateRecoveryCode,
  getLockoutRemainingMs,
  hashSecret,
  isValidEmail,
  isValidPhone,
  maskEmail,
  maskPhone,
  normalizeEmail,
  normalizePhoneKey,
  normalizeRecoveryCode,
  recordFailedLogin,
  validatePasswordStrength,
  verifyAnswer,
  verifySecret,
} from '../utils/security';
import {
  fetchOtpGatewayStatus,
  formatProviderLabel,
  sendServerOtp,
  verifyServerOtp,
  type OtpGatewayStatus,
} from '../utils/otpApi';
import { todayIso } from '../utils/storage';

interface ForgotPasswordModalProps {
  open: boolean;
  portalMode: 'admin' | 'monitor' | 'school';
  modalMode?: 'reset' | 'confirm';
  initialIdentifier: string;
  admins: AdminAccount[];
  schools: School[];
  onResetAdminPassword: (adminId: string, nextHash: string, rotatedRecoveryHash?: string, verifiedChannel?: 'email' | 'phone') => void;
  onResetSchoolPassword: (schoolId: string, nextHash: string, rotatedRecoveryHash?: string, verifiedChannel?: 'email' | 'phone') => void;
  onConfirmAdminContact?: (adminId: string, channel: 'email' | 'phone') => void;
  onConfirmSchoolContact?: (schoolId: string, channel: 'email' | 'phone') => void;
  onClose: () => void;
}

type RecoveryMethod = 'phoneOtp' | 'emailOtp' | 'question' | 'code';

export function ForgotPasswordModal({
  open,
  portalMode,
  modalMode = 'reset',
  initialIdentifier,
  admins,
  schools,
  onResetAdminPassword,
  onResetSchoolPassword,
  onConfirmAdminContact,
  onConfirmSchoolContact,
  onClose,
}: ForgotPasswordModalProps) {
  const isConfirmOnly = modalMode === 'confirm';
  const [step, setStep] = useState<'lookup' | 'verify' | 'done'>('lookup');
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [method, setMethod] = useState<RecoveryMethod>('phoneOtp');
  const [answer, setAnswer] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpChallengeId, setOtpChallengeId] = useState<string | null>(null);
  const [otpChannelSent, setOtpChannelSent] = useState<'phone' | 'email' | null>(null);
  const [otpMaskedDest, setOtpMaskedDest] = useState('');
  const [otpProviderLabel, setOtpProviderLabel] = useState('');
  const [otpDeliveredLive, setOtpDeliveredLive] = useState(false);
  const [otpSentAt, setOtpSentAt] = useState(0);
  const [otpCooldownSec, setOtpCooldownSec] = useState(60);
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [resendWaitSec, setResendWaitSec] = useState(0);
  const [otpBusy, setOtpBusy] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<OtpGatewayStatus | null>(null);
  const [confirmedChannel, setConfirmedChannel] = useState<'phone' | 'email' | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);

  const [targetAdmin, setTargetAdmin] = useState<AdminAccount | null>(null);
  const [targetSchool, setTargetSchool] = useState<School | null>(null);
  const [rotatedCode, setRotatedCode] = useState<string | null>(null);
  const [copiedRotated, setCopiedRotated] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    fetchOtpGatewayStatus().then(setGatewayStatus);
  }, [open]);

  useEffect(() => {
    if (!otpSentAt) {
      setResendWaitSec(0);
      return;
    }
    const tick = () => {
      const rem = otpCooldownSec * 1000 - (Date.now() - otpSentAt);
      setResendWaitSec(rem > 0 ? Math.ceil(rem / 1000) : 0);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [otpSentAt, otpCooldownSec]);

  if (!open) return null;

  const isAdmin = portalMode === 'admin';
  const targetEmail = targetAdmin ? targetAdmin.email || '' : targetSchool?.principalEmail || '';
  const targetPhone = targetAdmin ? targetAdmin.phone || '' : targetSchool?.principalPhone || '';
  const targetQuestion = targetAdmin?.securityQuestion || targetSchool?.securityQuestion || '';
  const targetAnswerHash =
    targetAdmin?.securityAnswerHash || targetSchool?.securityAnswerHash || '';
  const targetRecoveryHash =
    targetAdmin?.recoveryCodeHash || targetSchool?.recoveryCodeHash || '';

  const hasPhone = isValidPhone(targetPhone);
  const hasEmail = isValidEmail(targetEmail);
  const hasQuestion = Boolean(targetQuestion && targetAnswerHash);
  const hasCode = Boolean(targetRecoveryHash);
  const availableMethods: { id: RecoveryMethod; label: string }[] = isConfirmOnly
    ? [
        ...(hasPhone ? [{ id: 'phoneOtp' as const, label: 'Mobile OTP' }] : []),
        ...(hasEmail ? [{ id: 'emailOtp' as const, label: 'Email OTP' }] : []),
      ]
    : [
        ...(hasPhone ? [{ id: 'phoneOtp' as const, label: 'Phone OTP' }] : []),
        ...(hasEmail ? [{ id: 'emailOtp' as const, label: 'Email OTP' }] : []),
        ...(hasQuestion ? [{ id: 'question' as const, label: 'Security Q' }] : []),
        ...(hasCode ? [{ id: 'code' as const, label: 'Recovery Code' }] : []),
      ];

  const lockoutKey = `reset:${portalMode}:${identifier.trim().toLowerCase()}`;
  const lookupLockKey = `lookup:${portalMode}`;

  const resetOtpState = () => {
    setOtpChallengeId(null);
    setOtpChannelSent(null);
    setOtpMaskedDest('');
    setOtpProviderLabel('');
    setOtpDeliveredLive(false);
    setOtpSentAt(0);
    setSandboxOtp(null);
    setOtpInput('');
    setResendWaitSec(0);
  };

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    resetOtpState();

    const remMs = getLockoutRemainingMs(lookupLockKey);
    if (remMs > 0) {
      setError(`Too many lookup attempts. Please wait ${Math.ceil(remMs / 1000)} seconds.`);
      return;
    }

    const raw = identifier.trim();
    const inputLower = raw.toLowerCase();
    const inputEmail = normalizeEmail(raw);
    const inputPhoneKey = normalizePhoneKey(raw);

    if (!raw) {
      setError(
        portalMode === 'school'
          ? 'Enter your School Complete Code, EMIS Code, registered Email, or Contact Phone.'
          : 'Enter your username, registered Email, or Contact Phone.'
      );
      return;
    }

    let foundAdmin: AdminAccount | null = null;
    let foundSchool: School | null = null;

    if (portalMode === 'school') {
      foundSchool =
        schools.find(
          (s) =>
            s.emisCode.trim().toLowerCase() === inputLower ||
            (s.completeCode || '').trim().toLowerCase() === inputLower ||
            (isValidEmail(raw) && normalizeEmail(s.principalEmail) === inputEmail) ||
            (inputPhoneKey.length >= 10 && normalizePhoneKey(s.principalPhone) === inputPhoneKey)
        ) || null;
    } else {
      foundAdmin =
        admins.find(
          (a) =>
            a.accountRole === portalMode &&
            (a.username.trim().toLowerCase() === inputLower ||
              (isValidEmail(raw) && normalizeEmail(a.email) === inputEmail) ||
              (inputPhoneKey.length >= 10 && normalizePhoneKey(a.phone) === inputPhoneKey))
        ) || null;
    }

    if (!foundAdmin && !foundSchool) {
      const res = recordFailedLogin(lookupLockKey);
      setError(
        res.lockedUntil > 0
          ? 'Too many incorrect attempts. Recovery lookup locked for 60 seconds.'
          : 'Unable to verify that account. Check the code, username, email, or contact phone.'
      );
      return;
    }

    clearFailedLogin(lookupLockKey);
    setTargetAdmin(foundAdmin);
    setTargetSchool(foundSchool);

    const fPhone = foundAdmin ? foundAdmin.phone : foundSchool?.principalPhone;
    const fEmail = foundAdmin ? foundAdmin.email : foundSchool?.principalEmail;
    const fQ = foundAdmin
      ? Boolean(foundAdmin.securityQuestion && foundAdmin.securityAnswerHash)
      : Boolean(foundSchool?.securityQuestion && foundSchool?.securityAnswerHash);

    if (isValidPhone(fPhone)) setMethod('phoneOtp');
    else if (isValidEmail(fEmail)) setMethod('emailOtp');
    else if (fQ) setMethod('question');
    else setMethod('code');

    setStep('verify');
  };

  const handleSendOtp = async (channel: 'phone' | 'email') => {
    setError('');
    if (resendWaitSec > 0 && otpChannelSent === channel) {
      setError(`Please wait ${resendWaitSec}s before requesting another OTP.`);
      return;
    }
    const destination = channel === 'email' ? targetEmail : targetPhone;
    if (!destination) {
      setError(`No registered ${channel === 'email' ? 'email' : 'contact phone'} on this account.`);
      return;
    }
    setOtpBusy(true);
    try {
      const res = await sendServerOtp(
        channel,
        destination,
        isConfirmOnly ? 'verify_account' : 'reset_password'
      );
      if (!res.ok || !res.challengeId) {
        if (res.retryAfterSec) {
          setOtpCooldownSec(res.retryAfterSec);
          setOtpSentAt(Date.now());
          setOtpChannelSent(channel);
        }
        setError(res.error || 'Could not send OTP verification code.');
        return;
      }
      setOtpChallengeId(res.challengeId);
      setOtpChannelSent(channel);
      setOtpMaskedDest(
        res.maskedDestination || (channel === 'email' ? maskEmail(destination) : maskPhone(destination))
      );
      setOtpDeliveredLive(Boolean(res.delivered));
      setOtpProviderLabel(formatProviderLabel(res.provider));
      setOtpCooldownSec(res.resendAfterSec || 60);
      setOtpSentAt(Date.now());
      setSandboxOtp(res.mode === 'preview' ? res.previewCode || null : null);
      setOtpInput('');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const remMs = getLockoutRemainingMs(lockoutKey);
    if (remMs > 0) {
      setError(`Too many failed attempts. Please wait ${Math.ceil(remMs / 1000)} seconds.`);
      return;
    }

    if (!isConfirmOnly) {
      const strength = validatePasswordStrength(newPassword, isAdmin);
      if (!strength.ok) {
        setError(strength.message);
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('New password and confirmation do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      let verified = false;
      let verifiedChannel: 'phone' | 'email' | undefined;
      if (method === 'phoneOtp' || method === 'emailOtp') {
        if (!otpChallengeId) {
          setError('Please click "Send OTP" first to receive your verification code.');
          return;
        }
        const res = await verifyServerOtp(otpChallengeId, otpInput);
        if (!res.ok || !res.verified) {
          if (res.attemptsLeft === 0) setOtpChallengeId(null);
          setError(res.error || 'Invalid OTP code.');
          return;
        }
        verified = true;
        verifiedChannel = method === 'emailOtp' ? 'email' : 'phone';
      } else if (method === 'question') {
        verified = await verifyAnswer(answer, targetAnswerHash);
      } else {
        verified = await verifySecret(normalizeRecoveryCode(recoveryCode), targetRecoveryHash);
      }

      if (!verified) {
        const res = recordFailedLogin(lockoutKey);
        setError(
          res.lockedUntil > 0
            ? 'Too many incorrect recovery attempts. Locked for 60 seconds.'
            : method === 'question'
            ? `Incorrect security answer. (${res.remainingAttempts} attempts remaining)`
            : `Invalid backup recovery code. (${res.remainingAttempts} attempts remaining)`
        );
        return;
      }

      clearFailedLogin(lockoutKey);

      if (isConfirmOnly && verifiedChannel) {
        if (targetAdmin) {
          onConfirmAdminContact?.(targetAdmin.id, verifiedChannel);
        } else if (targetSchool) {
          onConfirmSchoolContact?.(targetSchool.id, verifiedChannel);
        }
        setConfirmedChannel(verifiedChannel);
        resetOtpState();
        setStep('done');
        return;
      }

      const nextHash = await hashSecret(newPassword);

      let nextRecoveryHash: string | undefined;
      if (method === 'code') {
        const fresh = generateRecoveryCode();
        nextRecoveryHash = await hashSecret(normalizeRecoveryCode(fresh));
        setRotatedCode(fresh);
      }

      if (targetAdmin) {
        onResetAdminPassword(targetAdmin.id, nextHash, nextRecoveryHash, verifiedChannel);
      } else if (targetSchool) {
        onResetSchoolPassword(targetSchool.id, nextHash, nextRecoveryHash, verifiedChannel);
      }

      setConfirmedChannel(verifiedChannel || null);
      resetOtpState();
      setStep('done');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md bg-white rounded-lg border border-[#E2E6EC] shadow-xl overflow-hidden my-auto"
      >
        <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0F172A]">
              {isConfirmOnly ? 'Confirm Account via OTP' : 'Forgot Password'}
            </h2>
            <p className="text-[12px] text-[#64748B] capitalize">
              {portalMode} Portal · {isConfirmOnly ? 'Mobile SMS / Email OTP Confirmation' : 'Email / Mobile OTP Recovery'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
              {error}
            </div>
          )}

          {step === 'lookup' && (
            <form onSubmit={handleLookup} className="space-y-4">
              <p className="text-[13px] text-[#4E5B6B] leading-relaxed">
                Enter your{' '}
                {portalMode === 'school'
                  ? 'School Complete Code, EMIS Code, registered Email, or Contact Phone'
                  : `${portalMode} username, registered Email, or Contact Phone`}{' '}
                to verify ownership and reset your password.
              </p>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  {portalMode === 'school'
                    ? 'Complete Code / EMIS / Email / Phone *'
                    : 'Username / Email / Contact Phone *'}
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={
                    portalMode === 'school'
                      ? 'e.g. EMIS, email, or 0300-XXXXXXX'
                      : 'e.g. username, email, or 0300-XXXXXXX'
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer"
                >
                  Find Account
                </button>
              </div>
            </form>
          )}

          {step === 'verify' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setStep('lookup');
                  setError('');
                  resetOtpState();
                }}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#4E5B6B] hover:text-[#0F172A] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Change account
              </button>

              {availableMethods.length === 0 ? (
                <div className="p-4 rounded-md bg-[#FEF3C7] text-[#92400E] space-y-2 text-[13px] leading-relaxed">
                  <div className="font-semibold flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    No Self-Service Recovery Configured
                  </div>
                  <p>
                    {portalMode === 'admin'
                      ? 'This Admin account has no email, phone, security question, or recovery code configured yet. Sign in and open Password & Security to add them.'
                      : 'Ask your System Administrator to reset your password and add your unique email and contact number from Logins & Accounts.'}
                  </p>
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[38px] px-4 py-1.5 rounded-md bg-white text-[#92400E] font-medium border border-[#F59E0B]/40 cursor-pointer"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleReset} className="space-y-4">
                  {availableMethods.length > 1 && (
                    <div className="grid grid-cols-2 gap-1 p-1 bg-[#EEF0F4] rounded-md text-[12px]">
                      {availableMethods.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setMethod(m.id);
                            setError('');
                            resetOtpState();
                          }}
                          className={`min-h-[36px] rounded font-medium cursor-pointer transition-colors ${
                            method === m.id
                              ? 'bg-white text-[#0F172A] shadow-xs'
                              : 'text-[#4E5B6B] hover:text-[#0F172A]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {(method === 'phoneOtp' || method === 'emailOtp') && (
                    <div className="space-y-3 p-3.5 rounded-md bg-[#FAFBFD] border border-[#E2E6EC]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-[12px] text-[#4E5B6B]">
                          <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                            {method === 'phoneOtp' ? (
                              <MessageSquareCode className="w-4 h-4 text-[#0F5C4E]" />
                            ) : (
                              <Mail className="w-4 h-4 text-[#0F5C4E]" />
                            )}
                            {method === 'phoneOtp' ? 'Contact Phone OTP' : 'Email OTP Verification'}
                          </div>
                          <div className="mt-1 font-mono text-[#0F172A]">
                            {method === 'phoneOtp' ? maskPhone(targetPhone) : maskEmail(targetEmail)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={otpBusy || (resendWaitSec > 0 && otpChannelSent === (method === 'phoneOtp' ? 'phone' : 'email'))}
                          onClick={() => handleSendOtp(method === 'phoneOtp' ? 'phone' : 'email')}
                          className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#0F5C4E] text-white text-[12px] font-medium hover:bg-[#0B473C] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          {otpBusy
                            ? 'Sending...'
                            : otpChallengeId && otpChannelSent === (method === 'phoneOtp' ? 'phone' : 'email')
                            ? resendWaitSec > 0
                              ? `Resend (${resendWaitSec}s)`
                              : 'Resend OTP'
                            : 'Send OTP'}
                        </button>
                      </div>

                      {gatewayStatus && (
                        <div className="text-[11px] text-[#4E5B6B] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>
                            Source:{' '}
                            <strong className="text-[#0F172A]">
                              {method === 'phoneOtp'
                                ? gatewayStatus.smsConfigured
                                  ? formatProviderLabel(gatewayStatus.smsProvider)
                                  : 'Preview Mode (Twilio not configured)'
                                : gatewayStatus.emailConfigured
                                ? formatProviderLabel(gatewayStatus.emailProvider)
                                : 'Preview Mode (Resend / Brevo not configured)'}
                            </strong>
                          </span>
                        </div>
                      )}

                      {otpDeliveredLive && otpChannelSent === (method === 'phoneOtp' ? 'phone' : 'email') && (
                        <div className="px-3 py-2 rounded bg-[#DCFCE7] border border-[#86EFAC] text-[12px] text-[#166534] leading-snug">
                          6-digit OTP sent to <strong className="font-mono">{otpMaskedDest}</strong> via{' '}
                          <strong>{otpProviderLabel}</strong>. Check your{' '}
                          {method === 'phoneOtp' ? 'mobile messages' : 'email inbox'} (valid for 5 min).
                        </div>
                      )}

                      {sandboxOtp && otpChannelSent === (method === 'phoneOtp' ? 'phone' : 'email') && (
                        <div className="px-3 py-2 rounded bg-[#FFFBEB] border border-[#F59E0B]/40 text-[12px] text-[#92400E] leading-snug">
                          <strong>Preview Mode:</strong> Your 6-digit OTP code is{' '}
                          <span className="font-mono font-bold text-[14px] text-[#78350F] tracking-widest">
                            {sandboxOtp}
                          </span>
                          . Add{' '}
                          {method === 'phoneOtp'
                            ? 'TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN & TWILIO_FROM_NUMBER'
                            : 'RESEND_API_KEY (or BREVO_API_KEY + OTP_EMAIL_FROM)'}{' '}
                          in Settings → Secrets for live delivery.
                        </div>
                      )}

                      <div>
                        <label className="block text-[12px] font-medium text-[#334155] mb-1">
                          Enter 6-digit OTP Code *
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="w-full min-h-[42px] px-3 py-2 text-[16px] font-mono tracking-[0.25em] border border-[#CBD3DE] rounded-md text-center"
                        />
                      </div>
                    </div>
                  )}

                  {method === 'question' && hasQuestion && (
                    <div>
                      <label className="block text-[12px] font-medium text-[#64748B] mb-1">
                        Security Question
                      </label>
                      <div className="text-[13px] font-medium text-[#0F172A] mb-2">
                        {targetQuestion}
                      </div>
                      <input
                        type="text"
                        required
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        placeholder="Enter your answer"
                        className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                      />
                    </div>
                  )}

                  {method === 'code' && (
                    <div>
                      <label className="block text-[13px] font-medium text-[#334155] mb-1">
                        Backup Recovery Code *
                      </label>
                      <input
                        type="text"
                        required
                        value={recoveryCode}
                        onChange={(e) => setRecoveryCode(e.target.value)}
                        placeholder="EDU-XXXX-XXXX"
                        className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono uppercase border border-[#CBD3DE] rounded-md"
                      />
                    </div>
                  )}

                  {!isConfirmOnly && (
                    <>
                      <div>
                        <label className="block text-[13px] font-medium text-[#334155] mb-1">
                          New Password *
                        </label>
                        <div className="relative">
                          <input
                            type={showNew ? 'text' : 'password'}
                            required
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            autoComplete="new-password"
                            placeholder={
                              isAdmin ? 'Min 8 chars, letters & numbers' : 'Min 6 chars, letters & numbers'
                            }
                            className="w-full min-h-[42px] pl-3 pr-10 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNew((v) => !v)}
                            aria-label="Toggle password visibility"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer p-1"
                          >
                            {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[13px] font-medium text-[#334155] mb-1">
                          Confirm New Password *
                        </label>
                        <input
                          type={showNew ? 'text' : 'password'}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          autoComplete="new-password"
                          placeholder="Re-enter new password"
                          className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                        />
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    {busy
                      ? isConfirmOnly
                        ? 'Confirming...'
                        : 'Resetting...'
                      : isConfirmOnly
                      ? 'Confirm Account'
                      : 'Reset Password'}
                  </button>
                </form>
              )}
            </div>
          )}

          {step === 'done' && (
            <div className="space-y-4">
              <div className="px-4 py-3 rounded-md bg-[#DCFCE7] text-[#166534] text-[13px] font-medium">
                {isConfirmOnly
                  ? `Account confirmed successfully via ${confirmedChannel === 'email' ? 'Email' : 'Mobile'} OTP on ${todayIso()}. You can now sign in.`
                  : `Password reset successfully on ${todayIso()}${confirmedChannel ? ` and ${confirmedChannel === 'email' ? 'email' : 'mobile number'} confirmed` : ''}. You can now sign in with your new password.`}
              </div>
              {rotatedCode && (
                <div className="p-3.5 rounded-md bg-[#FAFBFD] border border-[#0F5C4E]/30 space-y-2">
                  <div className="text-[12px] text-[#4E5B6B]">
                    Your previous recovery code has been retired. Save this new recovery code privately:
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[16px] font-bold tracking-wider text-[#0F172A]">
                      {rotatedCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(rotatedCode).then(() => setCopiedRotated(true));
                      }}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] cursor-pointer"
                    >
                      {copiedRotated ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedRotated ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
