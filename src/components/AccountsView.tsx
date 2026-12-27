import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Copy,
  ExternalLink,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  School as SchoolIcon,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminAccount,
  AdminAccountRole,
  DistrictEntry,
  School,
  SchoolCategory,
} from '../types/mne';
import { DEFAULT_PHASES, SCHOOL_CATEGORIES } from '../data/seedData';
import { createDefaultInfrastructure } from '../data/pefPolicies';
import {
  checkAccountUniqueness,
  formatContactPhone,
  generateRecoveryCode,
  generateStrongPassword,
  getRecoverabilityStatus,
  hashSecret,
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  normalizePhoneKey,
  normalizeRecoveryCode,
  validatePasswordStrength,
} from '../utils/security';
import { formatDisplayDate, generateId, todayIso } from '../utils/storage';

interface AccountsViewProps {
  admins: AdminAccount[];
  schools: School[];
  districts: DistrictEntry[];
  currentAdminId: string;
  initialCreateMode?: 'monitor' | 'school' | null;
  onClearInitialCreateMode?: () => void;
  onAddAdmin: (admin: AdminAccount) => void;
  onUpdateAdmin: (admin: AdminAccount) => void;
  onDeleteAdmin: (adminId: string) => void;
  onSaveSchoolRecord: (school: School) => void;
  onAddSchool: () => void;
  onEditSchool: (school: School) => void;
  onUpdateSchool: (school: School) => void;
  onDeleteSchool: (schoolId: string) => void;
  onPreviewSchoolPortal: (schoolId: string) => void;
  onPreviewMonitorPortal: (monitor: AdminAccount) => void;
  onOpenMySecurity?: () => void;
  onNotify: (msg: string) => void;
}

interface HandoffReceipt {
  title: string;
  identifierLabel: string;
  identifierValue: string;
  password: string;
  recoveryCode: string;
}

function getRecoverySummary(opts: {
  email?: string;
  phone?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  hasQuestion: boolean;
  hasCode: boolean;
}) {
  return getRecoverabilityStatus(opts);
}

