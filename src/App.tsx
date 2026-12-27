import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckSquare,
  ClipboardCheck,
  Database,
  FileBarChart2,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  School as SchoolIcon,
  ShieldAlert,
  Smartphone,
  Upload,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { AccountsView } from './components/AccountsView';
import { BackupModal } from './components/BackupModal';
import { BrandEmblems } from './components/BrandEmblems';
import {
  ChangePasswordModal,
  type SecurityUpdatePayload,
} from './components/ChangePasswordModal';
import { CorrectionRequestsView } from './components/CorrectionRequestsView';
import { DigimonAppView } from './components/DigimonAppView';
import { DistrictsView } from './components/DistrictsView';
import { EvaluationReportsView } from './components/EvaluationReportsView';
import { IndicatorsView } from './components/IndicatorsView';
import { LocationsView } from './components/LocationsView';
import { LoginScreen } from './components/LoginScreen';
import { MapVerifyModal } from './components/MapVerifyModal';
import { MonitorVisitsView } from './components/MonitorVisitsView';
import { OverviewView } from './components/OverviewView';
import { PhotoLightbox } from './components/PhotoLightbox';
import { PhotoModal } from './components/PhotoModal';
import { PhotosView } from './components/PhotosView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SchoolDossier } from './components/SchoolDossier';
import { SchoolModal } from './components/SchoolModal';
import { SchoolPortalView } from './components/SchoolPortalView';
import { SchoolsView } from './components/SchoolsView';
import { StaffModal } from './components/StaffModal';
import { StaffView } from './components/StaffView';
import { StudentModal } from './components/StudentModal';
import { StudentsView } from './components/StudentsView';
import type {
  AdminAccount,
  AppView,
  AuthSession,
  DistrictEntry,
  IndicatorTemplate,
  InspectionAssignment,
  MonitorVisit,
  PhotoCategory,
  PhotoLog,
  PhotoVerificationStatus,
  School,
  SchoolCluster,
  StaffMember,
  StudentRecord,
} from './types/mne';
import {
  clearAndResetDemoData,
  deletePhotoData,
  generateId,
  loadAdmins,
  loadAssignments,
  loadClusters,
  loadDistricts,
  loadIndicatorTemplates,
  loadPhotos,
  loadSchools,
  loadSession,
  loadStaff,
  loadStudents,
  loadVisits,
  migratePlaintextPasswords,
  resetSchoolsCache,
  saveAdmins,
  saveAssignments,
  saveClusters,
  saveDistricts,
  saveIndicatorTemplates,
  savePhotos,
  saveSchools,
  saveSession,
  saveStaff,
  saveStudents,
  saveVisits,
  todayIso,
} from './utils/storage';
import { loadLastMapSync, type LastMapSyncInfo } from './utils/mapsSyncApi';
import {
  pushAssignmentDelete,
  pushAssignmentUpsert,
  pushCorrectionDecision,
  pushSchoolIndicators,
  pushVisitCreated,
  subscribeRealtime,
} from './utils/realtime';

const ALL_NAV_ITEMS: {
  id: AppView;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}[] = [
  { id: 'digimon', label: 'Monitoring PEF', shortLabel: 'App', icon: Smartphone },
  { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'schools', label: 'Schools', shortLabel: 'Schools', icon: SchoolIcon },
  { id: 'indicators', label: 'PEF Indicators', shortLabel: 'Indicators', icon: CheckSquare },
  { id: 'visits', label: 'Monitor Visits', shortLabel: 'Visits', icon: ClipboardCheck },
  { id: 'photos', label: 'Photos & Registers', shortLabel: 'Photos', icon: Camera },
  { id: 'students', label: 'Students Data', shortLabel: 'Students', icon: GraduationCap },
  { id: 'staff', label: 'Staff CNIC Roster', shortLabel: 'Staff', icon: Users },
  { id: 'reports', label: 'Evaluation Reports', shortLabel: 'Reports', icon: FileBarChart2, adminOnly: true },
  { id: 'corrections', label: 'Correction Requests', shortLabel: 'Corrections', icon: AlertTriangle, adminOnly: true },
  { id: 'districts', label: 'Provinces & Districts', shortLabel: 'Regions', icon: Building2, adminOnly: true },
  { id: 'locations', label: 'Locations', shortLabel: 'Map', icon: MapPin },
  { id: 'accounts', label: 'Logins & Accounts', shortLabel: 'Logins', icon: UserCog, adminOnly: true },
];

const ADMIN_MOBILE_TABS: AppView[] = ['digimon', 'overview', 'schools', 'reports', 'accounts'];
const MONITOR_MOBILE_TABS: AppView[] = ['digimon', 'indicators'];

