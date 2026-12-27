import React, { useEffect, useState } from 'react';
import {
  ClipboardCheck,
  Eye,
  EyeOff,
  Lock,
  School as SchoolIcon,
  ShieldCheck,
} from 'lucide-react';
import type { AdminAccount, AuthSession, School } from '../types/mne';
import {
  clearFailedLogin,
  getLockoutRemainingMs,
  recordFailedLogin,
  verifySecret,
} from '../utils/security';
import { BrandEmblems } from './BrandEmblems';
import { ForgotPasswordModal } from './ForgotPasswordModal';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  admins: AdminAccount[];
  schools: School[];
  notice?: string;
  onLogin: (session: AuthSession) => void;
  onResetAdminPassword: (adminId: string, nextHash: string, rotatedRecoveryHash?: string, verifiedChannel?: 'email' | 'phone') => void;
  onResetSchoolPassword: (schoolId: string, nextHash: string, rotatedRecoveryHash?: string, verifiedChannel?: 'email' | 'phone') => void;
  onConfirmAdminContact?: (adminId: string, channel: 'email' | 'phone') => void;
  onConfirmSchoolContact?: (schoolId: string, channel: 'email' | 'phone') => void;
}

type PortalMode = 'admin' | 'monitor' | 'school';

export function LoginScreen({
  admins,
  schools,
  notice = '',
  onLogin,
  onResetAdminPassword,
  onResetSchoolPassword,
  onConfirmAdminContact,
  onConfirmSchoolContact,
}: LoginScreenProps) {
  const [mode, setMode] = useState<PortalMode>('admin');
  const [username, setUsername] = useState('');
  const [emisCode, setEmisCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lockoutSec, setLockoutSec] = useState(0);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'reset' | 'confirm'>('reset');

  const currentIdentifier = mode === 'school' ? emisCode : username;
  const lockoutKey = `login:${mode}:${currentIdentifier.trim().toLowerCase() || 'any'}`;

  useEffect(() => {
    const syncLock = () => {
      const rem = getLockoutRemainingMs(lockoutKey);
      setLockoutSec(rem > 0 ? Math.ceil(rem / 1000) : 0);
    };
    syncLock();
    const timer = setInterval(syncLock, 1000);
    return () => clearInterval(timer);
  }, [lockoutKey]);

  const switchMode = (nextMode: PortalMode) => {
    setMode(nextMode);
    setUsername('');
    setEmisCode('');
    setPassword('');
    setShowPassword(false);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const remMs = getLockoutRemainingMs(lockoutKey);
    if (remMs > 0) {
      setLockoutSec(Math.ceil(remMs / 1000));
      setError(`Too many failed attempts. Please wait ${Math.ceil(remMs / 1000)} seconds.`);
      return;
    }

    setBusy(true);
    try {
      if (mode === 'admin') {
        const lookup = username.trim().toLowerCase();
        const account = admins.find(
          (a) =>
            a.accountRole === 'admin' &&
            (a.username.toLowerCase() === lookup ||
              (a.email || '').trim().toLowerCase() === lookup)
        );
        const valid = account ? await verifySecret(password, account.password) : false;
        if (!account || !valid) {
          const res = recordFailedLogin(lockoutKey);
          setError(
            res.lockedUntil > 0
              ? 'Too many failed attempts. Admin sign-in locked for 60 seconds.'
              : `Invalid admin email/username or password. (${res.remainingAttempts} attempts left)`
          );
          return;
        }
        clearFailedLogin(lockoutKey);
        onLogin({
          role: 'admin',
          adminId: account.id,
          username: account.username,
          adminName: account.fullName,
          roleTitle: account.roleTitle,
        });
      } else if (mode === 'monitor') {
        const lookup = username.trim().toLowerCase();
        const account = admins.find(
          (a) =>
            a.accountRole === 'monitor' &&
            (a.username.toLowerCase() === lookup ||
              (a.email || '').trim().toLowerCase() === lookup)
        );
        const valid = account ? await verifySecret(password, account.password) : false;
        if (!account || !valid) {
          const res = recordFailedLogin(lockoutKey);
          setError(
            res.lockedUntil > 0
              ? 'Too many failed attempts. Monitor sign-in locked for 60 seconds.'
              : `Invalid monitor email/username or password. (${res.remainingAttempts} attempts left)`
          );
          return;
        }
        clearFailedLogin(lockoutKey);
        onLogin({
          role: 'monitor',
          monitorId: account.id,
          username: account.username,
          monitorName: account.fullName,
          roleTitle: account.roleTitle,
        });
      } else {
        const codeInput = emisCode.trim().toLowerCase();
        const school = schools.find(
          (s) =>
            s.emisCode.trim().toLowerCase() === codeInput ||
            (s.completeCode || '').trim().toLowerCase() === codeInput
        );
        const valid = school ? await verifySecret(password, school.portalPassword) : false;
        if (!school || !valid) {
          const res = recordFailedLogin(lockoutKey);
          setError(
            res.lockedUntil > 0
              ? 'Too many failed attempts. School sign-in locked for 60 seconds.'
              : `Invalid school code or password. (${res.remainingAttempts} attempts left)`
          );
          return;
        }
        clearFailedLogin(lockoutKey);
        onLogin({
          role: 'school',
          schoolId: school.id,
          emisCode: school.emisCode,
          schoolName: school.name,
          principalName: school.principalName || 'Principal',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-white lg:bg-[#F6F7F9] flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Institutional Panel (desktop) */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#0A3BA8] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div>
          <div className="flex items-center gap-3">
            <BrandEmblems size="lg" variant="dark" />
          </div>
          <div className="mt-5">
            <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#9DD6C8]">
              Punjab Education Foundation
            </div>
            <div className="mt-1 text-[22px] font-bold tracking-tight font-display">
              Monitoring PEF
            </div>
          </div>
          <h1 className="mt-8 text-[34px] font-semibold tracking-tight leading-[1.15] text-white">
            Punjab Education Foundation M&amp;E Portal
          </h1>
          <p className="mt-4 text-[15px] text-[#CBE0DC] leading-relaxed max-w-md">
            Three strictly separated portals for PEF Administration, Field Monitors, and Partner Schools—covering all 6 visit types, infrastructure &amp; events forms, CNIC staff records, Email/OTP recovery, and Admin-only evaluation reports.
          </p>
        </div>

        <div className="space-y-4 pt-8 border-t border-white/15 text-[13px] text-[#CBE0DC]">
          <div>
            <div className="font-semibold text-white">Admin Portal</div>
            <div className="mt-0.5">Full oversight, Admin-only Evaluation Reports, Provinces/Districts/Tehsils, PEF Policy Indicators, and unique Monitor/School account management.</div>
          </div>
          <div>
            <div className="font-semibold text-white">Monitor Portal</div>
            <div className="mt-0.5">Conduct Functionality, SIS, Infrastructure, Books Distribution, Inquiry &amp; General visits, verify site &amp; register photos, and review indicators.</div>
          </div>
          <div>
            <div className="font-semibold text-white">School Portal</div>
            <div className="mt-0.5">Submit Ceremony &amp; Events forms, Infrastructure forms, Staff CNIC &amp; Contacts, Main Gate/Building/Boundary/Washroom pics, and Register pics with dates.</div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="flex-1 lg:col-span-7 flex flex-col items-center justify-center px-6 py-8 sm:p-8">
        <div className="w-full max-w-md space-y-6">
          {/* Clean Centered Mobile Emblem & Title */}
          <div className="lg:hidden flex flex-col items-center text-center gap-2 pt-2 pb-1">
            <BrandEmblems size="lg" variant="light" />
            <div className="mt-1">
              <div className="text-[28px] font-bold tracking-wide text-[#334155] font-display leading-tight">
                Monitoring PEF
              </div>
              <p className="mt-1 text-[14px] text-[#4E5B6B]">
                Punjab Education Foundation
              </p>
            </div>
          </div>

          <div className="bg-white lg:border lg:border-[#E2E6EC] rounded-xl lg:p-8 space-y-6">
            <div className="hidden lg:block">
              <h2 className="text-[22px] font-semibold text-[#0F172A] tracking-tight">
                Sign in to continue
              </h2>
              <p className="mt-1 text-[13px] text-[#4E5B6B]">
                Select the portal for your role.
              </p>
            </div>

            {notice && (
              <div className="px-4 py-2.5 rounded-md bg-[#FEF3C7] text-[#92400E] text-[13px] font-medium">
                {notice}
              </div>
            )}

            {/* 3-Portal Role Toggle */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#EEF0F4] rounded-md">
              <button
                type="button"
                onClick={() => switchMode('admin')}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 text-[13px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap px-2 ${
                  mode === 'admin'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#4E5B6B] hover:text-[#0F172A]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Admin
              </button>
              <button
                type="button"
                onClick={() => switchMode('monitor')}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 text-[13px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap px-2 ${
                  mode === 'monitor'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#4E5B6B] hover:text-[#0F172A]'
                }`}
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                Monitor
              </button>
              <button
                type="button"
                onClick={() => switchMode('school')}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 text-[13px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap px-2 ${
                  mode === 'school'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#4E5B6B] hover:text-[#0F172A]'
                }`}
              >
                <SchoolIcon className="w-4 h-4 shrink-0" />
                School
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="px-4 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
                  {error}
                </div>
              )}

              {mode === 'admin' && (
                <div>
                  <label className="block text-[14px] font-semibold text-[#0F172A] mb-1">
                    Email or Username
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter Email or Username"
                    className="w-full min-h-[44px] px-1 lg:px-3.5 py-2 text-[15px] bg-transparent border-0 border-b-2 border-[#0A3BA8]/40 lg:border lg:border-[#CBD3DE] rounded-none lg:rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A3BA8]"
                  />
                </div>
              )}

              {mode === 'monitor' && (
                <div>
                  <label className="block text-[14px] font-semibold text-[#0F172A] mb-1">
                    Email or Username
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter Email or Username"
                    className="w-full min-h-[44px] px-1 lg:px-3.5 py-2 text-[15px] bg-transparent border-0 border-b-2 border-[#0A3BA8]/40 lg:border lg:border-[#CBD3DE] rounded-none lg:rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A3BA8]"
                  />
                </div>
              )}

              {mode === 'school' && (
                <div>
                  <label className="block text-[14px] font-semibold text-[#0F172A] mb-1">
                    School Code or EMIS Code
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="off"
                    value={emisCode}
                    onChange={(e) => setEmisCode(e.target.value)}
                    placeholder="Enter Complete or EMIS Code"
                    className="w-full min-h-[44px] px-1 lg:px-3.5 py-2 text-[15px] font-mono bg-transparent border-0 border-b-2 border-[#0A3BA8]/40 lg:border lg:border-[#CBD3DE] rounded-none lg:rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A3BA8]"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[14px] font-semibold text-[#0F172A]">
                    Password
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setModalMode('confirm');
                        setForgotOpen(true);
                      }}
                      className="text-[12px] font-medium text-[#4E5B6B] hover:text-[#0A3BA8] hover:underline cursor-pointer"
                    >
                      Confirm via OTP
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setModalMode('reset');
                        setForgotOpen(true);
                      }}
                      className="text-[12px] font-medium text-[#0A3BA8] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter Password"
                    className="w-full min-h-[44px] pl-1 lg:pl-3.5 pr-10 py-2 text-[15px] bg-transparent border-0 border-b-2 border-[#0A3BA8]/40 lg:border lg:border-[#CBD3DE] rounded-none lg:rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A3BA8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="pt-3 flex justify-center">
                <button
                  type="submit"
                  disabled={busy || lockoutSec > 0}
                  className="w-full sm:w-auto sm:min-w-[240px] min-h-[48px] inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-[#0A3BA8] text-white text-[15px] font-bold tracking-wider uppercase hover:bg-[#082E82] disabled:opacity-60 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-sm"
                >
                  <Lock className="w-4 h-4" />
                  {lockoutSec > 0
                    ? `Locked (${lockoutSec}s)`
                    : busy
                    ? 'Verifying...'
                    : 'Login'}
                </button>
              </div>
            </form>
          </div>

          {/* Simple One-Tap Mobile App Install Card */}
          <PWAInstallButton variant="card" />

          {/* Keep all Admin, Monitor, and School names, usernames, and codes private before login */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-[12px] text-[#64748B] space-y-1.5">
            <div className="font-semibold text-[#0F172A]">
              {mode === 'admin'
                ? 'Protected Admin Access'
                : mode === 'monitor'
                ? 'Protected Monitor Access'
                : 'Protected School Access'}
            </div>
            <p className="leading-relaxed">
              Account names, usernames, school names, emails, phones, and codes are hidden before sign-in. Only authorized users who know their assigned credentials can access this portal. Sessions lock after 15 minutes of inactivity, and 5 failed attempts trigger a 60-second cooldown.
            </p>
            <p className="leading-relaxed">
              Forgot your password? Use <strong className="text-[#0F172A]">Forgot password?</strong> above to recover via registered <strong className="text-[#0F172A]">Contact OTP</strong>, <strong className="text-[#0F172A]">Email OTP</strong>, Security Question, or Recovery Code.
            </p>
          </div>
        </div>
      </div>

      {forgotOpen && (
        <ForgotPasswordModal
          open={forgotOpen}
          portalMode={mode}
          modalMode={modalMode}
          initialIdentifier={currentIdentifier}
          admins={admins}
          schools={schools}
          onResetAdminPassword={onResetAdminPassword}
          onResetSchoolPassword={onResetSchoolPassword}
          onConfirmAdminContact={onConfirmAdminContact}
          onConfirmSchoolContact={onConfirmSchoolContact}
          onClose={() => setForgotOpen(false)}
        />
      )}
    </div>
  );
}