export function AccountsView({
  admins,
  schools,
  districts,
  currentAdminId,
  initialCreateMode = null,
  onClearInitialCreateMode,
  onAddAdmin,
  onUpdateAdmin,
  onDeleteAdmin,
  onSaveSchoolRecord,
  onAddSchool,
  onEditSchool,
  onUpdateSchool,
  onDeleteSchool,
  onPreviewSchoolPortal,
  onPreviewMonitorPortal,
  onOpenMySecurity,
  onNotify,
}: AccountsViewProps) {
  const [tab, setTab] = useState<'monitors' | 'schools' | 'admins'>('monitors');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | SchoolCategory>('All');
  const [schoolPage, setSchoolPage] = useState(1);
  const SCHOOL_PAGE_SIZE = 50;
  const [pendingDeleteAdminId, setPendingDeleteAdminId] = useState<string | null>(null);
  const [pendingDeleteSchoolId, setPendingDeleteSchoolId] = useState<string | null>(null);

  // One-time credential handoff modal (shown after creating or resetting a login)
  const [handoff, setHandoff] = useState<HandoffReceipt | null>(null);
  const [copiedHandoff, setCopiedHandoff] = useState(false);

  // Monitor / Admin Create or Edit Profile modal state
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminAccount | null>(null);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountPhone, setAccountPhone] = useState('');
  const [password, setPassword] = useState('');
  const [roleTitle, setRoleTitle] = useState('District Field Monitor');
  const [accountRole, setAccountRole] = useState<AdminAccountRole>('monitor');
  const [adminError, setAdminError] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);

  // School Create or Edit Profile/Codes modal state
  const [editingSchoolLogin, setEditingSchoolLogin] = useState<School | null>(null);
  const [isCreatingSchoolLogin, setIsCreatingSchoolLogin] = useState(false);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolPrincipal, setNewSchoolPrincipal] = useState('');
  const [newSchoolEmail, setNewSchoolEmail] = useState('');
  const [newSchoolPhone, setNewSchoolPhone] = useState('');
  const [newSchoolDistrict, setNewSchoolDistrict] = useState(districts[0]?.name || 'Central District');
  const [newSchoolTehsil, setNewSchoolTehsil] = useState(districts[0]?.tehsils[0] || '');
  const [schoolCompleteCode, setSchoolCompleteCode] = useState('');
  const [schoolEmisCode, setSchoolEmisCode] = useState('');
  const [schoolCategory, setSchoolCategory] = useState<SchoolCategory>('FAS');
  const [schoolPhase, setSchoolPhase] = useState('Phase-1');
  const [schoolPassword, setSchoolPassword] = useState('');
  const [schoolLoginError, setSchoolLoginError] = useState('');
  const [schoolBusy, setSchoolBusy] = useState(false);

  // Admin Reset Password modal (works for Monitor, School, or Admin)
  const [resetTarget, setResetTarget] = useState<
    | { kind: 'admin'; record: AdminAccount }
    | { kind: 'school'; record: School }
    | null
  >(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  useEffect(() => {
    if (!initialCreateMode) return;
    if (initialCreateMode === 'monitor') {
      setTab('monitors');
      openCreateAccount('monitor');
    } else if (initialCreateMode === 'school') {
      setTab('schools');
      openCreateSchoolLogin();
    }
    onClearInitialCreateMode?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCreateMode]);

  const monitorAccounts = useMemo(
    () => admins.filter((a) => a.accountRole === 'monitor'),
    [admins]
  );
  const adminAccounts = useMemo(
    () => admins.filter((a) => a.accountRole === 'admin'),
    [admins]
  );

  const openCreateAccount = (role: AdminAccountRole) => {
    setEditingAdmin(null);
    setFullName('');
    setUsername('');
    setAccountEmail('');
    setAccountPhone('');
    setPassword('');
    setAccountRole(role);
    setRoleTitle(role === 'admin' ? 'System Administrator' : 'District Field Monitor');
    setAdminError('');
    setAdminModalOpen(true);
  };

  const openEditAccount = (adm: AdminAccount) => {
    setEditingAdmin(adm);
    setFullName(adm.fullName);
    setUsername(adm.username);
    setAccountEmail(adm.email || '');
    setAccountPhone(adm.phone || '');
    setPassword('');
    setAccountRole(adm.accountRole);
    setRoleTitle(adm.roleTitle);
    setAdminError('');
    setAdminModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    const cleanName = fullName.trim();
    const cleanUser = username.trim().toLowerCase().replace(/\s+/g, '');
    const cleanEmail = normalizeEmail(accountEmail);
    const cleanPhone = accountPhone.trim();
    const rawPass = password.trim();
    const cleanRole =
      roleTitle.trim() ||
      (accountRole === 'admin' ? 'System Administrator' : 'District Field Monitor');

    if (!cleanName || !cleanUser) {
      setAdminError('Full name and username are required.');
      return;
    }
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      setAdminError('Enter a valid email address for OTP/password recovery.');
      return;
    }
    if (cleanPhone && !isValidPhone(cleanPhone)) {
      setAdminError('Enter a valid contact phone number (10–13 digits).');
      return;
    }

    const conflicts = checkAccountUniqueness({
      admins,
      schools,
      excludeAdminId: editingAdmin?.id,
      username: cleanUser,
      email: cleanEmail,
      phone: cleanPhone,
    });
    if (conflicts.username) {
      setAdminError(conflicts.username);
      return;
    }
    if (conflicts.email) {
      setAdminError(conflicts.email);
      return;
    }
    if (conflicts.phone) {
      setAdminError(conflicts.phone);
      return;
    }

    if (
      editingAdmin &&
      editingAdmin.accountRole === 'admin' &&
      accountRole === 'monitor' &&
      adminAccounts.length <= 1
    ) {
      setAdminError('At least one Admin account is required.');
      return;
    }

    if (!editingAdmin) {
      const check = validatePasswordStrength(rawPass, accountRole === 'admin');
      if (!check.ok) {
        setAdminError(check.message);
        return;
      }
    }

    setAdminBusy(true);
    try {
      if (editingAdmin) {
        const emailChanged = cleanEmail !== normalizeEmail(editingAdmin.email);
        const phoneChanged = cleanPhone !== (editingAdmin.phone || '').trim();
        onUpdateAdmin({
          ...editingAdmin,
          fullName: cleanName,
          username: cleanUser,
          email: cleanEmail,
          phone: cleanPhone,
          emailVerified: emailChanged ? false : editingAdmin.emailVerified,
          phoneVerified: phoneChanged ? false : editingAdmin.phoneVerified,
          roleTitle: cleanRole,
          accountRole,
        });
        setAdminModalOpen(false);
      } else {
        const passwordHash = await hashSecret(rawPass);
        const recoveryCode = generateRecoveryCode();
        const recoveryCodeHash = await hashSecret(normalizeRecoveryCode(recoveryCode));
        onAddAdmin({
          id: generateId(accountRole === 'admin' ? 'adm' : 'mon'),
          fullName: cleanName,
          username: cleanUser,
          email: cleanEmail,
          phone: cleanPhone,
          emailVerified: false,
          phoneVerified: false,
          password: passwordHash,
          roleTitle: cleanRole,
          accountRole,
          mustChangePassword: true,
          recoveryCodeHash,
          lastPasswordChange: todayIso(),
        });
        setAdminModalOpen(false);
        setCopiedHandoff(false);
        setHandoff({
          title: `${accountRole === 'admin' ? 'Admin' : 'Monitor'} Login Created`,
          identifierLabel: 'Username',
          identifierValue: cleanUser,
          password: rawPass,
          recoveryCode,
        });
      }
    } finally {
      setAdminBusy(false);
    }
  };

  const openCreateSchoolLogin = () => {
    setIsCreatingSchoolLogin(true);
    setEditingSchoolLogin(null);
    setNewSchoolName('');
    setNewSchoolPrincipal('');
    setNewSchoolEmail('');
    setNewSchoolPhone('');
    setNewSchoolDistrict(districts[0]?.name || 'Central District');
    setNewSchoolTehsil(districts[0]?.tehsils[0] || '');
    setSchoolCompleteCode('');
    setSchoolEmisCode('');
    setSchoolCategory('FAS');
    setSchoolPhase('Phase-1');
    setSchoolPassword('');
    setSchoolLoginError('');
  };

  const openQuickSchoolLogin = (s: School) => {
    setIsCreatingSchoolLogin(false);
    setEditingSchoolLogin(s);
    setNewSchoolName(s.name);
    setNewSchoolPrincipal(s.principalName);
    setNewSchoolEmail(s.principalEmail || '');
    setNewSchoolPhone(s.principalPhone || '');
    setNewSchoolDistrict(s.district);
    setNewSchoolTehsil(s.tehsil);
    setSchoolCompleteCode(s.completeCode || s.emisCode);
    setSchoolEmisCode(s.emisCode);
    setSchoolCategory(s.category || 'FAS');
    setSchoolPhase(s.phase || 'Phase-1');
    setSchoolPassword('');
    setSchoolLoginError('');
  };

  const handleSaveSchoolLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSchoolLoginError('');
    const cleanComplete = schoolCompleteCode.trim();
    const cleanEmis = schoolEmisCode.trim();
    const cleanEmail = normalizeEmail(newSchoolEmail);
    const cleanPhone = newSchoolPhone.trim();
    const rawPass = schoolPassword.trim();

    if (cleanEmail && !isValidEmail(cleanEmail)) {
      setSchoolLoginError('Enter a valid school recovery email address.');
      return;
    }
    if (cleanPhone && !isValidPhone(cleanPhone)) {
      setSchoolLoginError('Enter a valid contact phone number (10–13 digits).');
      return;
    }

    if (isCreatingSchoolLogin) {
      const cleanName = newSchoolName.trim();
      if (!cleanName || !cleanComplete || !cleanEmis) {
        setSchoolLoginError('School name, complete code, and EMIS code are required.');
        return;
      }
      const check = validatePasswordStrength(rawPass, false);
      if (!check.ok) {
        setSchoolLoginError(check.message);
        return;
      }
      const conflicts = checkAccountUniqueness({
        admins,
        schools,
        emisCode: cleanEmis,
        completeCode: cleanComplete,
        email: cleanEmail,
        phone: cleanPhone,
      });
      const firstErr =
        conflicts.completeCode || conflicts.emisCode || conflicts.email || conflicts.phone;
      if (firstErr) {
        setSchoolLoginError(firstErr);
        return;
      }

      setSchoolBusy(true);
      try {
        const passwordHash = await hashSecret(rawPass);
        const recoveryCode = generateRecoveryCode();
        const recoveryCodeHash = await hashSecret(normalizeRecoveryCode(recoveryCode));
        const now = new Date().toISOString();
        const today = todayIso();
        const record: School = {
          id: generateId('sch'),
          emisCode: cleanEmis,
          completeCode: cleanComplete,
          category: schoolCategory,
          phase: schoolPhase.trim() || 'Phase-1',
          portalPassword: passwordHash,
          mustChangePassword: true,
          recoveryCodeHash,
          lastPasswordChange: today,
          name: cleanName,
          level: 'Primary',
          shift: 'Morning',
          genderType: 'Co-Education',
          district: newSchoolDistrict.trim() || 'Central District',
          tehsil: newSchoolTehsil.trim(),
          province: districts.find((d) => d.name === newSchoolDistrict.trim())?.province || 'Punjab',
          unionCouncil: '',
          address: '',
          latitude: null,
          longitude: null,
          establishedYear: null,
          enrollment: 0,
          classrooms: 0,
          functionalClassrooms: 0,
          principalName: newSchoolPrincipal.trim() || 'Principal',
          principalPhone: cleanPhone,
          principalEmail: cleanEmail,
          principalPhoneVerified: false,
          principalEmailVerified: false,
          utilities: {
            electricity: false,
            drinkingWater: false,
            boundaryWall: false,
            washrooms: false,
            scienceLab: false,
            library: false,
          },
          infrastructure: createDefaultInfrastructure(today),
          events: [],
          classesData: [],
          indicators: [],
          lastInspectionDate: today,
          status: 'Needs Attention',
          notes: '',
          createdAt: now,
          updatedAt: now,
        };
        onSaveSchoolRecord(record);
        setIsCreatingSchoolLogin(false);
        setCopiedHandoff(false);
        setHandoff({
          title: 'School Login Created',
          identifierLabel: 'Complete Code / EMIS',
          identifierValue: `${cleanComplete} (or ${cleanEmis})`,
          password: rawPass,
          recoveryCode,
        });
      } finally {
        setSchoolBusy(false);
      }
      return;
    }

    if (!editingSchoolLogin) return;
    if (!cleanComplete || !cleanEmis) {
      setSchoolLoginError('Complete code and EMIS code are required.');
      return;
    }
    const conflicts = checkAccountUniqueness({
      admins,
      schools,
      excludeSchoolId: editingSchoolLogin.id,
      emisCode: cleanEmis,
      completeCode: cleanComplete,
      email: cleanEmail,
      phone: cleanPhone,
    });
    const firstErr =
      conflicts.completeCode || conflicts.emisCode || conflicts.email || conflicts.phone;
    if (firstErr) {
      setSchoolLoginError(firstErr);
      return;
    }
    const emailChanged = cleanEmail !== normalizeEmail(editingSchoolLogin.principalEmail);
    const phoneChanged = cleanPhone !== (editingSchoolLogin.principalPhone || '').trim();
    onUpdateSchool({
      ...editingSchoolLogin,
      completeCode: cleanComplete,
      emisCode: cleanEmis,
      principalEmail: cleanEmail,
      principalPhone: cleanPhone,
      principalEmailVerified: emailChanged ? false : editingSchoolLogin.principalEmailVerified,
      principalPhoneVerified: phoneChanged ? false : editingSchoolLogin.principalPhoneVerified,
      category: schoolCategory,
      phase: schoolPhase.trim() || 'Phase-1',
      updatedAt: new Date().toISOString(),
    });
    onNotify(`Updated codes & recovery contacts for ${editingSchoolLogin.name}`);
    setEditingSchoolLogin(null);
  };

  const openResetModal = (
    target: { kind: 'admin'; record: AdminAccount } | { kind: 'school'; record: School }
  ) => {
    setResetTarget(target);
    setResetPassword('');
    setResetError('');
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError('');

    const isAdminAccount =
      resetTarget.kind === 'admin' && resetTarget.record.accountRole === 'admin';
    const check = validatePasswordStrength(resetPassword.trim(), isAdminAccount);
    if (!check.ok) {
      setResetError(check.message);
      return;
    }

    setResetBusy(true);
    try {
      const rawPass = resetPassword.trim();
      const nextHash = await hashSecret(rawPass);
      const recoveryCode = generateRecoveryCode();
      const recoveryCodeHash = await hashSecret(normalizeRecoveryCode(recoveryCode));

      if (resetTarget.kind === 'admin') {
        onUpdateAdmin({
          ...resetTarget.record,
          password: nextHash,
          recoveryCodeHash,
          mustChangePassword: resetTarget.record.id !== currentAdminId,
          lastPasswordChange: todayIso(),
        });
        setCopiedHandoff(false);
        setHandoff({
          title: `Password Reset: ${resetTarget.record.fullName}`,
          identifierLabel: 'Username',
          identifierValue: resetTarget.record.username,
          password: rawPass,
          recoveryCode,
        });
      } else {
        onUpdateSchool({
          ...resetTarget.record,
          portalPassword: nextHash,
          recoveryCodeHash,
          mustChangePassword: true,
          lastPasswordChange: todayIso(),
          updatedAt: new Date().toISOString(),
        });
        setCopiedHandoff(false);
        setHandoff({
          title: `Password Reset: ${resetTarget.record.name}`,
          identifierLabel: 'Complete Code / EMIS',
          identifierValue: `${resetTarget.record.completeCode || resetTarget.record.emisCode} (or ${resetTarget.record.emisCode})`,
          password: rawPass,
          recoveryCode,
        });
      }
      setResetTarget(null);
    } finally {
      setResetBusy(false);
    }
  };

  const activeStaffList = tab === 'admins' ? adminAccounts : monitorAccounts;

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeStaffList;
    return activeStaffList.filter(
      (a) =>
        a.fullName.toLowerCase().includes(q) ||
        a.username.toLowerCase().includes(q) ||
        a.roleTitle.toLowerCase().includes(q)
    );
  }, [activeStaffList, search]);

  const filteredSchools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schools.filter((s) => {
      if (categoryFilter !== 'All' && s.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.completeCode || '').toLowerCase().includes(q) ||
        s.emisCode.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.phase || '').toLowerCase().includes(q) ||
        s.district.toLowerCase().includes(q) ||
        s.tehsil.toLowerCase().includes(q)
      );
    });
  }, [schools, search, categoryFilter]);

  const schoolTotalPages = Math.max(1, Math.ceil(filteredSchools.length / SCHOOL_PAGE_SIZE));
  const safeSchoolPage = Math.min(schoolPage, schoolTotalPages);
  const pagedSchools = useMemo(
    () =>
      filteredSchools.slice(
        (safeSchoolPage - 1) * SCHOOL_PAGE_SIZE,
        safeSchoolPage * SCHOOL_PAGE_SIZE
      ),
    [filteredSchools, safeSchoolPage]
  );

  const uniquenessAudit = useMemo(() => {
    const emailOwners = new Map<string, number>();
    const phoneOwners = new Map<string, number>();
    let totalAccounts = 0;
    let recoverableCount = 0;
    let missingContactCount = 0;

    for (const a of admins) {
      totalAccounts++;
      const em = normalizeEmail(a.email);
      const ph = normalizePhoneKey(a.phone);
      if (em) emailOwners.set(em, (emailOwners.get(em) || 0) + 1);
      if (ph) phoneOwners.set(ph, (phoneOwners.get(ph) || 0) + 1);
      const r = getRecoverabilityStatus({
        email: a.email,
        phone: a.phone,
        emailVerified: a.emailVerified,
        phoneVerified: a.phoneVerified,
        hasQuestion: Boolean(a.securityQuestion && a.securityAnswerHash),
        hasCode: Boolean(a.recoveryCodeHash),
      });
      if (r.score > 0) recoverableCount++;
      if (!r.hasContact) missingContactCount++;
    }
    for (const s of schools) {
      totalAccounts++;
      const em = normalizeEmail(s.principalEmail);
      const ph = normalizePhoneKey(s.principalPhone);
      if (em) emailOwners.set(em, (emailOwners.get(em) || 0) + 1);
      if (ph) phoneOwners.set(ph, (phoneOwners.get(ph) || 0) + 1);
      const r = getRecoverabilityStatus({
        email: s.principalEmail,
        phone: s.principalPhone,
        emailVerified: s.principalEmailVerified,
        phoneVerified: s.principalPhoneVerified,
        hasQuestion: Boolean(s.securityQuestion && s.securityAnswerHash),
        hasCode: Boolean(s.recoveryCodeHash),
      });
      if (r.score > 0) recoverableCount++;
      if (!r.hasContact) missingContactCount++;
    }

    const dupEmails = Array.from(emailOwners.values()).filter((n) => n > 1).length;
    const dupPhones = Array.from(phoneOwners.values()).filter((n) => n > 1).length;
    return {
      totalAccounts,
      recoverableCount,
      missingContactCount,
      dupCount: dupEmails + dupPhones,
    };
  }, [admins, schools]);

  const canDeleteStaff = (a: AdminAccount) => {
    if (a.id === currentAdminId) return false;
    if (a.accountRole === 'admin' && adminAccounts.length <= 1) return false;
    return true;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <h1 className="text-[24px] sm:text-[26px] font-semibold tracking-tight text-[#0F172A]">
            Portal Logins &amp; Security
          </h1>
          <p className="mt-1 text-[14px] text-[#4E5B6B]">
            Passwords are stored as salted hashes and never shown in plain text. Create, reset, preview, or delete Monitor, School, and Admin logins here.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenMySecurity && (
            <button
              type="button"
              onClick={onOpenMySecurity}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-4 h-4 text-[#0F5C4E]" />
              My Password
            </button>
          )}
          <button
            type="button"
            onClick={() => openCreateAccount('monitor')}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Monitor Login
          </button>
          <button
            type="button"
            onClick={openCreateSchoolLogin}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#0F5C4E] bg-[#EAF3F1] text-[#0F5C4E] text-[13px] font-medium hover:bg-[#D7EBE6] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New School Login
          </button>
          {tab === 'admins' && (
            <button
              type="button"
              onClick={() => openCreateAccount('admin')}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Admin
            </button>
          )}
        </div>
      </div>

      {/* Global Uniqueness & Recoverability Audit Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6EC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EC]">
        <div className="p-4">
          <div className="text-[12px] text-[#64748B]">Total Official Logins</div>
          <div className="mt-1 text-[22px] font-semibold font-mono tabular-nums text-[#0F172A]">
            {uniquenessAudit.totalAccounts}
          </div>
        </div>
        <div className="p-4 border-l lg:border-l-0 border-[#E2E6EC]">
          <div className="text-[12px] text-[#64748B]">Recoverable Accounts</div>
          <div className="mt-1 text-[22px] font-semibold font-mono tabular-nums text-[#15803D]">
            {uniquenessAudit.recoverableCount} / {uniquenessAudit.totalAccounts}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[12px] text-[#64748B]">Missing Email / OTP Phone</div>
          <div className={`mt-1 text-[22px] font-semibold font-mono tabular-nums ${uniquenessAudit.missingContactCount > 0 ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
            {uniquenessAudit.missingContactCount}
          </div>
        </div>
        <div className="p-4 border-l lg:border-l-0 border-[#E2E6EC]">
          <div className="text-[12px] text-[#64748B]">Duplicate Contact Conflicts</div>
          <div className={`mt-1 text-[22px] font-semibold font-mono tabular-nums ${uniquenessAudit.dupCount > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>
            {uniquenessAudit.dupCount === 0 ? '0 (Unique)' : uniquenessAudit.dupCount}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-[#E2E6EC] text-[14px] overflow-x-auto">
        <button
          type="button"
          onClick={() => {
            setTab('monitors');
            setSearch('');
          }}
          className={`pb-3 inline-flex items-center gap-2 font-medium border-b-2 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap ${
            tab === 'monitors'
              ? 'border-[#0F5C4E] text-[#0F5C4E]'
              : 'border-transparent text-[#4E5B6B] hover:text-[#0F172A]'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          Monitor Logins ({monitorAccounts.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('schools');
            setSearch('');
          }}
          className={`pb-3 inline-flex items-center gap-2 font-medium border-b-2 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap ${
            tab === 'schools'
              ? 'border-[#0F5C4E] text-[#0F5C4E]'
              : 'border-transparent text-[#4E5B6B] hover:text-[#0F172A]'
          }`}
        >
          <SchoolIcon className="w-4 h-4" />
          School Logins ({schools.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('admins');
            setSearch('');
          }}
          className={`pb-3 inline-flex items-center gap-2 font-medium border-b-2 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap ${
            tab === 'admins'
              ? 'border-[#0F5C4E] text-[#0F5C4E]'
              : 'border-transparent text-[#4E5B6B] hover:text-[#0F172A]'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          Admin Logins ({adminAccounts.length})
        </button>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === 'schools'
                ? 'Search school name, complete code, EMIS, category, phase, or district...'
                : tab === 'monitors'
                ? 'Search monitor name, username, or role...'
                : 'Search admin name, username, or role...'
            }
            className="w-full min-h-[42px] pl-9 pr-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30 focus:border-[#0F5C4E]"
          />
        </div>
        {tab === 'schools' && (
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | SchoolCategory)}
            aria-label="Filter by category"
            className="min-h-[42px] px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md text-[#0F172A]"
          >
            <option value="All">All Categories</option>
            {SCHOOL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Monitor / Admin Accounts */}
      {(tab === 'monitors' || tab === 'admins') && (
        <div className="space-y-3">
          {filteredAccounts.length === 0 ? (
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-10 text-center text-[14px] text-[#64748B]">
              No matching accounts found.
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {filteredAccounts.map((a) => {
                  const isSelf = a.id === currentAdminId;
                  const deletable = canDeleteStaff(a);
                  const isConfirming = pendingDeleteAdminId === a.id;
                  const recovery = getRecoverySummary({
                    email: a.email,
                    phone: a.phone,
                    emailVerified: a.emailVerified,
                    phoneVerified: a.phoneVerified,
                    hasQuestion: Boolean(a.securityQuestion && a.securityAnswerHash),
                    hasCode: Boolean(a.recoveryCodeHash),
                  });
                  return (
                    <div key={a.id} className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-[15px] text-[#0F172A]">
                            {a.fullName}
                            {isSelf && (
                              <span className="ml-2 text-[11px] font-medium text-[#0F5C4E]">
                                (Active)
                              </span>
                            )}
                          </div>
                          <div className="text-[12px] text-[#64748B]">
                            {a.roleTitle} · <span className="font-mono text-[#0F172A]">{a.username}</span>
                          </div>
                        </div>
                        {tab === 'monitors' && (
                          <button
                            type="button"
                            onClick={() => onPreviewMonitorPortal(a)}
                            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] hover:underline cursor-pointer shrink-0"
                          >
                            Preview
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-[#EEF0F4] text-[12px]">
                        <div>
                          <div className="text-[#64748B]">Password</div>
                          <div className={`font-medium mt-0.5 ${a.mustChangePassword ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
                            {a.mustChangePassword ? 'Reset Pending' : 'Protected'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#64748B]">Recovery ({recovery.level})</div>
                          <div className={`mt-0.5 font-medium ${recovery.level === 'Strong' ? 'text-[#15803D]' : recovery.level === 'Partial' ? 'text-[#B45309]' : 'text-[#B91C1C]'}`}>
                            {recovery.label}
                          </div>
                          {(a.email || a.phone) && (
                            <div className="text-[11px] font-mono text-[#64748B] truncate mt-0.5">
                              {a.phone || ''}{a.phone && a.email ? ' · ' : ''}{a.email || ''}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[12px]">
                        <button
                          type="button"
                          onClick={() =>
                            isSelf && onOpenMySecurity
                              ? onOpenMySecurity()
                              : openResetModal({ kind: 'admin', record: a })
                          }
                          className="inline-flex items-center gap-1 text-[#0F5C4E] font-medium cursor-pointer min-h-[36px]"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          {isSelf ? 'Change Password' : 'Reset Password'}
                        </button>
                        {isConfirming ? (
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteAdmin(a.id);
                                setPendingDeleteAdminId(null);
                              }}
                              className="font-medium text-[#B91C1C] cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteAdminId(null)}
                              className="text-[#4E5B6B] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditAccount(a)}
                              aria-label={`Edit ${a.fullName}`}
                              className="p-2 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={!deletable}
                              onClick={() => setPendingDeleteAdminId(a.id)}
                              aria-label={`Delete ${a.fullName}`}
                              className="p-2 rounded text-[#4E5B6B] hover:text-[#B91C1C] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                        <th className="py-3 px-6">{tab === 'monitors' ? 'Monitor Name' : 'Admin Name'}</th>
                        <th className="py-3 px-4">Username</th>
                        <th className="py-3 px-4">Password Status</th>
                        <th className="py-3 px-4">Recovery</th>
                        <th className="py-3 px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF0F4] text-[13px]">
                      {filteredAccounts.map((a) => {
                        const isSelf = a.id === currentAdminId;
                        const deletable = canDeleteStaff(a);
                        const isConfirming = pendingDeleteAdminId === a.id;
                        const recovery = getRecoverySummary({
                          email: a.email,
                          phone: a.phone,
                          emailVerified: a.emailVerified,
                          phoneVerified: a.phoneVerified,
                          hasQuestion: Boolean(a.securityQuestion && a.securityAnswerHash),
                          hasCode: Boolean(a.recoveryCodeHash),
                        });
                        return (
                          <tr key={a.id} className="hover:bg-[#F6F7F9]">
                            <td className="py-3.5 px-6">
                              <div className="font-medium text-[#0F172A]">
                                {a.fullName}
                                {isSelf && (
                                  <span className="ml-2 text-[11px] font-medium text-[#0F5C4E]">
                                    (Active)
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#64748B]">{a.roleTitle}</div>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[#0F172A]">
                              <div>{a.username}</div>
                              {(a.email || a.phone) && (
                                <div className="text-[11px] text-[#64748B] font-sans mt-0.5">
                                  {a.phone || 'No phone'} · {a.email || 'No email'}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className={`font-medium ${a.mustChangePassword ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
                                {a.mustChangePassword ? 'Reset Pending' : 'Protected'}
                              </div>
                              {a.lastPasswordChange && (
                                <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                                  Updated {formatDisplayDate(a.lastPasswordChange)}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className={`font-medium text-[12px] ${recovery.level === 'Strong' ? 'text-[#15803D]' : recovery.level === 'Partial' ? 'text-[#B45309]' : 'text-[#B91C1C]'}`}>
                                {recovery.level} ({recovery.score}/4)
                              </div>
                              <div className="text-[11px] text-[#64748B]">{recovery.label}</div>
                            </td>
                            <td className="py-3.5 px-6 text-right whitespace-nowrap">
                              {isConfirming ? (
                                <div className="inline-flex items-center gap-2 text-[12px]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteAdmin(a.id);
                                      setPendingDeleteAdminId(null);
                                    }}
                                    className="font-medium text-[#B91C1C] hover:underline cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteAdminId(null)}
                                    className="text-[#4E5B6B] hover:underline cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  {tab === 'monitors' && (
                                    <button
                                      type="button"
                                      onClick={() => onPreviewMonitorPortal(a)}
                                      className="mr-1 inline-flex items-center gap-1 px-2.5 py-1 rounded text-[12px] font-medium text-[#0F5C4E] bg-[#EAF3F1] hover:bg-[#D7EBE6] cursor-pointer"
                                    >
                                      Open Portal
                                      <ExternalLink className="w-3 h-3" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      isSelf && onOpenMySecurity
                                        ? onOpenMySecurity()
                                        : openResetModal({ kind: 'admin', record: a })
                                    }
                                    aria-label={`Reset password for ${a.fullName}`}
                                    title={isSelf ? 'Change my password' : 'Reset password & recovery code'}
                                    className="p-1.5 rounded text-[#4E5B6B] hover:text-[#0F5C4E] hover:bg-[#EAF3F1] cursor-pointer"
                                  >
                                    <KeyRound className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditAccount(a)}
                                    aria-label={`Edit ${a.fullName}`}
                                    className="p-1.5 rounded text-[#4E5B6B] hover:text-[#0F172A] hover:bg-[#EEF0F4] cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!deletable}
                                    onClick={() => setPendingDeleteAdminId(a.id)}
                                    aria-label={`Delete ${a.fullName}`}
                                    className="p-1.5 rounded text-[#4E5B6B] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* School Accounts */}
      {tab === 'schools' && (
        <div className="space-y-3">
          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredSchools.length === 0 ? (
              <div className="bg-white border border-[#E2E6EC] rounded-lg p-8 text-center text-[14px] text-[#64748B]">
                No schools match your search.
              </div>
            ) : (
              pagedSchools.map((s) => {
                const isConfirming = pendingDeleteSchoolId === s.id;
                const recovery = getRecoverySummary({
                  email: s.principalEmail,
                  phone: s.principalPhone,
                  emailVerified: s.principalEmailVerified,
                  phoneVerified: s.principalPhoneVerified,
                  hasQuestion: Boolean(s.securityQuestion && s.securityAnswerHash),
                  hasCode: Boolean(s.recoveryCodeHash),
                });
                return (
                  <div key={s.id} className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[15px] text-[#0F172A]">{s.name}</div>
                        <div className="text-[12px] text-[#64748B] mt-0.5">
                          {s.category} · {s.phase} · {s.district}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onPreviewSchoolPortal(s.id)}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] hover:underline cursor-pointer shrink-0"
                      >
                        Open
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-[#EEF0F4] text-[12px]">
                      <div>
                        <div className="text-[#64748B]">Complete Code</div>
                        <div className="font-mono text-[#0F172A] mt-0.5 break-all">
                          {s.completeCode || s.emisCode}
                        </div>
                        <div className="font-mono text-[11px] text-[#64748B]">EMIS {s.emisCode}</div>
                      </div>
                      <div>
                        <div className="text-[#64748B]">Password &amp; Recovery</div>
                        <div className={`font-medium mt-0.5 ${s.mustChangePassword ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
                          {s.mustChangePassword ? 'Reset Pending' : 'Protected'}
                        </div>
                        <div className={`text-[11px] font-medium ${recovery.level === 'Strong' ? 'text-[#15803D]' : recovery.level === 'Partial' ? 'text-[#B45309]' : 'text-[#B91C1C]'}`}>
                          {recovery.level}: {recovery.label}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[12px]">
                      <button
                        type="button"
                        onClick={() => openResetModal({ kind: 'school', record: s })}
                        className="inline-flex items-center gap-1 text-[#0F5C4E] font-medium cursor-pointer min-h-[36px]"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Reset Password
                      </button>
                      {isConfirming ? (
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteSchool(s.id);
                              setPendingDeleteSchoolId(null);
                            }}
                            className="font-medium text-[#B91C1C] cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteSchoolId(null)}
                            className="text-[#4E5B6B] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openQuickSchoolLogin(s)}
                            aria-label={`Edit codes for ${s.name}`}
                            className="p-2 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteSchoolId(s.id)}
                            aria-label={`Delete ${s.name}`}
                            className="p-2 rounded text-[#4E5B6B] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                    <th className="py-3 px-6">School</th>
                    <th className="py-3 px-4">Complete Code &amp; EMIS</th>
                    <th className="py-3 px-4">Category / Phase</th>
                    <th className="py-3 px-4">Password Status</th>
                    <th className="py-3 px-4">Recovery</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F4] text-[13px]">
                  {filteredSchools.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-6 text-center text-[#64748B]">
                        No schools match your search.
                      </td>
                    </tr>
                  ) : (
                    pagedSchools.map((s) => {
                      const isConfirming = pendingDeleteSchoolId === s.id;
                      const recovery = getRecoverySummary({
                        email: s.principalEmail,
                        phone: s.principalPhone,
                        emailVerified: s.principalEmailVerified,
                        phoneVerified: s.principalPhoneVerified,
                        hasQuestion: Boolean(s.securityQuestion && s.securityAnswerHash),
                        hasCode: Boolean(s.recoveryCodeHash),
                      });
                      return (
                        <tr key={s.id} className="hover:bg-[#F6F7F9]">
                          <td className="py-3.5 px-6">
                            <div className="font-medium text-[#0F172A]">{s.name}</div>
                            <button
                              type="button"
                              onClick={() => onEditSchool(s)}
                              className="text-[11px] text-[#0F5C4E] hover:underline cursor-pointer"
                            >
                              Full school profile
                            </button>
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums">
                            <div className="text-[#0F172A] font-medium">
                              {s.completeCode || s.emisCode}
                            </div>
                            <div className="text-[11px] text-[#64748B]">EMIS {s.emisCode}</div>
                            {(s.principalPhone || s.principalEmail) && (
                              <div className="text-[11px] text-[#64748B] font-sans mt-0.5">
                                {s.principalPhone || 'No phone'} · {s.principalEmail || 'No email'}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-[#0F172A]">
                            <span className="font-semibold">{s.category}</span>
                            <span className="mx-1.5 text-[#CBD3DE]">·</span>
                            <span className="text-[#4E5B6B]">{s.phase}</span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className={`font-medium ${s.mustChangePassword ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
                              {s.mustChangePassword ? 'Reset Pending' : 'Protected'}
                            </div>
                            {s.lastPasswordChange && (
                              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                                Updated {formatDisplayDate(s.lastPasswordChange)}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className={`font-medium text-[12px] ${recovery.level === 'Strong' ? 'text-[#15803D]' : recovery.level === 'Partial' ? 'text-[#B45309]' : 'text-[#B91C1C]'}`}>
                              {recovery.level} ({recovery.score}/4)
                            </div>
                            <div className="text-[11px] text-[#64748B]">{recovery.label}</div>
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            {isConfirming ? (
                              <div className="inline-flex items-center gap-2 text-[12px]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteSchool(s.id);
                                    setPendingDeleteSchoolId(null);
                                  }}
                                  className="font-medium text-[#B91C1C] hover:underline cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteSchoolId(null)}
                                  className="text-[#4E5B6B] hover:underline cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onPreviewSchoolPortal(s.id)}
                                  className="mr-1 inline-flex items-center gap-1 px-2.5 py-1 rounded text-[12px] font-medium text-[#0F5C4E] bg-[#EAF3F1] hover:bg-[#D7EBE6] cursor-pointer"
                                >
                                  Open Portal
                                  <ExternalLink className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openResetModal({ kind: 'school', record: s })}
                                  aria-label={`Reset password for ${s.name}`}
                                  title="Reset password & recovery code"
                                  className="p-1.5 rounded text-[#4E5B6B] hover:text-[#0F5C4E] hover:bg-[#EAF3F1] cursor-pointer"
                                >
                                  <KeyRound className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openQuickSchoolLogin(s)}
                                  aria-label={`Edit codes for ${s.name}`}
                                  className="p-1.5 rounded text-[#4E5B6B] hover:text-[#0F172A] hover:bg-[#EEF0F4] cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteSchoolId(s.id)}
                                  aria-label={`Delete ${s.name}`}
                                  className="p-1.5 rounded text-[#4E5B6B] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/50 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {filteredSchools.length > SCHOOL_PAGE_SIZE && (
            <div className="bg-white border border-[#E2E6EC] rounded-lg px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
              <span className="text-[#4E5B6B] font-mono tabular-nums">
                Showing {(safeSchoolPage - 1) * SCHOOL_PAGE_SIZE + 1}–
                {Math.min(safeSchoolPage * SCHOOL_PAGE_SIZE, filteredSchools.length)} of{' '}
                {filteredSchools.length} schools
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeSchoolPage <= 1}
                  onClick={() => setSchoolPage((p) => Math.max(1, p - 1))}
                  className="min-h-[34px] px-3 py-1 rounded border border-[#CBD3DE] bg-white text-[#334155] font-medium hover:bg-[#F6F7F9] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="font-mono tabular-nums text-[#0F172A] px-1">
                  Page {safeSchoolPage} / {schoolTotalPages}
                </span>
                <button
                  type="button"
                  disabled={safeSchoolPage >= schoolTotalPages}
                  onClick={() => setSchoolPage((p) => Math.min(schoolTotalPages, p + 1))}
                  className="min-h-[34px] px-3 py-1 rounded border border-[#CBD3DE] bg-white text-[#334155] font-medium hover:bg-[#F6F7F9] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Monitor / Admin Create or Edit Modal */}
      {adminModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-white rounded-lg border border-[#E2E6EC] shadow-xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-[#0F172A]">
                {editingAdmin
                  ? `Edit ${accountRole === 'admin' ? 'Admin' : 'Monitor'} Profile`
                  : `Create ${accountRole === 'admin' ? 'Admin' : 'Monitor'} Login`}
              </h2>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAccount} className="p-5 space-y-4">
              {adminError && (
                <div className="px-3.5 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
                  {adminError}
                </div>
              )}
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  Portal Access Type *
                </label>
                <select
                  value={accountRole}
                  onChange={(e) => {
                    const next = e.target.value as AdminAccountRole;
                    setAccountRole(next);
                    if (!editingAdmin) {
                      setRoleTitle(next === 'admin' ? 'System Administrator' : 'District Field Monitor');
                    }
                  }}
                  className="w-full min-h-[42px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md"
                >
                  <option value="monitor">Monitor Portal (Field Inspection)</option>
                  <option value="admin">Admin Portal (Full Control of Both Sides)</option>
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Bilal Hassan"
                  className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  Role Title
                </label>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="e.g. District Field Monitor"
                  className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  Login Username (Unique) *
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. bilal"
                  className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-medium text-[#334155] mb-1">
                    Recovery Email (Unique)
                  </label>
                  <input
                    type="email"
                    value={accountEmail}
                    onChange={(e) => setAccountEmail(e.target.value)}
                    placeholder="user@pef.edu.pk"
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#334155] mb-1">
                    Contact Phone / OTP (Unique)
                  </label>
                  <input
                    type="tel"
                    value={accountPhone}
                    onChange={(e) => setAccountPhone(formatContactPhone(e.target.value))}
                    placeholder="0300-1234567"
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
                  />
                </div>
              </div>
              {!editingAdmin && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[13px] font-medium text-[#334155]">
                      Initial Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => setPassword(generateStrongPassword(12))}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={accountRole === 'admin' ? 'Min 8 chars, letters & numbers' : 'Min 6 chars, letters & numbers'}
                    className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
                  />
                </div>
              )}
              <div className="pt-3 border-t border-[#E2E6EC] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdminModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adminBusy}
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer"
                >
                  {adminBusy ? 'Saving...' : editingAdmin ? 'Save Changes' : 'Create Login'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fast Create / Edit School Codes Modal */}
      {(isCreatingSchoolLogin || editingSchoolLogin) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-md bg-white rounded-lg border border-[#E2E6EC] shadow-xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <h2 className="text-[17px] font-semibold text-[#0F172A] truncate">
                  {isCreatingSchoolLogin ? 'Create School Login' : 'Edit School Codes'}
                </h2>
                <p className="text-[12px] text-[#64748B] truncate">
                  {isCreatingSchoolLogin
                    ? 'Generates a hashed login and one-time backup recovery code.'
                    : editingSchoolLogin?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCreatingSchoolLogin(false);
                  setEditingSchoolLogin(null);
                }}
                aria-label="Close"
                className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSchoolLogin} className="p-5 space-y-3.5">
              {schoolLoginError && (
                <div className="px-3.5 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
                  {schoolLoginError}
                </div>
              )}

              {isCreatingSchoolLogin && (
                <>
                  <div>
                    <label className="block text-[13px] font-medium text-[#334155] mb-1">
                      School Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={newSchoolName}
                      onChange={(e) => setNewSchoolName(e.target.value)}
                      placeholder="e.g. Iqbal Town Girls School"
                      className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[13px] font-medium text-[#334155] mb-1">
                        District
                      </label>
                      <input
                        type="text"
                        list="quick-district-options"
                        value={newSchoolDistrict}
                        onChange={(e) => setNewSchoolDistrict(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                      />
                      <datalist id="quick-district-options">
                        {districts.map((d) => (
                          <option key={d.id} value={d.name} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#334155] mb-1">
                        Tehsil
                      </label>
                      <input
                        type="text"
                        value={newSchoolTehsil}
                        onChange={(e) => setNewSchoolTehsil(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium text-[#334155] mb-1">
                      Principal Name
                    </label>
                    <input
                      type="text"
                      value={newSchoolPrincipal}
                      onChange={(e) => setNewSchoolPrincipal(e.target.value)}
                      placeholder="Optional"
                      className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  School Complete Code *
                </label>
                <input
                  type="text"
                  required
                  value={schoolCompleteCode}
                  onChange={(e) => setSchoolCompleteCode(e.target.value)}
                  placeholder="e.g. 31201465-FAS-P1"
                  className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  EMIS Code (Unique) *
                </label>
                <input
                  type="text"
                  required
                  value={schoolEmisCode}
                  onChange={(e) => setSchoolEmisCode(e.target.value)}
                  placeholder="e.g. 31201465"
                  className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-medium text-[#334155] mb-1">
                    Recovery Email (Unique)
                  </label>
                  <input
                    type="email"
                    value={newSchoolEmail}
                    onChange={(e) => setNewSchoolEmail(e.target.value)}
                    placeholder="school@pef-partner.edu.pk"
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#334155] mb-1">
                    Contact Phone / OTP (Unique)
                  </label>
                  <input
                    type="tel"
                    value={newSchoolPhone}
                    onChange={(e) => setNewSchoolPhone(formatContactPhone(e.target.value))}
                    placeholder="0300-1234567"
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-medium text-[#334155] mb-1">
                    Category
                  </label>
                  <select
                    value={schoolCategory}
                    onChange={(e) => setSchoolCategory(e.target.value as SchoolCategory)}
                    className="w-full min-h-[42px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md"
                  >
                    {SCHOOL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#334155] mb-1">
                    Phase
                  </label>
                  <input
                    type="text"
                    list="quick-phase-options"
                    value={schoolPhase}
                    onChange={(e) => setSchoolPhase(e.target.value)}
                    placeholder="Phase-1"
                    className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                  />
                  <datalist id="quick-phase-options">
                    {DEFAULT_PHASES.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
              </div>

              {isCreatingSchoolLogin && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[13px] font-medium text-[#334155]">
                      Initial Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => setSchoolPassword(generateStrongPassword(10))}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={schoolPassword}
                    onChange={(e) => setSchoolPassword(e.target.value)}
                    placeholder="Min 6 chars, letters & numbers"
                    className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
                  />
                </div>
              )}

              {isCreatingSchoolLogin && (
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingSchoolLogin(false);
                    onAddSchool();
                  }}
                  className="text-[12px] text-[#0F5C4E] font-medium hover:underline cursor-pointer"
                >
                  Or register full school profile with GPS &amp; utilities
                </button>
              )}

              <div className="pt-3 border-t border-[#E2E6EC] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingSchoolLogin(false);
                    setEditingSchoolLogin(null);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={schoolBusy}
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer"
                >
                  {schoolBusy
                    ? 'Saving...'
                    : isCreatingSchoolLogin
                    ? 'Create School Login'
                    : 'Save Codes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-lg border border-[#E2E6EC] shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[17px] font-semibold text-[#0F172A] truncate">
                  Reset Password
                </h2>
                <p className="text-[12px] text-[#64748B] truncate">
                  {resetTarget.kind === 'admin'
                    ? resetTarget.record.fullName
                    : resetTarget.record.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                aria-label="Close"
                className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmResetPassword} className="p-5 space-y-4">
              {resetError && (
                <div className="px-3.5 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
                  {resetError}
                </div>
              )}
              <p className="text-[13px] text-[#4E5B6B] leading-relaxed">
                This sets a new hashed temporary password and issues a fresh backup recovery code for the user. They will be prompted to update their password after signing in.
              </p>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[13px] font-medium text-[#334155]">
                    New Temporary Password *
                  </label>
                  <button
                    type="button"
                    onClick={() => setResetPassword(generateStrongPassword(12))}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Generate Strong
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="Letters and numbers required"
                  className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div className="pt-3 border-t border-[#E2E6EC] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer"
                >
                  {resetBusy ? 'Resetting...' : 'Save Reset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* One-Time Credential Handoff Modal */}
      {handoff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-lg border border-[#E2E6EC] shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E6EC] bg-[#EAF3F1]/60 flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#0F172A]">{handoff.title}</h2>
              <button
                type="button"
                onClick={() => setHandoff(null)}
                aria-label="Close"
                className="p-1.5 rounded text-[#4E5B6B] hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-[13px] text-[#4E5B6B] leading-relaxed">
                Copy and share these credentials privately right now. After closing this dialog, the password and recovery code are stored only as hashes and cannot be viewed again.
              </p>
              <div className="bg-[#FAFBFD] border border-[#E2E6EC] rounded-md p-4 space-y-2.5 text-[13px]">
                <div>
                  <div className="text-[11px] text-[#64748B]">{handoff.identifierLabel}</div>
                  <div className="font-mono font-semibold text-[#0F172A] break-all">
                    {handoff.identifierValue}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Password</div>
                  <div className="font-mono font-semibold text-[#0F172A] break-all">
                    {handoff.password}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#64748B]">Backup Recovery Code (for Forgot Password)</div>
                  <div className="font-mono font-bold text-[#0F5C4E] tracking-wider">
                    {handoff.recoveryCode}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const msg = `${handoff.title}\n${handoff.identifierLabel}: ${handoff.identifierValue}\nPassword: ${handoff.password}\nRecovery Code: ${handoff.recoveryCode}`;
                    navigator.clipboard?.writeText(msg).then(() => {
                      setCopiedHandoff(true);
                      onNotify('Copied credentials to clipboard');
                    });
                  }}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#0F5C4E] text-[#0F5C4E] bg-[#EAF3F1] text-[13px] font-medium cursor-pointer"
                >
                  {copiedHandoff ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedHandoff ? 'Copied' : 'Copy Details'}
                </button>
                <button
                  type="button"
                  onClick={() => setHandoff(null)}
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