export default function App() {
  const [admins, setAdmins] = useState<AdminAccount[]>(() => loadAdmins());
  const [session, setSession] = useState<AuthSession | null>(() => {
    const saved = loadSession();
    if (!saved) return null;
    if (saved.role === 'admin') {
      const list = loadAdmins();
      const matched = list.find((a) => a.id === saved.adminId || a.username.toLowerCase() === saved.username.toLowerCase());
      if (matched && matched.accountRole === 'monitor') {
        return {
          role: 'monitor',
          monitorId: matched.id,
          username: matched.username,
          monitorName: matched.fullName,
          roleTitle: matched.roleTitle,
        };
      }
    }
    return saved;
  });
  const [districts, setDistricts] = useState<DistrictEntry[]>(() => loadDistricts());
  const [schools, setSchools] = useState<School[]>(() => loadSchools());
  const [staff, setStaff] = useState<StaffMember[]>(() => loadStaff());
  const [students, setStudents] = useState<StudentRecord[]>(() => loadStudents());
  const [photos, setPhotos] = useState<PhotoLog[]>(() => loadPhotos());
  const [visits, setVisits] = useState<MonitorVisit[]>(() => loadVisits());
  const [clusters, setClusters] = useState<SchoolCluster[]>(() => loadClusters());
  const [assignments, setAssignments] = useState<InspectionAssignment[]>(() => loadAssignments());
  const [indicatorTemplates, setIndicatorTemplates] = useState<IndicatorTemplate[]>(() =>
    loadIndicatorTemplates()
  );

  // Admin portal oversight / preview mode (lets Admin handle both sides live)
  const [previewSchoolId, setPreviewSchoolId] = useState<string | null>(null);
  const [previewMonitor, setPreviewMonitor] = useState<AdminAccount | null>(null);
  const [quickCreateLogin, setQuickCreateLogin] = useState<'monitor' | 'school' | null>(null);

  const [view, setView] = useState<AppView>(() => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
    if (session?.role === 'monitor' || isMobile) return 'digimon';
    return 'overview';
  });
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [defaultStaffSchoolId, setDefaultStaffSchoolId] = useState<string | undefined>(undefined);

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [defaultStudentSchoolId, setDefaultStudentSchoolId] = useState<string | undefined>(undefined);

  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<PhotoLog | null>(null);
  const [defaultPhotoSchoolId, setDefaultPhotoSchoolId] = useState<string | undefined>(undefined);
  const [defaultPhotoCategory, setDefaultPhotoCategory] = useState<PhotoCategory | undefined>(undefined);

  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [mapVerifyOpen, setMapVerifyOpen] = useState(false);
  const [lastMapSync, setLastMapSync] = useState<LastMapSyncInfo | null>(() => loadLastMapSync());
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [loginNotice, setLoginNotice] = useState('');

  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveAdmins(admins);
  }, [admins]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  useEffect(() => {
    saveDistricts(districts);
  }, [districts]);

  useEffect(() => {
    saveSchools(schools);
  }, [schools]);

  useEffect(() => {
    saveStaff(staff);
  }, [staff]);

  useEffect(() => {
    saveStudents(students);
  }, [students]);

  useEffect(() => {
    savePhotos(photos);
  }, [photos]);

  useEffect(() => {
    saveVisits(visits);
  }, [visits]);

  useEffect(() => {
    saveClusters(clusters);
  }, [clusters]);

  useEffect(() => {
    saveAssignments(assignments);
  }, [assignments]);

  useEffect(() => {
    saveIndicatorTemplates(indicatorTemplates);
  }, [indicatorTemplates]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  // Silently migrate any legacy plaintext passwords in local storage to salted hashes
  useEffect(() => {
    let active = true;
    migratePlaintextPasswords(admins, schools).then((res) => {
      if (!active || !res.changed) return;
      setAdmins(res.admins);
      setSchools(res.schools);
    });
    return () => {
      active = false;
    };
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Login session stays active persistently until the user explicitly logs out.

  const pendingCorrectionCount = useMemo(
    () => assignments.filter((a) => a.correctionRequested).length,
    [assignments]
  );

  // Refs for stable real-time event callbacks without tearing down the stream
  const schoolMapRef = useRef<Map<string, School>>(new Map());
  const sessionRef = useRef<AuthSession | null>(session);
  const activeMonitorIdRef = useRef<string | undefined>(undefined);
  const isAdminCapRef = useRef<boolean>(false);

  // Live SSE + BroadcastChannel real-time synchronization across devices & tabs
  useEffect(() => {
    const unsubscribe = subscribeRealtime({
      onSnapshot: (snap) => {
        if (snap.assignments.length > 0 || snap.deletedAssignmentIds.length > 0) {
          const deletedSet = new Set(snap.deletedAssignmentIds);
          setAssignments((prev) => {
            const byId = new Map<string, InspectionAssignment>();
            for (const a of prev) {
              if (!deletedSet.has(a.id)) byId.set(a.id, a);
            }
            let changed = prev.length !== byId.size;
            for (const incoming of snap.assignments) {
              if (deletedSet.has(incoming.id)) continue;
              const existing = byId.get(incoming.id);
              if (!existing || (incoming.updatedAt || '') >= (existing.updatedAt || '')) {
                if (existing !== incoming && JSON.stringify(existing) !== JSON.stringify(incoming)) {
                  changed = true;
                }
                byId.set(incoming.id, incoming);
              }
            }
            return changed ? Array.from(byId.values()) : prev;
          });
        }

        if (snap.visits.length > 0) {
          setVisits((prev) => {
            const existingIds = new Set(prev.map((v) => v.id));
            const newVisits = snap.visits.filter((v) => v.id && !existingIds.has(v.id));
            if (newVisits.length === 0) return prev;
            return [...newVisits, ...prev];
          });
        }

        if (snap.schoolIndicators.length > 0) {
          const patchMap = new Map(snap.schoolIndicators.map((p) => [p.schoolId, p]));
          setSchools((prev) => {
            let changed = false;
            const next = prev.map((s) => {
              const patch = patchMap.get(s.id);
              if (!patch) return s;
              if ((patch.updatedAt || '') <= (s.updatedAt || '')) return s;
              changed = true;
              return { ...s, indicators: patch.indicators, updatedAt: patch.updatedAt };
            });
            return changed ? next : prev;
          });
        }
      },
      onAssignmentsUpsert: (incomingList, eventType, isLocalOrigin) => {
        setAssignments((prev) => {
          const byId = new Map(prev.map((a) => [a.id, a]));
          let addedForMonitor: InspectionAssignment | null = null;
          for (const item of incomingList) {
            const existing = byId.get(item.id);
            if (!existing && !isLocalOrigin && item.monitorId === activeMonitorIdRef.current) {
              addedForMonitor = item;
            }
            if (!existing || (item.updatedAt || '') >= (existing.updatedAt || '')) {
              byId.set(item.id, item);
            }
          }
          if (addedForMonitor && !isAdminCapRef.current && sessionRef.current?.role === 'monitor') {
            const schName = schoolMapRef.current.get(addedForMonitor.schoolId)?.name || 'a school';
            setToast(`New inspection assigned: ${schName}`);
          }
          return Array.from(byId.values());
        });

        if (!isLocalOrigin && eventType === 'correction:requested' && isAdminCapRef.current) {
          const req = incomingList[0];
          const schName = schoolMapRef.current.get(req.schoolId)?.name || 'School';
          setToast(
            `New correction request for ${schName} by ${req.correctionRequestedBy || req.monitorName}`
          );
        }
      },
      onAssignmentDelete: (id) => {
        setAssignments((prev) => prev.filter((a) => a.id !== id));
      },
      onCorrectionDecided: (updated, decision, decidedBy, note, isLocalOrigin) => {
        setAssignments((prev) => {
          const exists = prev.some((a) => a.id === updated.id);
          if (!exists) return [updated, ...prev];
          return prev.map((a) => (a.id === updated.id ? updated : a));
        });
        if (!isLocalOrigin) {
          const isForThisMonitor =
            sessionRef.current?.role === 'monitor' &&
            updated.monitorId === activeMonitorIdRef.current;
          if (isForThisMonitor || isAdminCapRef.current) {
            const schName = schoolMapRef.current.get(updated.schoolId)?.name || 'School';
            setToast(
              decision === 'Accepted'
                ? `Correction accepted for ${schName} by ${decidedBy} — reopened for editing`
                : `Correction rejected for ${schName}${note ? `: ${note}` : ''}`
            );
          }
        }
      },
      onVisitCreated: (visit, isLocalOrigin) => {
        setVisits((prev) => (prev.some((v) => v.id === visit.id) ? prev : [visit, ...prev]));
        if (!isLocalOrigin && isAdminCapRef.current) {
          const schName = schoolMapRef.current.get(visit.schoolId)?.name || 'School';
          setToast(`Live update: New visit submitted for ${schName}`);
        }
      },
      onSchoolIndicators: (patch, isLocalOrigin) => {
        setSchools((prev) =>
          prev.map((s) =>
            s.id === patch.schoolId && (patch.updatedAt || '') >= (s.updatedAt || '')
              ? { ...s, indicators: patch.indicators, updatedAt: patch.updatedAt }
              : s
          )
        );
        if (!isLocalOrigin && isAdminCapRef.current) {
          const schName = schoolMapRef.current.get(patch.schoolId)?.name || 'School';
          setToast(`Live update: Indicators updated for ${schName}`);
        }
      },
    });
    return unsubscribe;
  }, []);

  const showToast = (msg: string) => setToast(msg);

  const schoolMap = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);
  const selectedSchool = selectedSchoolId ? schoolMap.get(selectedSchoolId) || null : null;

  const isTrueAdmin = session?.role === 'admin';
  const isActingAsMonitor = session?.role === 'monitor' || (isTrueAdmin && previewMonitor !== null);
  const isAdminCapabilities = isTrueAdmin && !previewMonitor && !previewSchoolId;

  const isSchoolRole = session?.role === 'school' || (isTrueAdmin && previewSchoolId !== null);
  const activeSchoolId =
    session?.role === 'school' ? session.schoolId : previewSchoolId;
  const loggedInSchool = activeSchoolId ? schoolMap.get(activeSchoolId) || null : null;

  const activeUserName =
    session?.role === 'admin'
      ? previewMonitor
        ? previewMonitor.fullName
        : session.adminName
      : session?.role === 'monitor'
      ? session.monitorName
      : loggedInSchool?.principalName || '';

  const activeUserUsername =
    session?.role === 'admin'
      ? previewMonitor
        ? previewMonitor.username
        : session.username
      : session?.role === 'monitor'
      ? session.username
      : '';

  const activeRoleTitle =
    session?.role === 'admin'
      ? previewMonitor
        ? `${previewMonitor.roleTitle} (Preview)`
        : session.roleTitle
      : session?.role === 'monitor'
      ? session.roleTitle
      : 'School Principal';

  const activeMonitorId =
    session?.role === 'monitor' ? session.monitorId : previewMonitor?.id;

  useEffect(() => {
    schoolMapRef.current = schoolMap;
    sessionRef.current = session;
    activeMonitorIdRef.current = activeMonitorId;
    isAdminCapRef.current = isAdminCapabilities;
  }, [schoolMap, session, activeMonitorId, isAdminCapabilities]);

  const monitorAssignedSchoolIds = useMemo(() => {
    const ids = new Set<string>();
    if (!activeMonitorId) return ids;
    for (const a of assignments) {
      if (a.monitorId === activeMonitorId) ids.add(a.schoolId);
    }
    for (const c of clusters) {
      if (c.assignedMonitorId === activeMonitorId) {
        for (const sid of c.schoolIds) ids.add(sid);
      }
    }
    return ids;
  }, [activeMonitorId, assignments, clusters]);

  const indicatorSchools = useMemo(
    () =>
      isAdminCapabilities
        ? schools
        : schools.filter((s) => monitorAssignedSchoolIds.has(s.id)),
    [isAdminCapabilities, schools, monitorAssignedSchoolIds]
  );

  const navItems = useMemo(
    () =>
      isAdminCapabilities
        ? ALL_NAV_ITEMS
        : ALL_NAV_ITEMS.filter((item) => item.id === 'digimon' || item.id === 'indicators'),
    [isAdminCapabilities]
  );

  const mobileTabs = isAdminCapabilities ? ADMIN_MOBILE_TABS : MONITOR_MOBILE_TABS;

  const visiblePhotos = useMemo(() => {
    const base =
      isSchoolRole && loggedInSchool
        ? photos.filter((p) => p.schoolId === loggedInSchool.id)
        : photos;
    return [...base].sort((a, b) => b.captureDate.localeCompare(a.captureDate));
  }, [photos, isSchoolRole, loggedInSchool]);

  const lightboxIndex = lightboxPhotoId
    ? visiblePhotos.findIndex((p) => p.id === lightboxPhotoId)
    : -1;
  const lightboxPhoto = lightboxIndex >= 0 ? visiblePhotos[lightboxIndex] : null;

  const totalIndicatorChecks = useMemo(
    () => indicatorSchools.reduce((sum, s) => sum + s.indicators.length, 0),
    [indicatorSchools]
  );

  const handleLogin = (nextSession: AuthSession) => {
    setLoginNotice('');
    setSession(nextSession);
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
    setView(nextSession.role === 'monitor' || isMobile ? 'digimon' : 'overview');
    setSelectedSchoolId(null);
    setPreviewSchoolId(null);
    setPreviewMonitor(null);
    setLightboxPhotoId(null);
    setSecurityModalOpen(false);
    showToast(
      nextSession.role === 'admin'
        ? `Signed in to Admin Portal as ${nextSession.adminName}`
        : nextSession.role === 'monitor'
        ? `Signed in to Monitor Portal as ${nextSession.monitorName}`
        : `Signed in to ${nextSession.schoolName}`
    );
  };

  const handleLogout = () => {
    setSession(null);
    setLoginNotice('');
    setSelectedSchoolId(null);
    setPreviewSchoolId(null);
    setPreviewMonitor(null);
    setLightboxPhotoId(null);
    setPhotoModalOpen(false);
    setStaffModalOpen(false);
    setSchoolModalOpen(false);
    setBackupModalOpen(false);
    setSecurityModalOpen(false);
    setMobileMenuOpen(false);
  };

  const handleResetAdminPassword = (
    adminId: string,
    nextHash: string,
    rotatedRecoveryHash?: string,
    verifiedChannel?: 'email' | 'phone'
  ) => {
    setAdmins((prev) =>
      prev.map((a) =>
        a.id === adminId
          ? {
              ...a,
              password: nextHash,
              recoveryCodeHash: rotatedRecoveryHash ?? a.recoveryCodeHash,
              emailVerified: verifiedChannel === 'email' ? true : a.emailVerified,
              phoneVerified: verifiedChannel === 'phone' ? true : a.phoneVerified,
              lastPasswordChange: todayIso(),
              mustChangePassword: false,
            }
          : a
      )
    );
    showToast('Password updated. You can now sign in with your new password.');
  };

  const handleResetSchoolPassword = (
    schoolId: string,
    nextHash: string,
    rotatedRecoveryHash?: string,
    verifiedChannel?: 'email' | 'phone'
  ) => {
    setSchools((prev) =>
      prev.map((s) =>
        s.id === schoolId
          ? {
              ...s,
              portalPassword: nextHash,
              recoveryCodeHash: rotatedRecoveryHash ?? s.recoveryCodeHash,
              principalEmailVerified:
                verifiedChannel === 'email' ? true : s.principalEmailVerified,
              principalPhoneVerified:
                verifiedChannel === 'phone' ? true : s.principalPhoneVerified,
              lastPasswordChange: todayIso(),
              mustChangePassword: false,
            }
          : s
      )
    );
    showToast('School portal password updated. You can now sign in.');
  };

  const handleConfirmAdminContact = (adminId: string, channel: 'email' | 'phone') => {
    setAdmins((prev) =>
      prev.map((a) =>
        a.id === adminId
          ? {
              ...a,
              emailVerified: channel === 'email' ? true : a.emailVerified,
              phoneVerified: channel === 'phone' ? true : a.phoneVerified,
            }
          : a
      )
    );
    showToast(`Account ${channel === 'email' ? 'email' : 'mobile number'} confirmed via OTP.`);
  };

  const handleConfirmSchoolContact = (schoolId: string, channel: 'email' | 'phone') => {
    setSchools((prev) =>
      prev.map((s) =>
        s.id === schoolId
          ? {
              ...s,
              principalEmailVerified: channel === 'email' ? true : s.principalEmailVerified,
              principalPhoneVerified: channel === 'phone' ? true : s.principalPhoneVerified,
            }
          : s
      )
    );
    showToast(`School ${channel === 'email' ? 'email' : 'mobile number'} confirmed via OTP.`);
  };

  const handleSaveMySecurity = (payload: SecurityUpdatePayload) => {
    if (!session) return;
    if (session.role === 'school') {
      setSchools((prev) =>
        prev.map((s) =>
          s.id === session.schoolId
            ? {
                ...s,
                portalPassword: payload.passwordHash ?? s.portalPassword,
                principalEmail: payload.email !== undefined ? payload.email : s.principalEmail,
                principalPhone: payload.phone !== undefined ? payload.phone : s.principalPhone,
                principalEmailVerified:
                  payload.emailVerified !== undefined
                    ? payload.emailVerified
                    : s.principalEmailVerified,
                principalPhoneVerified:
                  payload.phoneVerified !== undefined
                    ? payload.phoneVerified
                    : s.principalPhoneVerified,
                securityQuestion: payload.securityQuestion ?? s.securityQuestion,
                securityAnswerHash: payload.securityAnswerHash ?? s.securityAnswerHash,
                recoveryCodeHash: payload.recoveryCodeHash ?? s.recoveryCodeHash,
                lastPasswordChange: payload.lastPasswordChange ?? s.lastPasswordChange,
                mustChangePassword:
                  payload.mustChangePassword !== undefined
                    ? payload.mustChangePassword
                    : s.mustChangePassword,
              }
            : s
        )
      );
      return;
    }
    const targetId = session.role === 'admin' ? session.adminId : session.monitorId;
    setAdmins((prev) =>
      prev.map((a) =>
        a.id === targetId
          ? {
              ...a,
              password: payload.passwordHash ?? a.password,
              email: payload.email !== undefined ? payload.email : a.email,
              phone: payload.phone !== undefined ? payload.phone : a.phone,
              emailVerified:
                payload.emailVerified !== undefined ? payload.emailVerified : a.emailVerified,
              phoneVerified:
                payload.phoneVerified !== undefined ? payload.phoneVerified : a.phoneVerified,
              securityQuestion: payload.securityQuestion ?? a.securityQuestion,
              securityAnswerHash: payload.securityAnswerHash ?? a.securityAnswerHash,
              recoveryCodeHash: payload.recoveryCodeHash ?? a.recoveryCodeHash,
              lastPasswordChange: payload.lastPasswordChange ?? a.lastPasswordChange,
              mustChangePassword:
                payload.mustChangePassword !== undefined
                  ? payload.mustChangePassword
                  : a.mustChangePassword,
            }
          : a
      )
    );
  };

  const navigate = (nextView: AppView) => {
    // Monitor portal only exposes assigned data (digimon) and Monitoring Indicators
    if (
      !isAdminCapabilities &&
      nextView !== 'digimon' &&
      nextView !== 'indicators'
    ) {
      setView('digimon');
    } else {
      setView(nextView);
    }
    setSelectedSchoolId(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openSchoolDossier = (schoolId: string) => {
    // Monitor and School logins never open backend school database views
    if (!isAdminCapabilities) {
      return;
    }
    setSelectedSchoolId(schoolId);
    setView('schools');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Global Monitoring Indicator Template CRUD (Admin only — syncs to both Monitor & School portals)
  const handleAddIndicatorTemplate = (template: IndicatorTemplate) => {
    setIndicatorTemplates((prev) => [...prev, template]);
    const today = todayIso();
    setSchools((prev) =>
      prev.map((s) => {
        if (s.indicators.some((ind) => ind.id === template.id)) return s;
        return {
          ...s,
          indicators: [
            ...s.indicators,
            {
              id: template.id,
              label: template.label,
              category: template.category,
              status: 'Pending',
              faultArea: '',
              remarks: '',
              updatedAt: today,
              reviewedBy: '',
            },
          ],
          updatedAt: new Date().toISOString(),
        };
      })
    );
    showToast(`Added indicator "${template.label}" to all schools`);
  };

  const handleDeleteIndicatorTemplate = (templateId: string) => {
    if (indicatorTemplates.length <= 1) {
      showToast('At least one monitoring indicator is required');
      return;
    }
    const target = indicatorTemplates.find((t) => t.id === templateId);
    setIndicatorTemplates((prev) => prev.filter((t) => t.id !== templateId));
    setSchools((prev) =>
      prev.map((s) => ({
        ...s,
        indicators: s.indicators.filter((ind) => ind.id !== templateId),
        updatedAt: new Date().toISOString(),
      }))
    );
    showToast(`Removed indicator "${target?.label || ''}"`);
  };

  // District & Tehsil handlers
  const handleAddDistrict = (entry: DistrictEntry) => {
    setDistricts((prev) => [...prev, entry]);
    showToast(`Added district ${entry.name}`);
  };

  const handleQuickAddDistrict = (name: string) => {
    setDistricts((prev) => {
      if (prev.some((d) => d.name.toLowerCase() === name.toLowerCase())) return prev;
      return [...prev, { id: generateId('dst'), province: 'Punjab', name, tehsils: [] }];
    });
    showToast(`Added district ${name}`);
  };

  const handleUpdateDistrict = (entry: DistrictEntry, previousName?: string) => {
    setDistricts((prev) => prev.map((d) => (d.id === entry.id ? entry : d)));
    if (previousName && previousName !== entry.name) {
      setSchools((prev) =>
        prev.map((s) => (s.district === previousName ? { ...s, district: entry.name } : s))
      );
    }
    showToast(`Renamed district to ${entry.name}`);
  };

  const handleDeleteDistrict = (districtId: string) => {
    const target = districts.find((d) => d.id === districtId);
    setDistricts((prev) => prev.filter((d) => d.id !== districtId));
    showToast(`Removed district ${target?.name || ''}`);
  };

  const handleAddTehsil = (districtId: string, tehsilName: string) => {
    setDistricts((prev) =>
      prev.map((d) =>
        d.id === districtId && !d.tehsils.includes(tehsilName)
          ? { ...d, tehsils: [...d.tehsils, tehsilName] }
          : d
      )
    );
    showToast(`Added tehsil ${tehsilName}`);
  };

  const handleQuickAddTehsil = (districtName: string, tehsilName: string) => {
    setDistricts((prev) => {
      const idx = prev.findIndex((d) => d.name.toLowerCase() === districtName.toLowerCase());
      if (idx === -1) {
        return [
          ...prev,
          { id: generateId('dst'), province: 'Punjab', name: districtName, tehsils: [tehsilName] },
        ];
      }
      const existing = prev[idx];
      if (existing.tehsils.some((t) => t.toLowerCase() === tehsilName.toLowerCase())) return prev;
      return prev.map((d, i) =>
        i === idx ? { ...d, tehsils: [...d.tehsils, tehsilName] } : d
      );
    });
    showToast(`Added tehsil ${tehsilName}`);
  };

  const handleRemoveTehsil = (districtId: string, tehsilName: string) => {
    setDistricts((prev) =>
      prev.map((d) =>
        d.id === districtId
          ? { ...d, tehsils: d.tehsils.filter((t) => t !== tehsilName) }
          : d
      )
    );
    showToast(`Removed tehsil ${tehsilName}`);
  };

  // School handlers
  const handleSaveSchool = (record: School) => {
    setDistricts((prev) => {
      const idx = prev.findIndex((d) => d.name.toLowerCase() === record.district.toLowerCase());
      if (idx === -1) {
        return [
          ...prev,
          {
            id: generateId('dst'),
            province: record.province || 'Punjab',
            name: record.district,
            tehsils: record.tehsil ? [record.tehsil] : [],
          },
        ];
      }
      const d = prev[idx];
      if (record.tehsil && !d.tehsils.some((t) => t.toLowerCase() === record.tehsil.toLowerCase())) {
        return prev.map((item, i) =>
          i === idx ? { ...item, tehsils: [...item.tehsils, record.tehsil] } : item
        );
      }
      return prev;
    });

    setSchools((prev) => {
      const exists = prev.some((s) => s.id === record.id);
      if (exists) {
        showToast(`Updated ${record.name}`);
        return prev.map((s) => (s.id === record.id ? record : s));
      }
      // Ensure newly registered schools get the current Admin-configured indicator templates
      const syncedRecord: School = {
        ...record,
        indicators: indicatorTemplates.map((tpl) => ({
          id: tpl.id,
          label: tpl.label,
          category: tpl.category,
          status: 'Pending',
          faultArea: '',
          remarks: '',
          updatedAt: record.lastInspectionDate || todayIso(),
          reviewedBy: '',
        })),
      };
      showToast(`Registered ${record.name}`);
      return [syncedRecord, ...prev];
    });
  };

  const handleUpdateSchoolDirect = (updated: School) => {
    setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    void pushSchoolIndicators(
      updated.id,
      updated.indicators,
      updated.updatedAt || new Date().toISOString()
    );
  };

  const handleDeleteSchool = (schoolId: string) => {
    const target = schoolMap.get(schoolId);
    const removedPhotos = photos.filter((p) => p.schoolId === schoolId);
    for (const p of removedPhotos) {
      if (p.storageKey) deletePhotoData(p.storageKey);
    }
    setSchools((prev) => prev.filter((s) => s.id !== schoolId));
    setStaff((prev) => prev.filter((m) => m.schoolId !== schoolId));
    setStudents((prev) => {
      const removed = prev.filter((st) => st.schoolId === schoolId);
      for (const st of removed) {
        if (st.picStorageKey) deletePhotoData(st.picStorageKey);
      }
      return prev.filter((st) => st.schoolId !== schoolId);
    });
    setPhotos((prev) => prev.filter((p) => p.schoolId !== schoolId));
    setVisits((prev) => prev.filter((v) => v.schoolId !== schoolId));
    setClusters((prev) =>
      prev.map((c) => ({ ...c, schoolIds: c.schoolIds.filter((id) => id !== schoolId) }))
    );
    setAssignments((prev) => prev.filter((a) => a.schoolId !== schoolId));
    if (selectedSchoolId === schoolId) setSelectedSchoolId(null);
    if (previewSchoolId === schoolId) setPreviewSchoolId(null);
    showToast(`Deleted ${target?.name || 'school'}`);
  };

  // Staff handlers
  const handleSaveStaff = (record: StaffMember) => {
    setStaff((prev) => {
      const exists = prev.some((m) => m.id === record.id);
      if (exists) {
        showToast(`Updated ${record.fullName}`);
        return prev.map((m) => (m.id === record.id ? record : m));
      }
      showToast(`Added ${record.fullName}`);
      return [record, ...prev];
    });
  };

  const handleDeleteStaff = (staffId: string) => {
    setStaff((prev) => prev.filter((m) => m.id !== staffId));
    showToast('Removed staff record');
  };

  // Student handlers
  const handleSaveStudent = (record: StudentRecord) => {
    setStudents((prev) => {
      const exists = prev.some((st) => st.id === record.id);
      if (exists) {
        showToast(`Updated student ${record.studentName}`);
        return prev.map((st) => (st.id === record.id ? record : st));
      }
      showToast(`Added student ${record.studentName} (#${record.registrationNo})`);
      return [record, ...prev];
    });
  };

  const handleDeleteStudent = (studentId: string) => {
    const target = students.find((st) => st.id === studentId);
    if (target?.picStorageKey) deletePhotoData(target.picStorageKey);
    setStudents((prev) => prev.filter((st) => st.id !== studentId));
    showToast(`Deleted student ${target?.studentName || ''}`);
  };

  // Photo batch handlers
  const handleSavePhotoBatch = (records: PhotoLog[]) => {
    if (records.length === 0) return;
    setPhotos((prev) => {
      const updated = [...prev];
      for (const rec of records) {
        const idx = updated.findIndex((p) => p.id === rec.id);
        if (idx >= 0) {
          updated[idx] = rec;
        } else {
          updated.unshift(rec);
        }
      }
      return updated;
    });

    setSchools((prev) =>
      prev.map((s) => {
        const matching = records.filter((r) => r.schoolId === s.id);
        if (matching.length === 0) return s;
        const newestDate = matching.reduce(
          (max, r) => (r.captureDate > max ? r.captureDate : max),
          s.lastInspectionDate || ''
        );
        if (newestDate !== s.lastInspectionDate) {
          return { ...s, lastInspectionDate: newestDate, updatedAt: new Date().toISOString() };
        }
        return s;
      })
    );

    showToast(
      records.length === 1
        ? `Saved photo "${records[0].title}"`
        : `Saved ${records.length} inspection photos`
    );
  };

  const handleVerifyPhoto = (
    photoId: string,
    status: PhotoVerificationStatus,
    faultArea: string,
    remarks: string,
    verifiedBy: string,
    verifiedAt: string
  ) => {
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === photoId
          ? {
              ...p,
              verificationStatus: status,
              faultArea,
              verificationRemarks: remarks,
              verifiedBy,
              verifiedAt,
            }
          : p
      )
    );
    showToast(`Marked photo as ${status}`);
  };

  const handleDeletePhoto = (photoId: string) => {
    const target = photos.find((p) => p.id === photoId);
    if (target?.storageKey) deletePhotoData(target.storageKey);
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    showToast('Deleted photo log');
  };

  // Monitor Visit handlers
  const handleAddVisit = (visit: MonitorVisit) => {
    setVisits((prev) => [visit, ...prev]);
    setSchools((prev) =>
      prev.map((s) =>
        s.id === visit.schoolId && visit.visitDate >= (s.lastInspectionDate || '')
          ? { ...s, lastInspectionDate: visit.visitDate, updatedAt: new Date().toISOString() }
          : s
      )
    );
    showToast(`Logged monitor visit by ${visit.monitorName}`);
  };

  const handleDeleteVisit = (visitId: string) => {
    setVisits((prev) => prev.filter((v) => v.id !== visitId));
    showToast('Deleted monitor visit log');
  };

  // DigimonPEF Clusters & Inspection Assignments handlers
  const handleSaveCluster = (cluster: SchoolCluster) => {
    setClusters((prev) => {
      const exists = prev.some((c) => c.id === cluster.id);
      if (exists) {
        showToast(`Updated cluster "${cluster.name}"`);
        return prev.map((c) => (c.id === cluster.id ? cluster : c));
      }
      showToast(`Created cluster "${cluster.name}"`);
      return [cluster, ...prev];
    });
  };

  const handleDeleteCluster = (clusterId: string) => {
    const target = clusters.find((c) => c.id === clusterId);
    setClusters((prev) => prev.filter((c) => c.id !== clusterId));
    setAssignments((prev) =>
      prev.map((a) => (a.clusterId === clusterId ? { ...a, clusterId: undefined } : a))
    );
    showToast(`Deleted cluster "${target?.name || ''}"`);
  };

  const handleAddAssignments = (items: InspectionAssignment[]) => {
    if (items.length === 0) return;
    setAssignments((prev) => [...items, ...prev]);
    void pushAssignmentUpsert(items);
    showToast(
      `Assigned ${items.length} inspection${items.length === 1 ? '' : 's'} to ${items[0].monitorName}`
    );
  };

  const handleUpdateAssignment = (item: InspectionAssignment) => {
    setAssignments((prev) => prev.map((a) => (a.id === item.id ? item : a)));
    void pushAssignmentUpsert(item);
  };

  const handleDeleteAssignment = (assignmentId: string) => {
    setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
    void pushAssignmentDelete(assignmentId);
    showToast('Deleted scheduled inspection');
  };

  const handleDecideCorrection = async (
    assignment: InspectionAssignment,
    decision: 'Accepted' | 'Rejected',
    note: string
  ) => {
    if (!isAdminCapabilities) return;
    const decidedBy =
      session?.role === 'admin' ? session.adminName || session.username : 'Administrator';
    const updated = await pushCorrectionDecision({
      assignmentId: assignment.id,
      decision,
      note,
      decidedBy,
      fallbackAssignment: assignment,
    });
    if (updated) {
      setAssignments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    }
    const schName = schoolMap.get(assignment.schoolId)?.name || 'School';
    showToast(
      decision === 'Accepted'
        ? `Accepted correction for ${schName} — reopened for monitor`
        : `Rejected correction request for ${schName}`
    );
  };

  const handleSubmitDigimonInspection = (
    assignment: InspectionAssignment,
    visit: MonitorVisit
  ) => {
    setAssignments((prev) => prev.map((a) => (a.id === assignment.id ? assignment : a)));
    setVisits((prev) => [visit, ...prev]);
    setSchools((prev) =>
      prev.map((s) =>
        s.id === visit.schoolId && visit.visitDate >= (s.lastInspectionDate || '')
          ? {
              ...s,
              lastInspectionDate: visit.visitDate,
              teacherAttendanceRegisterDate:
                visit.teacherRegisterLastDate || s.teacherAttendanceRegisterDate,
              visitRegisterDate: visit.visitRegisterLastDate || s.visitRegisterDate,
              updatedAt: new Date().toISOString(),
            }
          : s
      )
    );
    void pushAssignmentUpsert(assignment);
    void pushVisitCreated(visit);
    showToast(`Submitted ${assignment.visitType} and synced in real time`);
  };

  // Monitor / Admin account CRUD (Admin Portal only)
  const handleAddAdmin = (account: AdminAccount) => {
    setAdmins((prev) => [...prev, account]);
    showToast(`Created ${account.accountRole} login "${account.username}"`);
  };

  const handleUpdateAdmin = (account: AdminAccount) => {
    setAdmins((prev) => prev.map((a) => (a.id === account.id ? account : a)));
    if (session?.role === 'admin' && session.adminId === account.id) {
      setSession({
        ...session,
        username: account.username,
        adminName: account.fullName,
        roleTitle: account.roleTitle,
      });
    }
    showToast(`Updated ${account.accountRole} login "${account.username}"`);
  };

  const handleDeleteAdmin = (adminId: string) => {
    const target = admins.find((a) => a.id === adminId);
    if (!target) return;
    if (session?.role === 'admin' && session.adminId === adminId) {
      showToast('Cannot delete the currently active admin account');
      return;
    }
    if (
      target.accountRole === 'admin' &&
      admins.filter((a) => a.accountRole === 'admin').length <= 1
    ) {
      showToast('At least one admin account is required');
      return;
    }
    setAdmins((prev) => prev.filter((a) => a.id !== adminId));
    showToast(`Deleted ${target.accountRole} login "${target.username}"`);
  };

  const handleRestore = (
    nextSchools: School[],
    nextStaff: StaffMember[],
    nextPhotos: PhotoLog[],
    nextDistricts?: DistrictEntry[],
    nextVisits?: MonitorVisit[],
    nextAdmins?: AdminAccount[],
    nextTemplates?: IndicatorTemplate[]
  ) => {
    if (nextDistricts) setDistricts(nextDistricts);
    if (nextVisits) setVisits(nextVisits);
    if (nextTemplates && nextTemplates.length > 0) setIndicatorTemplates(nextTemplates);
    const adminsToMigrate = nextAdmins && nextAdmins.length > 0 ? nextAdmins : admins;
    setAdmins(adminsToMigrate);
    setSchools(nextSchools);
    setStaff(nextStaff);
    setPhotos(nextPhotos);
    setSelectedSchoolId(null);
    setPreviewSchoolId(null);
    setPreviewMonitor(null);
    migratePlaintextPasswords(adminsToMigrate, nextSchools).then((res) => {
      if (!res.changed) return;
      setAdmins(res.admins);
      setSchools(res.schools);
    });
  };

  const handleResetDemo = () => {
    clearAndResetDemoData();
    const freshAdmins = loadAdmins();
    const freshSchools = loadSchools();
    setAdmins(freshAdmins);
    setDistricts(loadDistricts());
    setSchools(freshSchools);
    setStaff(loadStaff());
    setStudents(loadStudents());
    setPhotos(loadPhotos());
    setVisits(loadVisits());
    setClusters(loadClusters());
    setAssignments(loadAssignments());
    setIndicatorTemplates(loadIndicatorTemplates());
    setSelectedSchoolId(null);
    setPreviewSchoolId(null);
    setPreviewMonitor(null);
    migratePlaintextPasswords(freshAdmins, freshSchools).then((res) => {
      if (!res.changed) return;
      setAdmins(res.admins);
      setSchools(res.schools);
    });
  };

  const handleResyncSchools = () => {
    resetSchoolsCache();
    const freshSchools = loadSchools();
    setSchools(freshSchools);
    setSelectedSchoolId(null);
    setPreviewSchoolId(null);
    showToast(`Monitoring PEF reset & synced ${freshSchools.length} schools (including Rahim Yar Khan map data).`);
  };

  const handleApplyMapSync = (nextSchools: School[], syncInfo: LastMapSyncInfo) => {
    setSchools(nextSchools);
    setLastMapSync(syncInfo);
    showToast(
      `Verified ${syncInfo.totalFetched} map schools: ${syncInfo.added} added, ${syncInfo.updated} updated, ${syncInfo.verified} matched.`
    );
  };

  const openAddPhotoModal = (schoolId?: string, category?: PhotoCategory) => {
    setEditingPhoto(null);
    setDefaultPhotoSchoolId(schoolId);
    setDefaultPhotoCategory(category);
    setPhotoModalOpen(true);
  };

  const openAddStaffModal = (schoolId?: string) => {
    setEditingStaff(null);
    setDefaultStaffSchoolId(schoolId);
    setStaffModalOpen(true);
  };

  const openAddStudentModal = (schoolId?: string) => {
    setEditingStudent(null);
    setDefaultStudentSchoolId(schoolId);
    setStudentModalOpen(true);
  };

  const openAddSchoolModal = () => {
    setEditingSchool(null);
    setSchoolModalOpen(true);
  };

  // Unauthenticated -> 3-Portal Login Screen
  if (!session) {
    return (
      <>
        <LoginScreen
          admins={admins}
          schools={schools}
          notice={loginNotice}
          onLogin={handleLogin}
          onResetAdminPassword={handleResetAdminPassword}
          onResetSchoolPassword={handleResetSchoolPassword}
          onConfirmAdminContact={handleConfirmAdminContact}
          onConfirmSchoolContact={handleConfirmSchoolContact}
        />
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="no-print fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md bg-[#0F172A] text-white text-[13px] font-medium shadow-lg"
          >
            {toast}
          </div>
        )}
        <OfflineIndicator />
      </>
    );
  }

  // School Principal Portal (either real School login OR Admin overseeing a School portal)
  if (isSchoolRole && loggedInSchool) {
    const schoolStaff = staff.filter((m) => m.schoolId === loggedInSchool.id);
    const schoolPhotos = photos.filter((p) => p.schoolId === loggedInSchool.id);
    const schoolVisits = visits.filter((v) => v.schoolId === loggedInSchool.id);

    return (
      <>
        <SchoolPortalView
          school={loggedInSchool}
          students={students.filter((st) => st.schoolId === loggedInSchool.id)}
          staff={schoolStaff}
          photos={schoolPhotos}
          visits={schoolVisits}
          isAdminPreview={isTrueAdmin && previewSchoolId !== null}
          onReturnToAdmin={() => {
            setPreviewSchoolId(null);
            setLightboxPhotoId(null);
          }}
          onUpdateSchool={handleUpdateSchoolDirect}
          onAddStudent={(sid) => openAddStudentModal(sid)}
          onEditStudent={(st) => {
            setEditingStudent(st);
            setDefaultStudentSchoolId(st.schoolId);
            setStudentModalOpen(true);
          }}
          onDeleteStudent={handleDeleteStudent}
          onAddStaff={(sid) => openAddStaffModal(sid)}
          onEditStaff={(m) => {
            setEditingStaff(m);
            setDefaultStaffSchoolId(m.schoolId);
            setStaffModalOpen(true);
          }}
          onDeleteStaff={handleDeleteStaff}
          onAddPhoto={(sid, cat) => openAddPhotoModal(sid, cat)}
          onOpenPhoto={(id) => setLightboxPhotoId(id)}
          onOpenSecurity={() => setSecurityModalOpen(true)}
          onLogout={handleLogout}
          onNotify={showToast}
        />

        <StaffModal
          open={staffModalOpen}
          schools={[loggedInSchool]}
          initialStaff={editingStaff}
          defaultSchoolId={loggedInSchool.id}
          onClose={() => setStaffModalOpen(false)}
          onSave={handleSaveStaff}
        />

        <StudentModal
          open={studentModalOpen}
          schools={[loggedInSchool]}
          existingStudents={students}
          initialStudent={editingStudent}
          defaultSchoolId={loggedInSchool.id}
          lockSchool={true}
          onClose={() => setStudentModalOpen(false)}
          onSave={handleSaveStudent}
        />

        <PhotoModal
          open={photoModalOpen}
          schools={[loggedInSchool]}
          initialPhoto={editingPhoto}
          defaultSchoolId={loggedInSchool.id}
          defaultCategory={defaultPhotoCategory}
          uploaderRole="school"
          uploaderName={loggedInSchool.principalName || activeUserName}
          lockSchool={true}
          onClose={() => setPhotoModalOpen(false)}
          onSaveBatch={handleSavePhotoBatch}
        />

        <PhotoLightbox
          photo={lightboxPhoto}
          school={loggedInSchool}
          isAdmin={isTrueAdmin}
          verifierName={isTrueAdmin ? session.role === 'admin' ? session.adminName : '' : undefined}
          onClose={() => setLightboxPhotoId(null)}
          onEdit={(p) => {
            setLightboxPhotoId(null);
            setEditingPhoto(p);
            setDefaultPhotoSchoolId(p.schoolId);
            setPhotoModalOpen(true);
          }}
          onDelete={handleDeletePhoto}
          onVerify={handleVerifyPhoto}
          onOpenSchool={() => setLightboxPhotoId(null)}
          onNotify={showToast}
          onPrev={
            lightboxIndex > 0
              ? () => setLightboxPhotoId(visiblePhotos[lightboxIndex - 1].id)
              : undefined
          }
          onNext={
            lightboxIndex >= 0 && lightboxIndex < visiblePhotos.length - 1
              ? () => setLightboxPhotoId(visiblePhotos[lightboxIndex + 1].id)
              : undefined
          }
        />

        {!isTrueAdmin && session.role === 'school' && (
          <ChangePasswordModal
            open={securityModalOpen}
            accountLabel={`${loggedInSchool.name} (${loggedInSchool.completeCode || loggedInSchool.emisCode})`}
            accountRole="school"
            currentPasswordHash={loggedInSchool.portalPassword}
            existingQuestion={loggedInSchool.securityQuestion}
            hasRecoveryCode={Boolean(loggedInSchool.recoveryCodeHash)}
            existingEmail={loggedInSchool.principalEmail}
            existingPhone={loggedInSchool.principalPhone}
            emailVerified={Boolean(loggedInSchool.principalEmailVerified)}
            phoneVerified={Boolean(loggedInSchool.principalPhoneVerified)}
            admins={admins}
            schools={schools}
            currentSchoolId={loggedInSchool.id}
            isFirstTimeWarning={Boolean(loggedInSchool.mustChangePassword)}
            onClose={() => setSecurityModalOpen(false)}
            onSave={handleSaveMySecurity}
            onNotify={showToast}
          />
        )}

        <OfflineIndicator />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="no-print fixed bottom-5 right-4 sm:right-5 z-50 px-4 py-2.5 rounded-md bg-[#0F172A] text-white text-[13px] font-medium shadow-lg"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  // Fallback if real school session's school was deleted
  if (session.role === 'school' && !loggedInSchool) {
    return (
      <LoginScreen
        admins={admins}
        schools={schools}
        notice={loginNotice}
        onLogin={handleLogin}
        onResetAdminPassword={handleResetAdminPassword}
        onResetSchoolPassword={handleResetSchoolPassword}
      />
    );
  }

  const activeStaffAccount =
    session.role === 'admin'
      ? admins.find((a) => a.id === session.adminId) || null
      : session.role === 'monitor'
      ? admins.find((a) => a.id === session.monitorId) || null
      : null;

  // Admin Portal OR Monitor Portal
  const portalTitle = isAdminCapabilities ? 'Admin Portal' : 'Monitor Portal';
  const breadcrumbLabel = selectedSchool
    ? `Schools / ${selectedSchool.name}`
    : navItems.find((n) => n.id === view)?.label || 'Overview';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E6EC]">
      <div className="px-4 py-3.5 border-b border-[#E2E6EC] shrink-0 space-y-2">
        <BrandEmblems size="sm" showLabels />
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="text-left text-[15px] font-bold tracking-tight text-[#0F172A] font-display whitespace-nowrap cursor-pointer leading-tight"
          >
            Monitoring PEF
          </button>
          <span className="text-[10px] font-semibold text-[#0F5C4E] tracking-wide uppercase">
            {portalTitle}
          </span>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[42px] ${
                active
                  ? 'bg-[#EAF3F1] text-[#0F5C4E]'
                  : 'text-[#4E5B6B] hover:bg-[#F6F7F9] hover:text-[#0F172A]'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 2 : 1.75} />
              <span className="truncate">{item.label}</span>
              {item.id === 'digimon' && (
                <span className="ml-auto text-[12px] font-mono tabular-nums opacity-70">
                  {assignments.filter((a) => {
                    const scoped =
                      isAdminCapabilities ||
                      a.monitorId ===
                        (session?.role === 'monitor' ? session.monitorId : previewMonitor?.id);
                    return scoped && a.status !== 'Submitted';
                  }).length}
                </span>
              )}
              {item.id === 'schools' && (
                <span className="ml-auto text-[12px] font-mono tabular-nums opacity-70">
                  {schools.length}
                </span>
              )}
              {item.id === 'indicators' && (
                <span className="ml-auto text-[12px] font-mono tabular-nums opacity-70">
                  {totalIndicatorChecks}
                </span>
              )}
              {item.id === 'corrections' && pendingCorrectionCount > 0 && (
                <span className="ml-auto px-2 py-0.5 rounded-full bg-[#D97706] text-white text-[11px] font-bold font-mono tabular-nums">
                  {pendingCorrectionCount}
                </span>
              )}
              {item.id === 'visits' && (
                <span className="ml-auto text-[12px] font-mono tabular-nums opacity-70">
                  {visits.length}
                </span>
              )}
              {item.id === 'districts' && (
                <span className="ml-auto text-[12px] font-mono tabular-nums opacity-70">
                  {districts.length}
                </span>
              )}
              {item.id === 'students' && (
                <span className="ml-auto text-[12px] font-mono tabular-nums opacity-70">
                  {students.length}
                </span>
              )}
              {item.id === 'staff' && (
                <span className="ml-auto text-[12px] font-mono tabular-nums opacity-70">
                  {staff.length}
                </span>
              )}
              {item.id === 'photos' && (
                <span className="ml-auto text-[12px] font-mono tabular-nums opacity-70">
                  {photos.length}
                </span>
              )}
              {item.id === 'accounts' && (
                <span className="ml-auto text-[12px] font-mono tabular-nums opacity-70">
                  {admins.length + schools.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E2E6EC] shrink-0 space-y-1">
        {isAdminCapabilities && (
          <button
            type="button"
            onClick={() => {
              setBackupModalOpen(true);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] font-medium text-[#4E5B6B] hover:bg-[#F6F7F9] hover:text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Database className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            Export &amp; Backup
          </button>
        )}

        <PWAInstallButton variant="sidebar" />

        <button
          type="button"
          onClick={() => {
            setSecurityModalOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] font-medium text-[#4E5B6B] hover:bg-[#F6F7F9] hover:text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap"
        >
          <KeyRound className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          Password &amp; OTP
        </button>

        <div className="px-3 pt-2.5 pb-1 border-t border-[#EEF0F4] mt-1">
          <div className="text-[13px] font-semibold text-[#0F172A] truncate">
            {activeUserName}
          </div>
          <div className="text-[11px] text-[#64748B] truncate">{activeRoleTitle}</div>
        </div>

        <button
          type="button"
          onClick={
            isTrueAdmin && previewMonitor
              ? () => {
                  setPreviewMonitor(null);
                  setView('accounts');
                }
              : handleLogout
          }
          className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-[13px] font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          {isTrueAdmin && previewMonitor ? 'Exit Monitor Preview' : 'Sign Out'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-[248px] shrink-0 fixed inset-y-0 left-0 z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-[268px] max-w-[82vw] h-full z-10">
            {SidebarContent}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="absolute top-3.5 right-3 p-1.5 rounded text-[#4E5B6B] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-[248px] min-w-0">
        {/* Admin previewing Monitor side banner */}
        {isTrueAdmin && previewMonitor && (
          <div className="no-print bg-[#0F2C27] text-white px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span>
              <strong>Admin Portal Control:</strong> Viewing Monitor Portal as{' '}
              <span className="underline">{previewMonitor.fullName}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setPreviewMonitor(null);
                setView('accounts');
              }}
              className="px-3 py-1 rounded bg-white text-[#0F2C27] text-[12px] font-semibold hover:bg-[#EAF3F1] cursor-pointer whitespace-nowrap"
            >
              Return to Admin Portal
            </button>
          </div>
        )}

        {/* Top Bar */}
        <header
          className={`no-print sticky top-0 z-20 h-14 lg:h-16 bg-white border-b border-[#E2E6EC] px-4 sm:px-8 items-center justify-between gap-4 ${
            view === 'digimon' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-md text-[#4E5B6B] hover:bg-[#F6F7F9] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-[13px] text-[#64748B] truncate">
              <span className="hidden sm:inline font-medium text-[#0F5C4E]">{portalTitle}</span>
              <span className="hidden sm:inline mx-2" aria-hidden="true">/</span>
              <span className="text-[#0F172A] font-medium">{breadcrumbLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="header" className="hidden sm:inline-flex" />
            <span className="hidden md:inline text-[12px] text-[#64748B] mr-1 truncate max-w-[160px]">
              {activeUserName}
            </span>
            <button
              type="button"
              onClick={() => openAddPhotoModal(selectedSchool?.id)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" strokeWidth={1.75} />
              <span className="hidden sm:inline">Upload Visit Photos</span>
              <span className="sm:hidden">Photos</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="lg:hidden min-h-[38px] p-2 rounded-md border border-[#CBD3DE] text-[#4E5B6B] hover:text-[#B91C1C] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active View */}
        <main
          className={
            view === 'digimon'
              ? 'flex-1 w-full max-w-[1360px] mx-auto px-0 lg:px-8 pt-0 lg:pt-8 pb-20 lg:pb-8'
              : 'flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-5 sm:py-8 pb-20 lg:pb-8'
          }
        >
          {!previewMonitor && !previewSchoolId && activeStaffAccount?.mustChangePassword && (
            <div className="no-print mb-5 rounded-lg border border-[#F2C94C] bg-[#FFFBEB] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" strokeWidth={2} />
                <div className="text-[13px] text-[#78350F] leading-snug">
                  <strong className="font-semibold">Update your starter password:</strong> Set a
                  private password and save a security question or backup recovery code for your
                  account.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(true)}
                className="min-h-[34px] px-3.5 py-1.5 rounded-md bg-[#B45309] text-white text-[12px] font-semibold hover:bg-[#92400E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Update Now
              </button>
            </div>
          )}

          {view === 'digimon' && (
            <DigimonAppView
              clusters={clusters}
              assignments={assignments}
              schools={schools}
              districts={districts}
              monitors={admins.filter((a) => a.accountRole === 'monitor')}
              isAdmin={isAdminCapabilities}
              currentMonitorId={
                session.role === 'monitor'
                  ? session.monitorId
                  : previewMonitor?.id
              }
              currentUserName={activeUserName}
              currentUsername={activeUserUsername}
              roleBadge={isAdminCapabilities ? 'Admin' : 'MEO'}
              onSignOut={handleLogout}
              onSaveCluster={handleSaveCluster}
              onDeleteCluster={handleDeleteCluster}
              onAddAssignments={handleAddAssignments}
              onUpdateAssignment={handleUpdateAssignment}
              onDeleteAssignment={handleDeleteAssignment}
              onSubmitInspection={handleSubmitDigimonInspection}
              onOpenSchool={openSchoolDossier}
              onNavigate={navigate}
              onOpenBackup={isAdminCapabilities ? () => setBackupModalOpen(true) : undefined}
              onResyncSchools={isAdminCapabilities ? handleResyncSchools : undefined}
              onOpenMapVerify={isAdminCapabilities ? () => setMapVerifyOpen(true) : undefined}
              lastMapSync={lastMapSync}
              studentsCount={students.length}
              staffCount={staff.length}
              visitsCount={visits.length}
              photosCount={photos.length}
              photos={photos}
              staff={staff}
              students={students}
              visits={visits}
              totalIndicatorChecks={totalIndicatorChecks}
              onNotify={showToast}
            />
          )}

          {view === 'overview' && (
            <OverviewView
              schools={schools}
              staff={staff}
              photos={photos}
              visits={visits}
              isAdmin={isAdminCapabilities}
              monitorCount={admins.filter((a) => a.accountRole === 'monitor').length}
              pendingCorrectionCount={pendingCorrectionCount}
              onNavigate={navigate}
              onOpenSchool={openSchoolDossier}
              onOpenPhoto={(id) => setLightboxPhotoId(id)}
              onAddSchool={openAddSchoolModal}
              onAddPhoto={() => openAddPhotoModal()}
              onCreateMonitorLogin={() => {
                setQuickCreateLogin('monitor');
                navigate('accounts');
              }}
              onCreateSchoolLogin={() => {
                setQuickCreateLogin('school');
                navigate('accounts');
              }}
            />
          )}

          {view === 'indicators' && (
            <IndicatorsView
              schools={indicatorSchools}
              indicatorTemplates={indicatorTemplates}
              reviewerName={activeUserName}
              isAdmin={isAdminCapabilities}
              onUpdateSchool={handleUpdateSchoolDirect}
              onAddTemplate={handleAddIndicatorTemplate}
              onDeleteTemplate={handleDeleteIndicatorTemplate}
              onOpenSchool={openSchoolDossier}
              onNotify={showToast}
            />
          )}

          {view === 'visits' && (
            <MonitorVisitsView
              visits={visits}
              schools={schools}
              districts={districts}
              currentMonitorName={activeUserName}
              currentMonitorUsername={activeUserUsername}
              isAdmin={isAdminCapabilities}
              onAddVisit={handleAddVisit}
              onDeleteVisit={handleDeleteVisit}
              onOpenSchool={openSchoolDossier}
            />
          )}

          {view === 'reports' && isAdminCapabilities && (
            <EvaluationReportsView
              districts={districts}
              schools={schools}
              staff={staff}
              photos={photos}
              visits={visits}
              adminName={activeUserName}
            />
          )}

          {view === 'districts' && isAdminCapabilities && (
            <DistrictsView
              districts={districts}
              schools={schools}
              onAddDistrict={handleAddDistrict}
              onUpdateDistrict={handleUpdateDistrict}
              onDeleteDistrict={handleDeleteDistrict}
              onAddTehsil={handleAddTehsil}
              onRemoveTehsil={handleRemoveTehsil}
            />
          )}

          {view === 'schools' && selectedSchool && (
            <SchoolDossier
              school={selectedSchool}
              students={students.filter((st) => st.schoolId === selectedSchool.id)}
              staff={staff.filter((m) => m.schoolId === selectedSchool.id)}
              photos={photos.filter((p) => p.schoolId === selectedSchool.id)}
              visits={visits.filter((v) => v.schoolId === selectedSchool.id)}
              reviewerName={activeUserName}
              isAdmin={isAdminCapabilities}
              onUpdateSchool={handleUpdateSchoolDirect}
              onBack={() => setSelectedSchoolId(null)}
              onEditSchool={(s) => {
                setEditingSchool(s);
                setSchoolModalOpen(true);
              }}
              onAddStudent={(schoolId) => openAddStudentModal(schoolId)}
              onEditStudent={(st) => {
                setEditingStudent(st);
                setDefaultStudentSchoolId(st.schoolId);
                setStudentModalOpen(true);
              }}
              onDeleteStudent={handleDeleteStudent}
              onAddStaff={(schoolId) => openAddStaffModal(schoolId)}
              onEditStaff={(m) => {
                setEditingStaff(m);
                setDefaultStaffSchoolId(m.schoolId);
                setStaffModalOpen(true);
              }}
              onDeleteStaff={handleDeleteStaff}
              onAddPhoto={(schoolId, cat) => openAddPhotoModal(schoolId, cat)}
              onOpenPhoto={(id) => setLightboxPhotoId(id)}
              onOpenSchoolPortal={
                isAdminCapabilities ? (schoolId) => setPreviewSchoolId(schoolId) : undefined
              }
              onNotify={showToast}
            />
          )}

          {view === 'schools' && !selectedSchool && (
            <SchoolsView
              schools={schools}
              districts={districts}
              staff={staff}
              photos={photos}
              canDelete={isAdminCapabilities}
              isAdmin={isAdminCapabilities}
              onOpenSchool={openSchoolDossier}
              onAddSchool={openAddSchoolModal}
              onEditSchool={(s) => {
                setEditingSchool(s);
                setSchoolModalOpen(true);
              }}
              onDeleteSchool={handleDeleteSchool}
            />
          )}

          {view === 'students' && (
            <StudentsView
              students={students}
              schools={schools}
              districts={districts}
              isAdmin={isAdminCapabilities}
              onAddStudent={(sid) => openAddStudentModal(sid)}
              onEditStudent={(st) => {
                setEditingStudent(st);
                setDefaultStudentSchoolId(st.schoolId);
                setStudentModalOpen(true);
              }}
              onDeleteStudent={handleDeleteStudent}
              onOpenSchool={openSchoolDossier}
              onNotify={showToast}
            />
          )}

          {view === 'staff' && (
            <StaffView
              staff={staff}
              schools={schools}
              districts={districts}
              isAdmin={isAdminCapabilities}
              onAddStaff={() => openAddStaffModal()}
              onEditStaff={(m) => {
                setEditingStaff(m);
                setDefaultStaffSchoolId(m.schoolId);
                setStaffModalOpen(true);
              }}
              onDeleteStaff={handleDeleteStaff}
              onOpenSchool={openSchoolDossier}
            />
          )}

          {view === 'photos' && (
            <PhotosView
              photos={photos}
              schools={schools}
              isAdmin={isAdminCapabilities}
              onAddPhoto={() => openAddPhotoModal()}
              onOpenPhoto={(id) => setLightboxPhotoId(id)}
              onOpenSchool={openSchoolDossier}
              onNotify={showToast}
            />
          )}

          {view === 'locations' && (
            <LocationsView
              schools={schools}
              staff={staff}
              photos={photos}
              onOpenSchool={openSchoolDossier}
            />
          )}

          {view === 'corrections' && isAdminCapabilities && (
            <CorrectionRequestsView
              assignments={assignments}
              schools={schools}
              currentAdminName={
                session?.role === 'admin' ? session.adminName || session.username : 'Administrator'
              }
              onDecideCorrection={handleDecideCorrection}
              onOpenSchool={openSchoolDossier}
            />
          )}

          {view === 'accounts' && isAdminCapabilities && session.role === 'admin' && (
            <AccountsView
              admins={admins}
              schools={schools}
              districts={districts}
              currentAdminId={session.adminId}
              initialCreateMode={quickCreateLogin}
              onClearInitialCreateMode={() => setQuickCreateLogin(null)}
              onAddAdmin={handleAddAdmin}
              onUpdateAdmin={handleUpdateAdmin}
              onDeleteAdmin={handleDeleteAdmin}
              onSaveSchoolRecord={handleSaveSchool}
              onAddSchool={openAddSchoolModal}
              onEditSchool={(s) => {
                setEditingSchool(s);
                setSchoolModalOpen(true);
              }}
              onUpdateSchool={handleUpdateSchoolDirect}
              onDeleteSchool={handleDeleteSchool}
              onPreviewSchoolPortal={(schoolId) => setPreviewSchoolId(schoolId)}
              onPreviewMonitorPortal={(monitor) => {
                setPreviewMonitor(monitor);
                setView('digimon');
              }}
              onOpenMySecurity={() => setSecurityModalOpen(true)}
              onNotify={showToast}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar (56px height) */}
        <nav
          aria-label="Mobile navigation"
          className={`no-print lg:hidden fixed bottom-0 inset-x-0 z-20 h-14 bg-white border-t border-[#E2E6EC] grid ${
            mobileTabs.length === 2 ? 'grid-cols-2' : 'grid-cols-5'
          }`}
        >
          {mobileTabs.map((tabId) => {
            const item = navItems.find((n) => n.id === tabId) || ALL_NAV_ITEMS.find((n) => n.id === tabId)!;
            const Icon = item.icon;
            const active = view === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => navigate(tabId)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#0F5C4E]' : 'text-[#64748B]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.75} />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Modals */}
      <SchoolModal
        open={schoolModalOpen}
        initialSchool={editingSchool}
        districts={districts}
        existingAdmins={admins}
        existingSchools={schools}
        onQuickAddDistrict={handleQuickAddDistrict}
        onQuickAddTehsil={handleQuickAddTehsil}
        onClose={() => setSchoolModalOpen(false)}
        onSave={handleSaveSchool}
      />

      <StaffModal
        open={staffModalOpen}
        schools={schools}
        initialStaff={editingStaff}
        defaultSchoolId={defaultStaffSchoolId}
        onClose={() => setStaffModalOpen(false)}
        onSave={handleSaveStaff}
      />

      <StudentModal
        open={studentModalOpen}
        schools={schools}
        existingStudents={students}
        initialStudent={editingStudent}
        defaultSchoolId={defaultStudentSchoolId}
        onClose={() => setStudentModalOpen(false)}
        onSave={handleSaveStudent}
      />

      <PhotoModal
        open={photoModalOpen}
        schools={schools}
        initialPhoto={editingPhoto}
        defaultSchoolId={defaultPhotoSchoolId}
        defaultCategory={defaultPhotoCategory}
        uploaderRole="monitor"
        uploaderName={activeUserName}
        onClose={() => setPhotoModalOpen(false)}
        onSaveBatch={handleSavePhotoBatch}
      />

      <PhotoLightbox
        photo={lightboxPhoto}
        school={lightboxPhoto ? schoolMap.get(lightboxPhoto.schoolId) : undefined}
        isAdmin={isActingAsMonitor || isAdminCapabilities}
        verifierName={activeUserName}
        onClose={() => setLightboxPhotoId(null)}
        onEdit={(p) => {
          setLightboxPhotoId(null);
          setEditingPhoto(p);
          setDefaultPhotoSchoolId(p.schoolId);
          setPhotoModalOpen(true);
        }}
        onDelete={handleDeletePhoto}
        onVerify={handleVerifyPhoto}
        onOpenSchool={openSchoolDossier}
        onNotify={showToast}
        onPrev={
          lightboxIndex > 0
            ? () => setLightboxPhotoId(visiblePhotos[lightboxIndex - 1].id)
            : undefined
        }
        onNext={
          lightboxIndex >= 0 && lightboxIndex < visiblePhotos.length - 1
            ? () => setLightboxPhotoId(visiblePhotos[lightboxIndex + 1].id)
            : undefined
        }
      />

      {isAdminCapabilities && (
        <BackupModal
          open={backupModalOpen}
          districts={districts}
          schools={schools}
          staff={staff}
          photos={photos}
          visits={visits}
          admins={admins}
          indicatorTemplates={indicatorTemplates}
          onClose={() => setBackupModalOpen(false)}
          onRestore={handleRestore}
          onResetDemo={handleResetDemo}
        />
      )}

      {activeStaffAccount && (
        <ChangePasswordModal
          open={securityModalOpen}
          accountLabel={`${activeStaffAccount.fullName} (@${activeStaffAccount.username})`}
          accountRole={activeStaffAccount.accountRole}
          currentPasswordHash={activeStaffAccount.password}
          existingQuestion={activeStaffAccount.securityQuestion}
          hasRecoveryCode={Boolean(activeStaffAccount.recoveryCodeHash)}
          existingEmail={activeStaffAccount.email}
          existingPhone={activeStaffAccount.phone}
          emailVerified={Boolean(activeStaffAccount.emailVerified)}
          phoneVerified={Boolean(activeStaffAccount.phoneVerified)}
          admins={admins}
          schools={schools}
          currentAdminId={activeStaffAccount.id}
          isFirstTimeWarning={Boolean(activeStaffAccount.mustChangePassword)}
          onClose={() => setSecurityModalOpen(false)}
          onSave={handleSaveMySecurity}
          onNotify={showToast}
        />
      )}

      {isAdminCapabilities && mapVerifyOpen && (
        <MapVerifyModal
          open={mapVerifyOpen}
          schools={schools}
          indicatorTemplates={indicatorTemplates}
          lastSync={lastMapSync}
          onApplySchools={handleApplyMapSync}
          onClose={() => setMapVerifyOpen(false)}
        />
      )}

      <OfflineIndicator />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-16 lg:bottom-5 right-4 lg:right-5 z-50 px-4 py-2.5 rounded-md bg-[#0F172A] text-white text-[13px] font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
