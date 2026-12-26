import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MessageSquareCode,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AdminAccount, School } from '../types/mne';
import {
  checkAccountUniqueness,
  formatContactPhone,
  generateRecoveryCode,
  getRecoverabilityStatus,
  hashAnswer,
  hashSecret,
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  normalizeRecoveryCode,
  SECURITY_QUESTIONS,
  validatePasswordStrength,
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

export interface SecurityUpdatePayload {
  passwordHash?: string;
  email?: string;
  phone?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  securityQuestion?: string;
  securityAnswerHash?: string;
  recoveryCodeHash?: string;
  lastPasswordChange?: string;
  mustChangePassword?: boolean;
}

interface ChangePasswordModalProps {
  open: boolean;
  accountLabel: string;
  accountRole: 'admin' | 'monitor' | 'school';
  currentPasswordHash: string;
  existingQuestion?: string;
  hasRecoveryCode?: boolean;
  existingEmail?: string;
  existingPhone?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  admins?: AdminAccount[];
  schools?: School[];
  currentAdminId?: string;
  currentSchoolId?: string;
  isFirstTimeWarning?: boolean;
  onClose: () => void;
  onSave: (payload: SecurityUpdatePayload) => void;
  onNotify: (msg: string) => void;
}

export function ChangePasswordModal({
  open,
  accountLabel,
  accountRole,
  currentPasswordHash,
  existingQuestion = '',
  hasRecoveryCode = false,
  existingEmail = '',
  existingPhone = '',
  emailVerified = false,
  phoneVerified = false,
  admins = [],
  schools = [],
  currentAdminId,
  currentSchoolId,
  isFirstTimeWarning = false,
  onClose,
  onSave,
  onNotify,
}: ChangePasswordModalProps) {
  const [tab, setTab] = useState<'password' | 'contact' | 'recovery'>('password');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  // Contact & OTP state
  const [email, setEmail] = useState(existingEmail);
  const [phone, setPhone] = useState(existingPhone);
  const [otpTarget, setOtpTarget] = useState<'email' | 'phone' | null>(null);
  const [otpChallengeId, setOtpChallengeId] = useState<string | null>(null);
  const [otpMaskedDest, setOtpMaskedDest] = useState('');
  const [otpProviderLabel, setOtpProviderLabel] = useState('');
  const [otpDeliveredLive, setOtpDeliveredLive] = useState(false);
  const [otpSentAt, setOtpSentAt] = useState(0);
  const [otpCooldownSec, setOtpCooldownSec] = useState(60);
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [resendWaitSec, setResendWaitSec] = useState(0);
  const [gatewayStatus, setGatewayStatus] = useState<OtpGatewayStatus | null>(null);

  // Recovery question / backup code state
  const [question, setQuestion] = useState(existingQuestion || SECURITY_QUESTIONS[0]);
  const [answer, setAnswer] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!open) return;
    setEmail(existingEmail);
    setPhone(existingPhone);
    setOtpTarget(null);
    setOtpChallengeId(null);
    setOtpMaskedDest('');
    setOtpProviderLabel('');
    setOtpDeliveredLive(false);
    setOtpSentAt(0);
    setSandboxOtp(null);
    setOtpInput('');
    setError('');
    setSuccess('');
    fetchOtpGatewayStatus().then(setGatewayStatus);
  }, [open, existingEmail, existingPhone]);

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

  const isAdmin = accountRole === 'admin';
  const strength = validatePasswordStrength(newPassword, isAdmin);
  const recoverability = getRecoverabilityStatus({
    email: existingEmail,
    phone: existingPhone,
    emailVerified,
    phoneVerified,
    hasQuestion: Boolean(existingQuestion),
    hasCode: hasRecoveryCode,
  });

  const resetFeedback = () => {
    setError('');
    setSuccess('');
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    if (!currentPassword) {
      setError('Enter your current password to continue.');
      return;
    }
    if (!strength.ok) {
      setError(strength.message);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from your current password.');
      return;
    }

    setBusy(true);
    try {
      const valid = await verifySecret(currentPassword, currentPasswordHash);
      if (!valid) {
        setError('Current password is incorrect.');
        return;
      }

      const nextHash = await hashSecret(newPassword);
      const payload: SecurityUpdatePayload = {
        passwordHash: nextHash,
        lastPasswordChange: todayIso(),
        mustChangePassword: false,
      };

      if (isFirstTimeWarning && answer.trim().length >= 2) {
        payload.securityQuestion = question;
        payload.securityAnswerHash = await hashAnswer(answer);
      }

      onSave(payload);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setAnswer('');
      setSuccess('Password updated and saved securely.');
      onNotify('Password updated securely');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    if (!currentPassword) {
      setError('Enter your current password above to update contact & OTP recovery details.');
      return;
    }

    const cleanEmail = normalizeEmail(email);
    const cleanPhone = phone.trim();

    if (cleanEmail && !isValidEmail(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (cleanPhone && !isValidPhone(cleanPhone)) {
      setError('Enter a valid contact phone number (10–13 digits).');
      return;
    }

    const conflicts = checkAccountUniqueness({
      admins,
      schools,
      excludeAdminId: currentAdminId,
      excludeSchoolId: currentSchoolId,
      email: cleanEmail,
      phone: cleanPhone,
    });
    if (conflicts.email) {
      setError(conflicts.email);
      return;
    }
    if (conflicts.phone) {
      setError(conflicts.phone);
      return;
    }

    setBusy(true);
    try {
      const valid = await verifySecret(currentPassword, currentPasswordHash);
      if (!valid) {
        setError('Current password is incorrect.');
        return;
      }

      const emailChanged = cleanEmail !== normalizeEmail(existingEmail);
      const phoneChanged = cleanPhone !== (existingPhone || '').trim();
      onSave({
        email: cleanEmail,
        phone: cleanPhone,
        emailVerified: emailChanged ? false : emailVerified,
        phoneVerified: phoneChanged ? false : phoneVerified,
      });
      setSuccess('Unique email and contact phone saved. Use OTP below to verify each channel.');
      onNotify('Updated account contact details');
    } finally {
      setBusy(false);
    }
  };

  const handleSendContactOtp = async (channel: 'email' | 'phone') => {
    resetFeedback();
    const target = channel === 'email' ? normalizeEmail(email) : phone.trim();
    if (channel === 'email' && !isValidEmail(target)) {
      setError('Enter and save a valid unique email before sending OTP.');
      return;
    }
    if (channel === 'phone' && !isValidPhone(target)) {
      setError('Enter and save a valid unique contact number before sending OTP.');
      return;
    }
    const conflicts = checkAccountUniqueness({
      admins,
      schools,
      excludeAdminId: currentAdminId,
      excludeSchoolId: currentSchoolId,
      email: channel === 'email' ? target : undefined,
      phone: channel === 'phone' ? target : undefined,
    });
    if (channel === 'email' && conflicts.email) {
      setError(conflicts.email);
      return;
    }
    if (channel === 'phone' && conflicts.phone) {
      setError(conflicts.phone);
      return;
    }

    setBusy(true);
    try {
      const res = await sendServerOtp(channel, target, 'verify_account');
      if (!res.ok || !res.challengeId) {
        if (res.retryAfterSec) {
          setOtpCooldownSec(res.retryAfterSec);
          setOtpSentAt(Date.now());
          setOtpTarget(channel);
        }
        setError(res.error || 'Could not send OTP code.');
        return;
      }
      setOtpTarget(channel);
      setOtpChallengeId(res.challengeId);
      setOtpMaskedDest(res.maskedDestination || target);
      setOtpDeliveredLive(Boolean(res.delivered));
      setOtpProviderLabel(formatProviderLabel(res.provider));
      setOtpCooldownSec(res.resendAfterSec || 60);
      setOtpSentAt(Date.now());
      setSandboxOtp(res.mode === 'preview' ? res.previewCode || null : null);
      setOtpInput('');
      if (res.delivered) {
        setSuccess(
          `6-digit OTP sent to ${res.maskedDestination} via ${formatProviderLabel(res.provider)}.`
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyContactOtp = async () => {
    resetFeedback();
    if (!otpTarget || !otpChallengeId) return;
    setBusy(true);
    try {
      const res = await verifyServerOtp(otpChallengeId, otpInput);
      if (!res.ok || !res.verified) {
        if (res.attemptsLeft === 0) setOtpChallengeId(null);
        setError(res.error || 'Incorrect OTP code.');
        return;
      }
      if (otpTarget === 'email') {
        onSave({ email: normalizeEmail(email), emailVerified: true });
        setSuccess('Email address confirmed and verified via OTP.');
        onNotify('Email confirmed via OTP');
      } else {
        onSave({ phone: phone.trim(), phoneVerified: true });
        setSuccess('Mobile number confirmed and verified via OTP.');
        onNotify('Mobile number confirmed via OTP');
      }
      setOtpTarget(null);
      setOtpChallengeId(null);
      setOtpMaskedDest('');
      setOtpDeliveredLive(false);
      setOtpSentAt(0);
      setSandboxOtp(null);
      setOtpInput('');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    if (!currentPassword) {
      setError('Confirm your current password to update recovery settings.');
      return;
    }
    if (!answer.trim() || answer.trim().length < 2) {
      setError('Enter a recovery answer (at least 2 characters).');
      return;
    }

    setBusy(true);
    try {
      const valid = await verifySecret(currentPassword, currentPasswordHash);
      if (!valid) {
        setError('Current password is incorrect.');
        return;
      }
      const nextAnswerHash = await hashAnswer(answer);
      onSave({
        securityQuestion: question,
        securityAnswerHash: nextAnswerHash,
      });
      setAnswer('');
      setSuccess('Security question saved for Forgot Password recovery.');
      onNotify('Security question updated');
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateRecoveryCode = async () => {
    resetFeedback();
    if (!currentPassword) {
      setError('Enter your current password above before generating a new recovery code.');
      return;
    }
    setBusy(true);
    try {
      const valid = await verifySecret(currentPassword, currentPasswordHash);
      if (!valid) {
        setError('Current password is incorrect.');
        return;
      }
      const code = generateRecoveryCode();
      const hash = await hashSecret(normalizeRecoveryCode(code));
      onSave({ recoveryCodeHash: hash });
      setGeneratedCode(code);
      setCopiedCode(false);
      setSuccess('New backup recovery code generated. Save it somewhere safe — it will only be shown once.');
      onNotify('Generated new backup recovery code');
    } finally {
      setBusy(false);
    }
  };

  const strengthColor =
    strength.score <= 1
      ? 'bg-[#B91C1C]'
      : strength.score === 2
      ? 'bg-[#B45309]'
      : strength.score === 3
      ? 'bg-[#0F5C4E]'
      : 'bg-[#15803D]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md bg-white rounded-lg border border-[#E2E6EC] shadow-xl overflow-hidden my-auto"
      >
        <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0F5C4E] shrink-0" />
              Account Security &amp; Recovery
            </h2>
            <p className="text-[12px] text-[#64748B] truncate mt-0.5">{accountLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close security modal"
            className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Recoverability Strip */}
        <div className="px-5 py-2.5 bg-[#FAFBFD] border-b border-[#E2E6EC] flex items-center justify-between gap-2 text-[12px]">
          <span className="text-[#4E5B6B]">Account Recoverability:</span>
          <span
            className={`font-semibold ${
              recoverability.level === 'Strong'
                ? 'text-[#15803D]'
                : recoverability.level === 'Partial'
                ? 'text-[#B45309]'
                : 'text-[#B91C1C]'
            }`}
          >
            {recoverability.level} ({recoverability.score}/4)
          </span>
        </div>

        <div className="px-5 pt-3 border-b border-[#E2E6EC] flex gap-4 text-[13px] overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setTab('password');
              resetFeedback();
            }}
            className={`pb-2.5 font-medium border-b-2 cursor-pointer whitespace-nowrap ${
              tab === 'password'
                ? 'border-[#0F5C4E] text-[#0F5C4E]'
                : 'border-transparent text-[#4E5B6B]'
            }`}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('contact');
              resetFeedback();
            }}
            className={`pb-2.5 font-medium border-b-2 cursor-pointer whitespace-nowrap ${
              tab === 'contact'
                ? 'border-[#0F5C4E] text-[#0F5C4E]'
                : 'border-transparent text-[#4E5B6B]'
            }`}
          >
            Email &amp; Phone OTP
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('recovery');
              resetFeedback();
            }}
            className={`pb-2.5 font-medium border-b-2 cursor-pointer whitespace-nowrap ${
              tab === 'recovery'
                ? 'border-[#0F5C4E] text-[#0F5C4E]'
                : 'border-transparent text-[#4E5B6B]'
            }`}
          >
            Question &amp; Code
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isFirstTimeWarning && tab === 'password' && (
            <div className="px-3.5 py-2.5 rounded-md bg-[#FEF3C7] text-[#92400E] text-[12px] leading-relaxed">
              You are still using a starter password. Set a private password and verify your unique email or contact phone OTP.
            </div>
          )}

          {error && (
            <div className="px-3.5 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
              {error}
            </div>
          )}
          {success && (
            <div className="px-3.5 py-2.5 rounded-md bg-[#DCFCE7] text-[#166534] text-[13px] font-medium">
              {success}
            </div>
          )}

          {/* Shared Current Password confirmation */}
          <div>
            <label className="block text-[13px] font-medium text-[#334155] mb-1">
              Current Password *
            </label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Verify current password"
                className="w-full min-h-[42px] pl-3 pr-10 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer p-1"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {tab === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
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
                    placeholder={isAdmin ? 'Min 8 chars, letters & numbers' : 'Min 6 chars, letters & numbers'}
                    className="w-full min-h-[42px] pl-3 pr-10 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer p-1"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {newPassword && (
                  <div className="mt-2 space-y-1">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1.5 flex-1 rounded-full ${
                            step <= strength.score ? strengthColor : 'bg-[#E2E6EC]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className={`text-[11px] ${strength.ok ? 'text-[#15803D]' : 'text-[#64748B]'}`}>
                      {strength.ok ? 'Strong password ready.' : strength.message}
                    </p>
                  </div>
                )}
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

              <div className="pt-3 border-t border-[#E2E6EC] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  {busy ? 'Saving...' : 'Update Password'}
                </button>
              </div>
            </form>
          )}

          {tab === 'contact' && (
            <div className="space-y-4">
              <form onSubmit={handleSaveContacts} className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[13px] font-medium text-[#334155] flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#0F5C4E]" />
                      Unique Recovery Email
                    </label>
                    {emailVerified && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@pef.edu.pk"
                      className="flex-1 min-w-0 min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
                    />
                    <button
                      type="button"
                      disabled={busy || !isValidEmail(email)}
                      onClick={() => handleSendContactOtp('email')}
                      className="min-h-[42px] px-3 py-2 rounded-md border border-[#0F5C4E]/30 bg-[#EAF3F1] text-[#0F5C4E] text-[12px] font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      Verify OTP
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[13px] font-medium text-[#334155] flex items-center gap-1.5">
                      <MessageSquareCode className="w-3.5 h-3.5 text-[#0F5C4E]" />
                      Unique Contact Phone (OTP)
                    </label>
                    {phoneVerified && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(formatContactPhone(e.target.value))}
                      placeholder="0300-1234567"
                      className="flex-1 min-w-0 min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
                    />
                    <button
                      type="button"
                      disabled={busy || !isValidPhone(phone)}
                      onClick={() => handleSendContactOtp('phone')}
                      className="min-h-[42px] px-3 py-2 rounded-md border border-[#0F5C4E]/30 bg-[#EAF3F1] text-[#0F5C4E] text-[12px] font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      Verify OTP
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[40px] rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer"
                >
                  Save Unique Email &amp; Contact
                </button>
              </form>

              {gatewayStatus && (
                <div className="px-3 py-2 rounded-md bg-[#F8FAFC] border border-[#E2E6EC] text-[11px] text-[#4E5B6B] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Email OTP:{' '}
                    <strong className={gatewayStatus.emailConfigured ? 'text-[#15803D]' : 'text-[#B45309]'}>
                      {gatewayStatus.emailConfigured
                        ? formatProviderLabel(gatewayStatus.emailProvider)
                        : 'Preview Mode'}
                    </strong>
                  </span>
                  <span>
                    Mobile OTP:{' '}
                    <strong className={gatewayStatus.smsConfigured ? 'text-[#15803D]' : 'text-[#B45309]'}>
                      {gatewayStatus.smsConfigured
                        ? formatProviderLabel(gatewayStatus.smsProvider)
                        : 'Preview Mode'}
                    </strong>
                  </span>
                </div>
              )}

              {otpTarget && otpChallengeId && (
                <div className="p-3.5 rounded-md bg-[#FAFBFD] border border-[#0F5C4E]/30 space-y-2.5">
                  <div className="text-[12px] font-semibold text-[#0F172A]">
                    Confirm {otpTarget === 'email' ? 'Email' : 'Mobile Number'}:{' '}
                    <span className="font-mono">{otpMaskedDest}</span>
                  </div>
                  {otpDeliveredLive && (
                    <div className="px-2.5 py-2 rounded bg-[#DCFCE7] border border-[#86EFAC] text-[11px] text-[#166534] leading-snug">
                      Sent live via <strong>{otpProviderLabel}</strong>. Enter the 6-digit code received (expires in 5 min).
                    </div>
                  )}
                  {sandboxOtp && (
                    <div className="px-2.5 py-2 rounded bg-[#FFFBEB] border border-[#F59E0B]/40 text-[11px] text-[#92400E] leading-snug">
                      <strong>Preview Mode:</strong> OTP code is{' '}
                      <span className="font-mono font-bold text-[13px]">{sandboxOtp}</span>.
                      Add{' '}
                      {otpTarget === 'phone'
                        ? 'TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN & TWILIO_FROM_NUMBER'
                        : 'RESEND_API_KEY (or BREVO_API_KEY + OTP_EMAIL_FROM)'}{' '}
                      in Settings → Secrets for live delivery.
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit OTP"
                      className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 text-[15px] font-mono tracking-widest border border-[#CBD3DE] rounded-md text-center"
                    />
                    <button
                      type="button"
                      disabled={busy || otpInput.length !== 6}
                      onClick={handleVerifyContactOtp}
                      className="min-h-[40px] px-4 py-1.5 rounded-md bg-[#0F5C4E] text-white text-[12px] font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      Confirm Account
                    </button>
                  </div>
                  {resendWaitSec > 0 && (
                    <div className="text-[11px] text-[#64748B]">
                      Resend available in {resendWaitSec}s
                    </div>
                  )}
                </div>
              )}

              <p className="text-[11px] text-[#64748B] leading-relaxed">
                Every email and mobile number is checked globally across Admin, Monitor, and School accounts so no duplicate accounts can share the same recovery contact.
              </p>
            </div>
          )}

          {tab === 'recovery' && (
            <div className="space-y-5">
              <form onSubmit={handleRecoverySubmit} className="space-y-3">
                <div className="text-[13px] font-semibold text-[#0F172A]">
                  Security Question
                </div>
                <select
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                >
                  {SECURITY_QUESTIONS.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Enter your secret answer (case-insensitive)"
                  className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[42px] rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Saving...' : 'Save Security Question'}
                </button>
              </form>

              <div className="pt-4 border-t border-[#EEF0F4] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[13px] font-semibold text-[#0F172A]">
                      Backup Recovery Code
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      {hasRecoveryCode
                        ? 'A backup recovery code is active.'
                        : 'No backup code generated yet.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRegenerateRecoveryCode}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {hasRecoveryCode ? 'Regenerate' : 'Generate Code'}
                  </button>
                </div>

                {generatedCode && (
                  <div className="p-3.5 rounded-md bg-[#FAFBFD] border border-[#0F5C4E]/30 space-y-2">
                    <div className="text-[11px] font-medium text-[#4E5B6B]">
                      Save this recovery code privately. It will not be shown again:
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[16px] font-bold tracking-wider text-[#0F172A]">
                        {generatedCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(generatedCode).then(() => {
                            setCopiedCode(true);
                            onNotify('Recovery code copied');
                          });
                        }}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedCode ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
