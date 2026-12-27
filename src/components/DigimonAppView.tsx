import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CalendarClock,
  CalendarX2,
  Camera,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileBarChart2,
  FileEdit,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  School as SchoolIcon,
  Search,
  Send,
  Server,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { BrandEmblems } from './BrandEmblems';
import { PWAInstallButton } from './PWAInstallButton';
import {
  MobileClusterList,
  MobileSchoolDetailScreen,
  MobileSchoolsDirectory,
  MobileSisSubmittedList,
} from './MobileSchoolInspectionFlow';
import { RYK_MAPS_SOURCE_URL } from '../data/rykSchoolsData';
import { PUNJAB_MAPS_SOURCE_URL } from '../data/punjabMapSchoolsData';
import { VISIT_TYPES, createVisitChecklist } from '../data/pefPolicies';
import type { LastMapSyncInfo } from '../utils/mapsSyncApi';
import type {
  AdminAccount,
  AppView,
  DistrictEntry,
  InspectionAssignment,
  MonitorVisit,
  PhotoLog,
  School,
  SchoolCategory,
  SchoolCluster,
  StaffMember,
  StudentRecord,
  VisitType,
} from '../types/mne';
import {
  currentTimeHhMm,
  exportCsv,
  formatDisplayDate,
  generateId,
  getIndicatorSummary,
  getSchoolAttendanceTotals,
  todayIso,
} from '../utils/storage';

type QueueTab =
  | 'today'
  | 'tomorrow'
  | 'draft'
  | 'overdue'
  | 'submitted'
  | 'sis_pending'
  | 'sis_submitted'
  | 'clusters'
  | 'all';

interface DigimonAppViewProps {
  clusters: SchoolCluster[];
  assignments: InspectionAssignment[];
  schools: School[];
  districts: DistrictEntry[];
  monitors: AdminAccount[];
  isAdmin: boolean;
  currentMonitorId?: string;
  currentUserName: string;
  currentUsername: string;
  roleBadge?: string;
  onSignOut?: () => void;
  onSaveCluster: (cluster: SchoolCluster) => void;
  onDeleteCluster: (clusterId: string) => void;
  onAddAssignments: (items: InspectionAssignment[]) => void;
  onUpdateAssignment: (item: InspectionAssignment) => void;
  onDeleteAssignment: (assignmentId: string) => void;
  onSubmitInspection: (assignment: InspectionAssignment, visit: MonitorVisit) => void;
  onOpenSchool: (schoolId: string) => void;
  onNavigate?: (view: AppView) => void;
  onOpenBackup?: () => void;
  onResyncSchools?: () => void;
  onOpenMapVerify?: () => void;
  lastMapSync?: LastMapSyncInfo | null;
  studentsCount?: number;
  staffCount?: number;
  visitsCount?: number;
  photosCount?: number;
  photos?: PhotoLog[];
  staff?: StaffMember[];
  students?: StudentRecord[];
  visits?: MonitorVisit[];
  totalIndicatorChecks?: number;
  onNotify: (msg: string) => void;
}

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function csvSafe(val: string | number | null | undefined): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/^[=+\-@\t\r]/.test(str)) return `'${str}`;
  return str;
}

export function DigimonAppView({
  clusters,
  assignments,
  schools,
  districts,
  monitors,
  isAdmin,
  currentMonitorId,
  currentUserName,
  currentUsername,
  roleBadge,
  onSignOut,
  onSaveCluster,
  onDeleteCluster,
  onAddAssignments,
  onUpdateAssignment,
  onDeleteAssignment,
  onSubmitInspection,
  onOpenSchool,
  onNavigate,
  onOpenBackup,
  onResyncSchools,
  onOpenMapVerify,
  lastMapSync = null,
  studentsCount = 0,
  staffCount = 0,
  visitsCount = 0,
  photosCount = 0,
  photos = [],
  staff = [],
  students = [],
  visits = [],
  totalIndicatorChecks = 0,
  onNotify,
}: DigimonAppViewProps) {
  const today = useMemo(() => todayIso(), []);
  const tomorrow = useMemo(() => getTomorrowIso(), []);
  const [confirmResync, setConfirmResync] = useState(false);
  const [aSchoolSearch, setASchoolSearch] = useState('');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [mobileSelectedAssignmentId, setMobileSelectedAssignmentId] = useState<string | null>(null);
  const [mobileDirectoryCategory, setMobileDirectoryCategory] = useState<'All' | SchoolCategory | null>(null);

  const rykSchoolCount = useMemo(
    () => schools.filter((s) => s.district === 'Rahim Yar Khan').length,
    [schools]
  );

  const schoolCategoryCounts = useMemo(() => {
    const c: Record<string, number> = { All: schools.length, EVS: 0, FAS: 0, NSP: 0, PSRap: 0 };
    for (const s of schools) {
      c[s.category] = (c[s.category] || 0) + 1;
    }
    return c;
  }, [schools]);

  const [activeQueue, setActiveQueue] = useState<QueueTab>('today');
  const [search, setSearch] = useState('');
  const [filterMonitorId, setFilterMonitorId] = useState('All');
  const [filterVisitType, setFilterVisitType] = useState<string>('All');
  const [filterProvince, setFilterProvince] = useState('All');
  const [filterDistrict, setFilterDistrict] = useState('All');
  const [filterDate, setFilterDate] = useState('');

  // Inline delete confirm IDs (avoids window.confirm)
  const [confirmDeleteClusterId, setConfirmDeleteClusterId] = useState<string | null>(null);
  const [confirmDeleteAssignmentId, setConfirmDeleteAssignmentId] = useState<string | null>(null);

  // Cluster Modal State
  const [clusterModalOpen, setClusterModalOpen] = useState(false);
  const [editingCluster, setEditingCluster] = useState<SchoolCluster | null>(null);
  const [cName, setCName] = useState('');
  const [cCode, setCCode] = useState('');
  const [cProvince, setCProvince] = useState('Punjab');
  const [cDistrict, setCDistrict] = useState('');
  const [cTehsil, setCTehsil] = useState('');
  const [cMonitorId, setCMonitorId] = useState('');
  const [cSchoolIds, setCSchoolIds] = useState<string[]>([]);
  const [cSchoolSearch, setCSchoolSearch] = useState('');
  const [cNotes, setCNotes] = useState('');
  const [cError, setCError] = useState('');

  // Assign Inspection Modal State
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [aMode, setAMode] = useState<'cluster' | 'school'>('cluster');
  const [aClusterId, setAClusterId] = useState('');
  const [aSchoolId, setASchoolId] = useState('');
  const [aMonitorId, setAMonitorId] = useState('');
  const [aVisitType, setAVisitType] = useState<VisitType>('Functionality Visit');
  const [aDate, setADate] = useState(today);
  const [aNotes, setANotes] = useState('');
  const [aError, setAError] = useState('');

  // Inspection Execution / View Modal State
  const [activeAssignment, setActiveAssignment] = useState<InspectionAssignment | null>(null);
  const [fApproved, setFApproved] = useState<number>(0);
  const [fMaintenance, setFMaintenance] = useState<number>(0);
  const [fRejected, setFRejected] = useState<number>(0);
  const [fSisReported, setFSisReported] = useState<string>('');
  const [fPhysicalHeadcount, setFPhysicalHeadcount] = useState<string>('');
  const [fGhostStudents, setFGhostStudents] = useState<string>('');
  const [fTeacherReg, setFTeacherReg] = useState<string>('');
  const [fTeacherPresent, setFTeacherPresent] = useState<string>('');
  const [fBooksDemand, setFBooksDemand] = useState<string>('');
  const [fBooksReceived, setFBooksReceived] = useState<string>('');
  const [fBooksDistributed, setFBooksDistributed] = useState<string>('');
  const [fBooksDeficit, setFBooksDeficit] = useState<string>('');
  const [fTeacherRegDate, setFTeacherRegDate] = useState('');
  const [fVisitRegDate, setFVisitRegDate] = useState('');
  const [fFaultAreas, setFFaultAreas] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [fError, setFError] = useState('');

  const schoolMap = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);
  const clusterMap = useMemo(() => new Map(clusters.map((c) => [c.id, c])), [clusters]);
  const monitorMap = useMemo(() => new Map(monitors.map((m) => [m.id, m])), [monitors]);

  const provinces = useMemo(
    () => Array.from(new Set(districts.map((d) => d.province || 'Punjab'))).sort(),
    [districts]
  );
  const districtOptions = useMemo(
    () =>
      districts
        .filter((d) => filterProvince === 'All' || (d.province || 'Punjab') === filterProvince)
        .map((d) => d.name)
        .sort(),
    [districts, filterProvince]
  );
  const clusterDistrictOptions = useMemo(
    () => districts.filter((d) => (d.province || 'Punjab') === cProvince),
    [districts, cProvince]
  );
  const clusterTehsilOptions = useMemo(
    () => clusterDistrictOptions.find((d) => d.name === cDistrict)?.tehsils || [],
    [clusterDistrictOptions, cDistrict]
  );

  // Scope records to the signed-in monitor when not in Admin mode
  const scopedAssignments = useMemo(() => {
    if (isAdmin) return assignments;
    if (!currentMonitorId) return [];
    return assignments.filter((a) => a.monitorId === currentMonitorId);
  }, [assignments, isAdmin, currentMonitorId]);

  const scopedClusters = useMemo(() => {
    if (isAdmin) return clusters;
    if (!currentMonitorId) return [];
    return clusters.filter((c) => c.assignedMonitorId === currentMonitorId);
  }, [clusters, isAdmin, currentMonitorId]);

  // Queue counts (live KPI counters)
  const counts = useMemo(() => {
    let todayCount = 0;
    let tomorrowCount = 0;
    let draftCount = 0;
    let overdueCount = 0;
    let submittedCount = 0;
    let sisPendingCount = 0;
    let sisSubmittedCount = 0;

    for (const a of scopedAssignments) {
      const isSubmitted = a.status === 'Submitted';
      const isOverdue = !isSubmitted && a.scheduledDate < today;

      if (!isSubmitted && a.scheduledDate === today) todayCount += 1;
      if (!isSubmitted && a.scheduledDate === tomorrow) tomorrowCount += 1;
      if (a.status === 'Draft') draftCount += 1;
      if (isOverdue) overdueCount += 1;
      if (isSubmitted) submittedCount += 1;
      if (a.visitType === 'SIS Verification' && !isSubmitted) sisPendingCount += 1;
      if (a.visitType === 'SIS Verification' && isSubmitted) sisSubmittedCount += 1;
    }

    return {
      today: todayCount,
      tomorrow: tomorrowCount,
      draft: draftCount,
      overdue: overdueCount,
      submitted: submittedCount,
      sis_pending: sisPendingCount,
      sis_submitted: sisSubmittedCount,
      clusters: scopedClusters.length,
      all: scopedAssignments.length,
    };
  }, [scopedAssignments, scopedClusters.length, today, tomorrow]);

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedAssignments
      .filter((a) => {
        const isSubmitted = a.status === 'Submitted';
        if (activeQueue === 'today' && !(!isSubmitted && a.scheduledDate === today)) return false;
        if (activeQueue === 'tomorrow' && !(!isSubmitted && a.scheduledDate === tomorrow)) return false;
        if (activeQueue === 'draft' && a.status !== 'Draft') return false;
        if (activeQueue === 'overdue' && !(!isSubmitted && a.scheduledDate < today)) return false;
        if (activeQueue === 'submitted' && !isSubmitted) return false;
        if (activeQueue === 'sis_pending' && !(a.visitType === 'SIS Verification' && !isSubmitted))
          return false;
        if (activeQueue === 'sis_submitted' && !(a.visitType === 'SIS Verification' && isSubmitted))
          return false;

        if (isAdmin && filterMonitorId !== 'All' && a.monitorId !== filterMonitorId) return false;
        if (filterVisitType !== 'All' && a.visitType !== filterVisitType) return false;
        if (filterDate && a.scheduledDate !== filterDate) return false;

        const sch = schoolMap.get(a.schoolId);
        if (filterProvince !== 'All' && (sch?.province || 'Punjab') !== filterProvince) return false;
        if (filterDistrict !== 'All' && sch?.district !== filterDistrict) return false;

        if (q) {
          const cluster = a.clusterId ? clusterMap.get(a.clusterId) : undefined;
          const hay = [
            sch?.name,
            sch?.completeCode,
            sch?.emisCode,
            sch?.district,
            sch?.tehsil,
            a.monitorName,
            a.visitType,
            cluster?.name,
            cluster?.code,
            a.notes,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (activeQueue === 'overdue' || activeQueue === 'today' || activeQueue === 'tomorrow') {
          return a.scheduledDate.localeCompare(b.scheduledDate);
        }
        return b.scheduledDate.localeCompare(a.scheduledDate);
      });
  }, [
    scopedAssignments,
    activeQueue,
    today,
    tomorrow,
    isAdmin,
    filterMonitorId,
    filterVisitType,
    filterDate,
    filterProvince,
    filterDistrict,
    search,
    schoolMap,
    clusterMap,
  ]);

  const filteredClusters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedClusters.filter((c) => {
      if (filterProvince !== 'All' && (c.province || 'Punjab') !== filterProvince) return false;
      if (filterDistrict !== 'All' && c.district !== filterDistrict) return false;
      if (isAdmin && filterMonitorId !== 'All' && c.assignedMonitorId !== filterMonitorId)
        return false;
      if (q) {
        const mon = monitorMap.get(c.assignedMonitorId);
        const schNames = c.schoolIds
          .map((id) => schoolMap.get(id)?.name || '')
          .join(' ');
        const hay = `${c.name} ${c.code} ${c.district} ${c.tehsil} ${mon?.fullName || ''} ${schNames}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    scopedClusters,
    filterProvince,
    filterDistrict,
    isAdmin,
    filterMonitorId,
    search,
    monitorMap,
    schoolMap,
  ]);

  // Open Cluster Create/Edit Modal
  const openCreateCluster = () => {
    setEditingCluster(null);
    setCName('');
    setCCode(`CLU-${String(clusters.length + 1).padStart(2, '0')}`);
    const firstDist = districts[0];
    setCProvince(firstDist?.province || 'Punjab');
    setCDistrict(firstDist?.name || '');
    setCTehsil(firstDist?.tehsils[0] || '');
    setCMonitorId(monitors[0]?.id || '');
    setCSchoolIds([]);
    setCSchoolSearch('');
    setCNotes('');
    setCError('');
    setClusterModalOpen(true);
  };

  const openEditCluster = (cluster: SchoolCluster) => {
    setEditingCluster(cluster);
    setCName(cluster.name);
    setCCode(cluster.code);
    setCProvince(cluster.province || 'Punjab');
    setCDistrict(cluster.district);
    setCTehsil(cluster.tehsil);
    setCMonitorId(cluster.assignedMonitorId);
    setCSchoolIds([...cluster.schoolIds]);
    setCSchoolSearch('');
    setCNotes(cluster.notes);
    setCError('');
    setClusterModalOpen(true);
  };

  const handleSaveClusterForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) {
      setCError('Cluster name is required.');
      return;
    }
    if (!cCode.trim()) {
      setCError('Cluster code is required.');
      return;
    }
    if (!cMonitorId) {
      setCError('Select a Monitor to assign this cluster.');
      return;
    }
    if (cSchoolIds.length === 0) {
      setCError('Select at least one school for this cluster.');
      return;
    }
    const now = new Date().toISOString();
    const record: SchoolCluster = {
      id: editingCluster?.id || generateId('clu'),
      name: cName.trim(),
      code: cCode.trim().toUpperCase(),
      province: cProvince || 'Punjab',
      district: cDistrict,
      tehsil: cTehsil,
      assignedMonitorId: cMonitorId,
      schoolIds: cSchoolIds,
      notes: cNotes.trim(),
      createdAt: editingCluster?.createdAt || now,
      updatedAt: now,
    };
    onSaveCluster(record);
    setClusterModalOpen(false);
  };

  const toggleClusterSchool = (schoolId: string) => {
    setCSchoolIds((prev) =>
      prev.includes(schoolId) ? prev.filter((id) => id !== schoolId) : [...prev, schoolId]
    );
  };

  const filteredModalSchools = useMemo(() => {
    const q = cSchoolSearch.trim().toLowerCase();
    return schools.filter((s) => {
      if (!q) return true;
      return `${s.name} ${s.completeCode} ${s.emisCode} ${s.district} ${s.tehsil}`
        .toLowerCase()
        .includes(q);
    });
  }, [schools, cSchoolSearch]);

  const filteredAssignSchools = useMemo(() => {
    const q = aSchoolSearch.trim().toLowerCase();
    return schools.filter((s) => {
      if (!q) return true;
      return `${s.name} ${s.completeCode} ${s.emisCode} ${s.district} ${s.tehsil}`
        .toLowerCase()
        .includes(q);
    });
  }, [schools, aSchoolSearch]);

  // Open Assign Inspection Modal
  const openAssignModal = (presetCluster?: SchoolCluster) => {
    if (presetCluster) {
      setAMode('cluster');
      setAClusterId(presetCluster.id);
      setAMonitorId(presetCluster.assignedMonitorId || monitors[0]?.id || '');
    } else if (clusters.length > 0) {
      setAMode('cluster');
      setAClusterId(clusters[0].id);
      setAMonitorId(clusters[0].assignedMonitorId || monitors[0]?.id || '');
    } else {
      setAMode('school');
      setASchoolId(schools[0]?.id || '');
      setAMonitorId(monitors[0]?.id || '');
    }
    setASchoolId(schools[0]?.id || '');
    setASchoolSearch('');
    setAVisitType('Functionality Visit');
    setADate(activeQueue === 'tomorrow' ? tomorrow : today);
    setANotes('');
    setAError('');
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aDate) {
      setAError('Please choose a scheduled inspection date.');
      return;
    }
    const monitor = monitorMap.get(aMonitorId);
    if (!monitor) {
      setAError('Please select a Monitor.');
      return;
    }

    let targetSchoolIds: string[] = [];
    let clusterId: string | undefined;

    if (aMode === 'cluster') {
      const clu = clusterMap.get(aClusterId);
      if (!clu || clu.schoolIds.length === 0) {
        setAError('Select a cluster with at least one school.');
        return;
      }
      targetSchoolIds = clu.schoolIds.filter((id) => schoolMap.has(id));
      clusterId = clu.id;
    } else {
      if (!aSchoolId || !schoolMap.has(aSchoolId)) {
        setAError('Select a school to assign.');
        return;
      }
      targetSchoolIds = [aSchoolId];
    }

    if (targetSchoolIds.length === 0) {
      setAError('No valid schools found to assign.');
      return;
    }

    const now = new Date().toISOString();
    const newItems: InspectionAssignment[] = [];
    let skippedDupes = 0;

    for (const sid of targetSchoolIds) {
      const duplicate = assignments.some(
        (existing) =>
          existing.schoolId === sid &&
          existing.scheduledDate === aDate &&
          existing.visitType === aVisitType &&
          existing.status !== 'Submitted'
      );
      if (duplicate) {
        skippedDupes += 1;
        continue;
      }
      const sch = schoolMap.get(sid);
      newItems.push({
        id: generateId('asn'),
        clusterId,
        schoolId: sid,
        monitorId: monitor.id,
        monitorName: monitor.fullName,
        visitType: aVisitType,
        scheduledDate: aDate,
        status: 'Assigned',
        notes: aNotes.trim(),
        sisReportedStudents: aVisitType === 'SIS Verification' ? sch?.enrollment : undefined,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (newItems.length === 0) {
      setAError(
        'All selected schools already have an active assignment for that date and visit type.'
      );
      return;
    }

    onAddAssignments(newItems);
    if (skippedDupes > 0) {
      onNotify(
        `Assigned ${newItems.length} inspection(s) to ${monitor.fullName} (${skippedDupes} duplicate skipped).`
      );
    }
    setAssignModalOpen(false);
  };

  // Open Inspection Modal
  const openInspectionModal = (asn: InspectionAssignment) => {
    const sch = schoolMap.get(asn.schoolId);
    const indSummary = sch ? getIndicatorSummary(sch) : { approved: 0, maintenance: 0, rejected: 0 };

    setActiveAssignment(asn);
    setFApproved(asn.approvedCount ?? indSummary.approved);
    setFMaintenance(asn.maintenanceCount ?? indSummary.maintenance);
    setFRejected(asn.rejectedCount ?? indSummary.rejected);
    setFSisReported(
      asn.sisReportedStudents !== undefined
        ? String(asn.sisReportedStudents)
        : sch
        ? String(sch.enrollment)
        : ''
    );
    setFPhysicalHeadcount(
      asn.physicalHeadcount !== undefined ? String(asn.physicalHeadcount) : ''
    );
    setFGhostStudents(asn.ghostStudentsFound !== undefined ? String(asn.ghostStudentsFound) : '');
    setFTeacherReg(
      asn.teacherRegisteredCount !== undefined ? String(asn.teacherRegisteredCount) : ''
    );
    setFTeacherPresent(
      asn.teacherPresentCount !== undefined ? String(asn.teacherPresentCount) : ''
    );
    setFBooksDemand(asn.booksDemand !== undefined ? String(asn.booksDemand) : '');
    setFBooksReceived(asn.booksReceived !== undefined ? String(asn.booksReceived) : '');
    setFBooksDistributed(asn.booksDistributed !== undefined ? String(asn.booksDistributed) : '');
    setFBooksDeficit(asn.booksDeficit !== undefined ? String(asn.booksDeficit) : '');
    setFTeacherRegDate(asn.teacherRegisterLastDate || sch?.teacherAttendanceRegisterDate || today);
    setFVisitRegDate(asn.visitRegisterLastDate || sch?.visitRegisterDate || today);
    setFFaultAreas(asn.faultAreas || '');
    setFNotes(asn.notes || '');
    setFError('');
  };

  const buildUpdatedAssignment = (
    base: InspectionAssignment,
    status: 'Draft' | 'Submitted'
  ): InspectionAssignment => {
    const now = new Date().toISOString();
    const numOrUndef = (v: string) => {
      if (v.trim() === '') return undefined;
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined;
    };
    const booksDem = numOrUndef(fBooksDemand);
    const booksDist = numOrUndef(fBooksDistributed);
    const computedDeficit =
      fBooksDeficit.trim() !== ''
        ? numOrUndef(fBooksDeficit)
        : booksDem !== undefined && booksDist !== undefined
        ? Math.max(0, booksDem - booksDist)
        : undefined;

    return {
      ...base,
      status,
      draftedAt: status === 'Draft' ? now : base.draftedAt,
      submittedAt: status === 'Submitted' ? now : base.submittedAt,
      approvedCount: Math.max(0, Number(fApproved) || 0),
      maintenanceCount: Math.max(0, Number(fMaintenance) || 0),
      rejectedCount: Math.max(0, Number(fRejected) || 0),
      sisReportedStudents: numOrUndef(fSisReported),
      physicalHeadcount: numOrUndef(fPhysicalHeadcount),
      ghostStudentsFound: numOrUndef(fGhostStudents),
      teacherRegisteredCount: numOrUndef(fTeacherReg),
      teacherPresentCount: numOrUndef(fTeacherPresent),
      booksDemand: booksDem,
      booksReceived: numOrUndef(fBooksReceived),
      booksDistributed: booksDist,
      booksDeficit: computedDeficit,
      teacherRegisterLastDate: fTeacherRegDate || undefined,
      visitRegisterLastDate: fVisitRegDate || undefined,
      faultAreas: fFaultAreas.trim(),
      notes: fNotes.trim(),
      updatedAt: now,
    };
  };

  const handleSaveDraft = () => {
    if (!activeAssignment) return;
    const updated = buildUpdatedAssignment(activeAssignment, 'Draft');
    onUpdateAssignment(updated);
    setActiveAssignment(null);
    onNotify('Inspection saved to Draft queue.');
  };

  const handleSubmitFinal = () => {
    if (!activeAssignment) return;
    if (
      activeAssignment.visitType === 'SIS Verification' &&
      fPhysicalHeadcount.trim() === ''
    ) {
      setFError('Enter physical headcount to submit SIS Verification.');
      return;
    }

    const sch = schoolMap.get(activeAssignment.schoolId);
    const att = sch
      ? getSchoolAttendanceTotals(sch)
      : { totalClasses: 0, totalStudents: 0, presentStudents: 0 };

    const updated = buildUpdatedAssignment(activeAssignment, 'Submitted');
    const visitId = generateId('vis');
    updated.visitId = visitId;

    const faultList = (updated.faultAreas || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const visit: MonitorVisit = {
      id: visitId,
      schoolId: activeAssignment.schoolId,
      monitorName: activeAssignment.monitorName || currentUserName,
      monitorUsername:
        monitorMap.get(activeAssignment.monitorId)?.username || currentUsername || 'monitor',
      visitDate: today,
      visitTime: currentTimeHhMm(),
      visitType: activeAssignment.visitType,
      purpose: `Monitoring PEF Scheduled ${activeAssignment.visitType} (${activeAssignment.scheduledDate})`,
      checklist: createVisitChecklist(activeAssignment.visitType),
      approvedCount: updated.approvedCount ?? 0,
      maintenanceCount: updated.maintenanceCount ?? 0,
      rejectedCount: updated.rejectedCount ?? 0,
      faultAreas: faultList,
      totalClassesSnapshot: att.totalClasses,
      totalEnrollmentSnapshot: updated.sisReportedStudents ?? att.totalStudents,
      presentStudentsSnapshot: updated.physicalHeadcount ?? att.presentStudents,
      sisReportedStudents: updated.sisReportedStudents,
      physicalHeadcount: updated.physicalHeadcount,
      ghostStudentsFound: updated.ghostStudentsFound,
      teacherRegisteredCount: updated.teacherRegisteredCount,
      teacherPresentCount: updated.teacherPresentCount,
      booksDemand: updated.booksDemand,
      booksReceived: updated.booksReceived,
      booksDistributed: updated.booksDistributed,
      booksDeficit: updated.booksDeficit,
      teacherRegisterLastDate: updated.teacherRegisterLastDate,
      visitRegisterLastDate: updated.visitRegisterLastDate,
      summaryNotes: updated.notes || `Completed via Monitoring PEF.`,
      createdAt: new Date().toISOString(),
    };

    onSubmitInspection(updated, visit);
    setActiveAssignment(null);
  };

  const handleExportScheduleCsv = () => {
    if (!isAdmin) return;
    exportCsv(
      'PEF_Monitor_Pro_Schedule',
      [
        'Scheduled Date',
        'Status',
        'Overdue',
        'Visit Type',
        'Cluster',
        'Complete Code',
        'School Name',
        'Province',
        'District',
        'Tehsil',
        'Monitor',
        'Approved',
        'Maintenance',
        'Rejected',
        'SIS Reported',
        'Physical Headcount',
        'Ghost Students',
        'Books Distributed',
        'Books Deficit',
        'Fault Areas',
        'Notes',
      ],
      scopedAssignments.map((a) => {
        const sch = schoolMap.get(a.schoolId);
        const clu = a.clusterId ? clusterMap.get(a.clusterId) : undefined;
        const overdue = a.status !== 'Submitted' && a.scheduledDate < today ? 'Yes' : 'No';
        return [
          csvSafe(a.scheduledDate),
          csvSafe(a.status),
          overdue,
          csvSafe(a.visitType),
          csvSafe(clu ? `${clu.code} - ${clu.name}` : 'Single School'),
          csvSafe(sch?.completeCode || sch?.emisCode || ''),
          csvSafe(sch?.name || ''),
          csvSafe(sch?.province || 'Punjab'),
          csvSafe(sch?.district || ''),
          csvSafe(sch?.tehsil || ''),
          csvSafe(a.monitorName),
          a.approvedCount ?? '',
          a.maintenanceCount ?? '',
          a.rejectedCount ?? '',
          a.sisReportedStudents ?? '',
          a.physicalHeadcount ?? '',
          a.ghostStudentsFound ?? '',
          a.booksDistributed ?? '',
          a.booksDeficit ?? '',
          csvSafe(a.faultAreas || ''),
          csvSafe(a.notes || ''),
        ];
      })
    );
    onNotify('Exported Monitoring PEF schedule CSV.');
  };

  const queueTiles: {
    id: QueueTab;
    label: string;
    shortLabel: string;
    count: number;
    icon: typeof Calendar;
    accent: string;
    activeBg: string;
  }[] = [
    {
      id: 'today',
      label: "Today's Inspection",
      shortLabel: 'Today',
      count: counts.today,
      icon: Calendar,
      accent: 'text-[#0F5C4E]',
      activeBg: 'bg-[#EAF3F1] border-[#0F5C4E]',
    },
    {
      id: 'tomorrow',
      label: "Tomorrow's Inspection",
      shortLabel: 'Tomorrow',
      count: counts.tomorrow,
      icon: CalendarClock,
      accent: 'text-[#1D4ED8]',
      activeBg: 'bg-[#EFF6FF] border-[#1D4ED8]',
    },
    {
      id: 'draft',
      label: 'Draft Inspection',
      shortLabel: 'Drafts',
      count: counts.draft,
      icon: FileEdit,
      accent: 'text-[#B45309]',
      activeBg: 'bg-[#FFFBEB] border-[#D97706]',
    },
    {
      id: 'overdue',
      label: 'Overdue Inspection',
      shortLabel: 'Overdue',
      count: counts.overdue,
      icon: AlertTriangle,
      accent: 'text-[#B91C1C]',
      activeBg: 'bg-[#FEF2F2] border-[#DC2626]',
    },
    {
      id: 'submitted',
      label: 'Submitted Inspection',
      shortLabel: 'Submitted',
      count: counts.submitted,
      icon: CheckCircle2,
      accent: 'text-[#15803D]',
      activeBg: 'bg-[#F0FDF4] border-[#16A34A]',
    },
    {
      id: 'sis_pending',
      label: 'SIS Verification',
      shortLabel: 'SIS Queue',
      count: counts.sis_pending,
      icon: ShieldCheck,
      accent: 'text-[#6D28D9]',
      activeBg: 'bg-[#F5F3FF] border-[#7C3AED]',
    },
    {
      id: 'sis_submitted',
      label: 'Submitted SIS Verification',
      shortLabel: 'SIS Done',
      count: counts.sis_submitted,
      icon: UserCheck,
      accent: 'text-[#0F766E]',
      activeBg: 'bg-[#F0FDFA] border-[#0D9488]',
    },
    {
      id: 'clusters',
      label: 'School Clusters',
      shortLabel: 'Clusters',
      count: counts.clusters,
      icon: Layers,
      accent: 'text-[#334155]',
      activeBg: 'bg-[#F1F5F9] border-[#475569]',
    },
    {
      id: 'all',
      label: 'All Schedule',
      shortLabel: 'All',
      count: counts.all,
      icon: ClipboardCheck,
      accent: 'text-[#0F172A]',
      activeBg: 'bg-[#F1F5F9] border-[#0F172A]',
    },
  ];

  const renderStatusBadge = (asn: InspectionAssignment) => {
    if (asn.status === 'Submitted') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DCFCE7] text-[#166534] text-[11px] font-semibold">
          <CheckCircle2 className="w-3 h-3" />
          Submitted
        </span>
      );
    }
    if (asn.scheduledDate < today) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEE2E2] text-[#991B1B] text-[11px] font-semibold">
          <AlertTriangle className="w-3 h-3" />
          Overdue{asn.status === 'Draft' ? ' · Draft' : ''}
        </span>
      );
    }
    if (asn.status === 'Draft') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[11px] font-semibold">
          <FileEdit className="w-3 h-3" />
          Draft
        </span>
      );
    }
    if (asn.scheduledDate === today) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EAF3F1] text-[#0F5C4E] text-[11px] font-semibold">
          <Clock className="w-3 h-3" />
          Today
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-semibold">
        <Calendar className="w-3 h-3" />
        Scheduled
      </span>
    );
  };

  const assignClusterPreviewCount = useMemo(() => {
    if (aMode === 'cluster') {
      const clu = clusterMap.get(aClusterId);
      return clu ? clu.schoolIds.filter((id) => schoolMap.has(id)).length : 0;
    }
    return aSchoolId && schoolMap.has(aSchoolId) ? 1 : 0;
  }, [aMode, aClusterId, aSchoolId, clusterMap, schoolMap]);

  const activeSch = activeAssignment ? schoolMap.get(activeAssignment.schoolId) : null;
  const activeIsReadOnly = activeAssignment?.status === 'Submitted';
  const activeTile = queueTiles.find((t) => t.id === activeQueue) || queueTiles[0];

  const mobileStackCards: {
    id: QueueTab;
    label: string;
    count: number;
    icon: typeof Calendar;
    iconColor: string;
    iconBg: string;
  }[] = [
    {
      id: 'today',
      label: 'Todays Inspections',
      count: counts.today,
      icon: Calendar,
      iconColor: 'text-[#0EA5E9]',
      iconBg: 'bg-[#F0F9FF]',
    },
    {
      id: 'submitted',
      label: 'Submitted Inspections',
      count: counts.submitted,
      icon: ClipboardCheck,
      iconColor: 'text-[#0D9488]',
      iconBg: 'bg-[#F0FDFA]',
    },
    {
      id: 'draft',
      label: 'Draft Inspections',
      count: counts.draft,
      icon: FileEdit,
      iconColor: 'text-[#EAB308]',
      iconBg: 'bg-[#FEFCE8]',
    },
    {
      id: 'overdue',
      label: 'Overdue Inspections',
      count: counts.overdue,
      icon: CalendarX2,
      iconColor: 'text-[#EF4444]',
      iconBg: 'bg-[#FEF2F2]',
    },
    {
      id: 'sis_pending',
      label: 'SIS Verification',
      count: counts.sis_pending,
      icon: Server,
      iconColor: 'text-[#A855F7]',
      iconBg: 'bg-[#FAF5FF]',
    },
    {
      id: 'tomorrow',
      label: "Tomorrow's Inspections",
      count: counts.tomorrow,
      icon: CalendarClock,
      iconColor: 'text-[#0F172A]',
      iconBg: 'bg-[#F1F5F9]',
    },
    {
      id: 'sis_submitted',
      label: 'Submitted SIS Verifications',
      count: counts.sis_submitted,
      icon: SchoolIcon,
      iconColor: 'text-[#15803D]',
      iconBg: 'bg-[#F0FDF4]',
    },
  ];

  const handleMobileRefresh = () => {
    if (isAdmin && onOpenMapVerify) {
      onOpenMapVerify();
    } else {
      onNotify(`Data synced (${schools.length} schools · ${scopedAssignments.length} schedules).`);
    }
  };

  const openMobileQueue = (tab: QueueTab) => {
    setActiveQueue(tab);
    setMobileDetailOpen(true);
  };

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* MOBILE APP HOME (Royal Cobalt Blue, matches mobile reference screenshots) */}
      <div className="lg:hidden">
        {isAdmin && mobileDirectoryCategory !== null ? (
          <MobileSchoolsDirectory
            schools={schools}
            initialCategory={mobileDirectoryCategory}
            onBack={() => setMobileDirectoryCategory(null)}
            onOpenSchool={onOpenSchool}
          />
        ) : !mobileDetailOpen ? (
          <div className="min-h-[calc(100vh-5rem)] bg-[#F1F5F9] pb-8">
            {/* Royal Blue App Bar */}
            <div className="bg-[#0A3BA8] text-white px-4 pt-5 pb-16">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-white text-[#64748B] flex items-center justify-center shrink-0 shadow-sm">
                    <User className="w-7 h-7" strokeWidth={1.9} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[16px] font-bold text-white leading-tight truncate">
                      {currentUserName}
                    </div>
                    <div className="text-[13px] font-medium text-white/85 leading-snug mt-0.5 truncate">
                      {roleBadge || (isAdmin ? 'Admin' : 'MEO')}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleMobileRefresh}
                    aria-label="Sync and verify data"
                    title={isAdmin ? 'Fetch & Verify Map' : 'Sync Data'}
                    className="w-10 h-10 rounded-full hover:bg-white/15 active:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-5 h-5 text-white" strokeWidth={2.1} />
                  </button>
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      aria-label="Sign out"
                      title="Sign out"
                      className="w-10 h-10 rounded-full hover:bg-white/15 active:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <LogOut className="w-5 h-5 text-white" strokeWidth={2.1} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 7 Overlapping Stacked White Cards */}
            <div className="-mt-11 px-4 space-y-3">
              {mobileStackCards.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => openMobileQueue(card.id)}
                    className="w-full bg-white rounded-2xl border border-[#E2E6EC]/70 shadow-[0_2px_12px_rgba(15,23,42,0.06)] px-5 py-4 flex items-center gap-5 text-left active:scale-[0.99] transition-transform cursor-pointer"
                  >
                    <div
                      className={`w-12 h-12 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0`}
                    >
                      <Icon className={`w-7 h-7 ${card.iconColor}`} strokeWidth={2} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[22px] font-bold text-[#0F172A] tabular-nums leading-tight">
                        {card.count}
                      </div>
                      <div className="text-[15px] font-medium text-[#334155] leading-snug mt-0.5 truncate">
                        {card.label}
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Monitor sees ONLY assigned queues + Monitoring Indicators (no Quick Tools or extra data) */}
              {!isAdmin && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('indicators')}
                  className="w-full bg-white rounded-2xl border border-[#E2E6EC]/70 shadow-[0_2px_12px_rgba(15,23,42,0.06)] px-5 py-4 flex items-center gap-5 text-left active:scale-[0.99] transition-transform cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#EAF3F1] flex items-center justify-center shrink-0">
                    <CheckSquare className="w-7 h-7 text-[#0F5C4E]" strokeWidth={2} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[16px] font-bold text-[#0F172A] leading-tight truncate">
                      Monitoring Indicators
                    </div>
                    <div className="text-[13px] text-[#64748B] leading-snug mt-0.5 truncate">
                      Review indicators for assigned schools
                    </div>
                  </div>
                </button>
              )}

              {/* Admin-only: Browse Schools by Category, Install App & Quick Tools */}
              {isAdmin && (
              <div className="pt-3 space-y-3">
                <div className="bg-white rounded-2xl border border-[#E2E6EC]/70 shadow-[0_2px_12px_rgba(15,23,42,0.05)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold uppercase tracking-wider text-[#64748B]">
                      Schools by Category
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileDirectoryCategory('All')}
                      className="text-[12px] font-bold text-[#0A3BA8] cursor-pointer"
                    >
                      Search All ({schoolCategoryCounts.All})
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { id: 'EVS', label: 'EVS Schools', desc: 'Education Voucher', color: 'text-[#6D28D9]', bg: 'bg-[#F5F3FF]' },
                      { id: 'FAS', label: 'FAS Schools', desc: 'Foundation Assisted', color: 'text-[#0A3BA8]', bg: 'bg-[#EFF6FF]' },
                      { id: 'NSP', label: 'NSP Schools', desc: 'New School Program', color: 'text-[#0D9488]', bg: 'bg-[#F0FDFA]' },
                      { id: 'PSRap', label: 'PSRap Schools', desc: 'Partner Support', color: 'text-[#B45309]', bg: 'bg-[#FFFBEB]' },
                    ] as const).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setMobileDirectoryCategory(cat.id)}
                        className={`rounded-xl ${cat.bg} border border-[#E2E6EC]/70 px-3 py-3 text-left active:scale-[0.98] transition-transform cursor-pointer`}
                      >
                        <div className={`text-[18px] font-bold font-mono tabular-nums leading-tight ${cat.color}`}>
                          {schoolCategoryCounts[cat.id] || 0}
                        </div>
                        <div className="text-[13px] font-semibold text-[#0F172A] mt-0.5 truncate">
                          {cat.label}
                        </div>
                        <div className="text-[10px] text-[#64748B] truncate">
                          {cat.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <PWAInstallButton variant="card" />

                <div className="bg-white rounded-2xl border border-[#E2E6EC]/70 shadow-[0_2px_12px_rgba(15,23,42,0.05)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold uppercase tracking-wider text-[#64748B]">
                      Quick Tools
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#0A3BA8] font-semibold">
                      {schools.length} schools
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => openMobileQueue('clusters')}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] flex items-center gap-2 text-[13px] font-medium text-[#0F172A] active:bg-[#EFF6FF] cursor-pointer"
                    >
                      <Layers className="w-4 h-4 text-[#0A3BA8] shrink-0" />
                      <span className="truncate">Clusters ({counts.clusters})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openMobileQueue('all')}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] flex items-center gap-2 text-[13px] font-medium text-[#0F172A] active:bg-[#EFF6FF] cursor-pointer"
                    >
                      <ClipboardCheck className="w-4 h-4 text-[#0A3BA8] shrink-0" />
                      <span className="truncate">All Schedule ({counts.all})</span>
                    </button>

                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={openCreateCluster}
                          className="min-h-[42px] px-3 py-2 rounded-xl border border-[#0A3BA8]/30 bg-[#EFF6FF] flex items-center gap-2 text-[13px] font-semibold text-[#0A3BA8] cursor-pointer"
                        >
                          <Plus className="w-4 h-4 shrink-0" />
                          <span className="truncate">New Cluster</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openAssignModal()}
                          className="min-h-[42px] px-3 py-2 rounded-xl bg-[#0A3BA8] text-white flex items-center gap-2 text-[13px] font-semibold cursor-pointer"
                        >
                          <Send className="w-4 h-4 shrink-0" />
                          <span className="truncate">Assign Visit</span>
                        </button>
                      </>
                    )}

                    {onNavigate &&
                      ([
                        { id: 'schools', label: 'Schools', icon: SchoolIcon, adminOnly: false },
                        { id: 'locations', label: 'GPS Map', icon: MapPin, adminOnly: false },
                        { id: 'students', label: 'Students', icon: GraduationCap, adminOnly: false },
                        { id: 'staff', label: 'Staff CNIC', icon: Users, adminOnly: false },
                        { id: 'photos', label: 'Photos', icon: Camera, adminOnly: false },
                        { id: 'visits', label: 'Visits', icon: ClipboardCheck, adminOnly: false },
                        { id: 'indicators', label: 'Indicators', icon: CheckSquare, adminOnly: false },
                        { id: 'reports', label: 'Eval Reports', icon: FileBarChart2, adminOnly: true },
                        { id: 'districts', label: 'Districts', icon: Building2, adminOnly: true },
                        { id: 'accounts', label: 'Logins', icon: UserCog, adminOnly: true },
                      ] as const)
                        .filter((item) => !item.adminOnly || isAdmin)
                        .map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onNavigate(item.id)}
                              className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E2E6EC] bg-[#FAFBFD] flex items-center gap-2 text-[13px] font-medium text-[#0F172A] active:bg-[#EFF6FF] cursor-pointer"
                            >
                              <Icon className="w-4 h-4 text-[#0A3BA8] shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                  </div>

                  {isAdmin && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EEF0F4]">
                      {onOpenMapVerify && (
                        <button
                          type="button"
                          onClick={onOpenMapVerify}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0A3BA8]/30 bg-[#EFF6FF] text-[#0A3BA8] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          Fetch &amp; Verify Map
                        </button>
                      )}
                      {onResyncSchools &&
                        (confirmResync ? (
                          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[12px]">
                            <span className="text-[#991B1B] font-medium">Re-sync?</span>
                            <button
                              type="button"
                              onClick={() => {
                                onResyncSchools();
                                setConfirmResync(false);
                              }}
                              className="font-semibold text-[#B91C1C] cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmResync(false)}
                              className="text-[#4E5B6B] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmResync(true)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CBD3DE] bg-white text-[#334155] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Reset &amp; Re-sync
                          </button>
                        ))}
                      {onOpenBackup && (
                        <button
                          type="button"
                          onClick={onOpenBackup}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CBD3DE] bg-white text-[#334155] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Database className="w-3.5 h-3.5" />
                          Backup
                        </button>
                      )}
                    </div>
                  )}

                  {lastMapSync && (
                    <div className="text-[11px] text-[#166534] font-medium flex items-center gap-1.5 pt-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Map verified ({lastMapSync.totalFetched} checked) on{' '}
                        {new Date(lastMapSync.syncedAt).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              )}
            </div>
          </div>
        ) : mobileSelectedAssignmentId && scopedAssignments.some((a) => a.id === mobileSelectedAssignmentId) ? (
          <MobileSchoolDetailScreen
            assignment={scopedAssignments.find((a) => a.id === mobileSelectedAssignmentId)!}
            school={
              schoolMap.get(
                scopedAssignments.find((a) => a.id === mobileSelectedAssignmentId)!.schoolId
              ) || null
            }
            photos={photos}
            staff={staff}
            students={students}
            visits={visits}
            currentUserName={currentUserName}
            isAdmin={isAdmin}
            onBack={() => setMobileSelectedAssignmentId(null)}
            onUpdateAssignment={onUpdateAssignment}
            onOpenFullForm={(asn) => openInspectionModal(asn)}
            onOpenSchoolDossier={onOpenSchool}
            onNotify={onNotify}
          />
        ) : (
          <div className="min-h-[calc(100vh-3.5rem)] bg-[#F1F5F9] pb-8">
            <div className="bg-[#0A3BA8] text-white px-4 py-3.5 flex items-center justify-between gap-2 sticky top-0 z-20 shadow-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setMobileSelectedAssignmentId(null);
                    setMobileDetailOpen(false);
                  }}
                  aria-label="Back to dashboard"
                  className="w-9 h-9 rounded-lg hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5 text-white" />
                </button>
                <div className="min-w-0">
                  <div className="text-[17px] font-bold leading-tight truncate">
                    {activeQueue === 'submitted'
                      ? 'Submitted Inspections'
                      : activeQueue === 'sis_submitted'
                      ? 'Submitted SIS Verifications.'
                      : activeQueue === 'today'
                      ? 'Todays Inspections'
                      : activeQueue === 'tomorrow'
                      ? "Tomorrow's Inspections"
                      : activeQueue === 'draft'
                      ? 'Draft Inspections'
                      : activeQueue === 'overdue'
                      ? 'Overdue Inspections'
                      : activeQueue === 'sis_pending'
                      ? 'SIS Verification'
                      : activeTile.label}
                  </div>
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={openCreateCluster}
                    aria-label="New cluster"
                    className="h-9 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Layers className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openAssignModal()}
                    aria-label="Assign inspection"
                    className="h-9 px-3 rounded-lg bg-white text-[#0A3BA8] text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Assign
                  </button>
                </div>
              )}
            </div>

            {activeQueue !== 'clusters' && (
              <div className="px-4 pt-3 pb-2 space-y-3">
                {activeQueue === 'sis_submitted' ? (
                  <MobileSisSubmittedList
                    assignments={scopedAssignments.filter(
                      (a) => a.visitType === 'SIS Verification' && a.status === 'Submitted'
                    )}
                    schoolMap={schoolMap}
                    onSelectAssignment={(asn) => setMobileSelectedAssignmentId(asn.id)}
                  />
                ) : (
                  <MobileClusterList
                    assignments={
                      activeQueue === 'submitted'
                        ? scopedAssignments.filter((a) => a.status === 'Submitted' && !a.correctionRequested)
                        : activeQueue === 'today'
                        ? scopedAssignments.filter((a) => a.status !== 'Submitted' && a.scheduledDate === today)
                        : activeQueue === 'tomorrow'
                        ? scopedAssignments.filter((a) => a.status !== 'Submitted' && a.scheduledDate === tomorrow)
                        : activeQueue === 'draft'
                        ? scopedAssignments.filter((a) => a.status === 'Draft')
                        : activeQueue === 'overdue'
                        ? scopedAssignments.filter((a) => a.status !== 'Submitted' && a.scheduledDate < today)
                        : activeQueue === 'sis_pending'
                        ? scopedAssignments.filter((a) => a.visitType === 'SIS Verification' && a.status !== 'Submitted')
                        : scopedAssignments
                    }
                    correctionAssignments={
                      activeQueue === 'submitted'
                        ? scopedAssignments.filter(
                            (a) =>
                              a.correctionRequested ||
                              a.correctionStatus === 'Pending' ||
                              a.correctionStatus === 'Accepted' ||
                              a.correctionStatus === 'Rejected'
                          )
                        : []
                    }
                    showCorrectionTabs={activeQueue === 'submitted'}
                    schoolMap={schoolMap}
                    today={today}
                    onSelectAssignment={(asn) => setMobileSelectedAssignmentId(asn.id)}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* DESKTOP HEADER + DATA HUB + QUEUE TILES */}
      <div className="hidden lg:block space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <BrandEmblems size="md" showLabels={false} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-[#0F172A] font-display leading-tight">
                Monitoring PEF
              </h1>
              <span className="px-2 py-0.5 rounded bg-[#EAF3F1] text-[#0F5C4E] text-[11px] font-semibold tracking-wide uppercase">
                {isAdmin ? 'Unified App Hub' : 'My Field Queue'}
              </span>
            </div>
            <p className="text-[13px] text-[#64748B] mt-0.5">
              {isAdmin
                ? 'Single connected app for Monitoring PEF — live website data, complete portal interfaces, clusters, and inspection queues.'
                : 'Your assigned school inspections and monitoring indicators.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isAdmin && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('indicators')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckSquare className="w-4 h-4" />
              Monitoring Indicators
            </button>
          )}
          {isAdmin && <PWAInstallButton variant="header" />}
          {isAdmin && onOpenMapVerify && (
            <button
              type="button"
              onClick={onOpenMapVerify}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#0F5C4E]/35 bg-[#EAF3F1] text-[#0F5C4E] text-[13px] font-semibold hover:bg-[#D8ECE7] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-4 h-4" />
              Fetch &amp; Verify Map
            </button>
          )}
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={handleExportScheduleCsv}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#334155] text-[13px] font-medium hover:bg-[#F6F7F9] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={openCreateCluster}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#0F5C4E] bg-white text-[#0F5C4E] text-[13px] font-semibold hover:bg-[#EAF3F1] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-4 h-4" />
                New Cluster
              </button>
              <button
                type="button"
                onClick={() => openAssignModal()}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Assign Inspection
              </button>
            </>
          )}
        </div>
      </div>

      {/* Unified Live Website Data & Complete Interface Hub (Admin only) */}
      {isAdmin && (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#0F2C27] text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[14px] font-bold text-[#0F172A]">
                  Monitoring PEF · Live Website Data Hub
                </h2>
                <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#166534] text-[10px] font-semibold uppercase tracking-wide">
                  Single Connected App
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#64748B] font-mono tabular-nums">
                <span><strong className="text-[#0F172A]">{schools.length}</strong> Schools</span>
                <span><strong className="text-[#0F172A]">{studentsCount}</strong> Students</span>
                <span><strong className="text-[#0F172A]">{staffCount}</strong> Staff</span>
                <span><strong className="text-[#0F172A]">{clusters.length}</strong> Clusters</span>
                <span><strong className="text-[#0F172A]">{scopedAssignments.length}</strong> Schedules</span>
                <span><strong className="text-[#0F172A]">{visitsCount}</strong> Visits</span>
                <span><strong className="text-[#0F172A]">{photosCount}</strong> Photos</span>
                <span><strong className="text-[#0F172A]">{totalIndicatorChecks}</strong> Indicators</span>
              </div>
              {lastMapSync && (
                <div className="text-[11px] text-[#166534] font-medium flex flex-wrap items-center gap-1.5 pt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Map verified ({lastMapSync.totalFetched} checked · {lastMapSync.added} new · {lastMapSync.updated} updated) on{' '}
                    {new Date(lastMapSync.syncedAt).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={PUNJAB_MAPS_SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0A3BA8]/30 bg-[#EFF6FF] text-[#0A3BA8] text-[12px] font-semibold hover:bg-[#DBEAFE] whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5" />
              Punjab PEF Map ({schools.length})
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={RYK_MAPS_SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0F5C4E]/30 bg-[#EAF3F1] text-[#0F5C4E] text-[12px] font-semibold hover:bg-[#D8ECE7] whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5" />
              RYK Map ({rykSchoolCount})
              <ExternalLink className="w-3 h-3" />
            </a>
            {isAdmin && onResyncSchools && (
              confirmResync ? (
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] text-[12px]">
                  <span className="text-[#991B1B] font-medium">Reset &amp; re-sync schools?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResyncSchools();
                      setConfirmResync(false);
                    }}
                    className="font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResync(false)}
                    className="text-[#4E5B6B] hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResync(true)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD3DE] bg-white text-[#334155] text-[12px] font-medium hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset &amp; Re-sync
                </button>
              )
            )}
            {isAdmin && onOpenBackup && (
              <button
                type="button"
                onClick={onOpenBackup}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD3DE] bg-white text-[#334155] text-[12px] font-medium hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                Backup &amp; Export
              </button>
            )}
          </div>
        </div>

        {/* Complete Interfaces Quick Access */}
        {onNavigate && (
          <div className="pt-3 border-t border-[#EEF0F4]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2.5">
              Complete Interfaces (Directly Connected)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {([
                { id: 'overview', label: 'Dashboard', count: null, icon: LayoutDashboard, adminOnly: false },
                { id: 'schools', label: 'Schools', count: schools.length, icon: SchoolIcon, adminOnly: false },
                { id: 'locations', label: 'GPS Map', count: schools.length, icon: MapPin, adminOnly: false },
                { id: 'indicators', label: 'Indicators', count: totalIndicatorChecks, icon: CheckSquare, adminOnly: false },
                { id: 'visits', label: 'Visits', count: visitsCount, icon: ClipboardCheck, adminOnly: false },
                { id: 'students', label: 'Students', count: studentsCount, icon: GraduationCap, adminOnly: false },
                { id: 'staff', label: 'Staff CNIC', count: staffCount, icon: Users, adminOnly: false },
                { id: 'photos', label: 'Photos', count: photosCount, icon: Camera, adminOnly: false },
                { id: 'reports', label: 'Eval Reports', count: null, icon: FileBarChart2, adminOnly: true },
                { id: 'corrections', label: 'Corrections', count: assignments.filter((a) => a.correctionRequested).length, icon: AlertTriangle, adminOnly: true },
                { id: 'districts', label: 'Districts', count: districts.length, icon: Building2, adminOnly: true },
                { id: 'accounts', label: 'Logins', count: monitors.length + schools.length, icon: UserCog, adminOnly: true },
              ] as const)
                .filter((item) => !item.adminOnly || isAdmin)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-[#E2E6EC] bg-[#FAFBFD] hover:border-[#0F5C4E]/40 hover:bg-[#EAF3F1]/50 text-left transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 text-[#0F5C4E] shrink-0" strokeWidth={1.75} />
                        <span className="text-[12px] font-medium text-[#0F172A] truncate">
                          {item.label}
                        </span>
                      </span>
                      {item.count !== null && (
                        <span className="text-[11px] font-mono tabular-nums text-[#64748B] shrink-0">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </div>
      )}

      {/* Live Inspection Queue Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2.5">
        {queueTiles.map((tile) => {
          const Icon = tile.icon;
          const active = activeQueue === tile.id;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => setActiveQueue(tile.id)}
              className={`text-left rounded-lg border p-3 transition-all cursor-pointer min-h-[78px] flex flex-col justify-between ${
                active
                  ? `${tile.activeBg} shadow-sm`
                  : 'bg-white border-[#E2E6EC] hover:border-[#CBD3DE] hover:bg-[#F9FAFB]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <Icon className={`w-4 h-4 shrink-0 ${tile.accent}`} strokeWidth={2} />
                <span className={`text-[20px] font-bold font-mono tabular-nums leading-none ${tile.accent}`}>
                  {tile.count}
                </span>
              </div>
              <div className="text-[11px] font-semibold text-[#334155] leading-snug mt-2 line-clamp-2">
                {tile.label}
              </div>
            </button>
          );
        })}
      </div>
      </div>

      {/* Filter Toolbar + Queue Lists (Desktop always visible; Mobile shown only for clusters view) */}
      <div className={mobileDetailOpen && activeQueue === 'clusters' && !mobileSelectedAssignmentId ? 'px-4 lg:px-0 pb-6 lg:pb-0 space-y-4 lg:space-y-6' : 'hidden lg:block space-y-6'}>
      {/* Filter Toolbar */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeQueue === 'clusters'
                ? 'Search cluster name, code, school, monitor...'
                : 'Search school name, EMIS/code, monitor, cluster...'
            }
            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0F5C4E]"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <select
            value={filterProvince}
            onChange={(e) => {
              setFilterProvince(e.target.value);
              setFilterDistrict('All');
            }}
            aria-label="Filter by province"
            className="min-h-[40px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
          >
            <option value="All">All Provinces</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={filterDistrict}
            onChange={(e) => setFilterDistrict(e.target.value)}
            aria-label="Filter by district"
            className="min-h-[40px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
          >
            <option value="All">All Districts</option>
            {districtOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {isAdmin && (
            <select
              value={filterMonitorId}
              onChange={(e) => setFilterMonitorId(e.target.value)}
              aria-label="Filter by monitor"
              className="min-h-[40px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
            >
              <option value="All">All Monitors</option>
              {monitors.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>
          )}

          {activeQueue !== 'clusters' && (
            <>
              <select
                value={filterVisitType}
                onChange={(e) => setFilterVisitType(e.target.value)}
                aria-label="Filter by visit type"
                className="min-h-[40px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
              >
                <option value="All">All Visit Types</option>
                {VISIT_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>

              {activeQueue === 'all' && (
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  aria-label="Filter by date"
                  className="min-h-[40px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
                />
              )}
            </>
          )}

          {(search ||
            filterProvince !== 'All' ||
            filterDistrict !== 'All' ||
            filterMonitorId !== 'All' ||
            filterVisitType !== 'All' ||
            filterDate) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilterProvince('All');
                setFilterDistrict('All');
                setFilterMonitorId('All');
                setFilterVisitType('All');
                setFilterDate('');
              }}
              className="min-h-[40px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#4E5B6B] hover:bg-[#F6F7F9] cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* CLUSTERS TAB */}
      {activeQueue === 'clusters' ? (
        <div className="space-y-4">
          {filteredClusters.length === 0 ? (
            <div className="bg-white border border-[#E2E6EC] rounded-xl p-10 text-center">
              <Layers className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
              <p className="text-[14px] font-medium text-[#334155]">No school clusters found</p>
              <p className="text-[13px] text-[#64748B] mt-1">
                {isAdmin
                  ? 'Create a cluster to group nearby schools and assign them to a monitor.'
                  : 'No school clusters are currently assigned to your monitor account.'}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={openCreateCluster}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Create First Cluster
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredClusters.map((clu) => {
                const mon = monitorMap.get(clu.assignedMonitorId);
                const cluSchools = clu.schoolIds
                  .map((id) => schoolMap.get(id))
                  .filter((s): s is School => Boolean(s));
                const confirming = confirmDeleteClusterId === clu.id;
                const activeCount = scopedAssignments.filter(
                  (a) => a.clusterId === clu.id && a.status !== 'Submitted'
                ).length;

                return (
                  <div
                    key={clu.id}
                    className="bg-white border border-[#E2E6EC] rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-[11px] font-semibold text-[#0F5C4E] tracking-wide">
                            {clu.code}
                          </span>
                          <h3 className="text-[15px] font-bold text-[#0F172A] leading-snug mt-0.5">
                            {clu.name}
                          </h3>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#334155] text-[11px] font-mono font-semibold shrink-0">
                          {cluSchools.length} Schools
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#64748B]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {clu.tehsil ? `${clu.tehsil}, ` : ''}
                          {clu.district}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-[#0F5C4E]" />
                          {mon ? mon.fullName : 'Unassigned'}
                        </span>
                      </div>

                      {activeCount > 0 && (
                        <div className="text-[11px] font-semibold text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1 rounded-md inline-block">
                          {activeCount} pending scheduled inspection{activeCount > 1 ? 's' : ''}
                        </div>
                      )}

                      <div className="border-t border-[#EEF0F4] pt-2.5 space-y-1.5">
                        {cluSchools.length === 0 ? (
                          <div className="text-[12px] text-[#94A3B8]">No linked schools</div>
                        ) : (
                          cluSchools.slice(0, 5).map((s) =>
                            isAdmin ? (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => onOpenSchool(s.id)}
                                className="w-full text-left flex items-center justify-between gap-2 text-[12px] hover:text-[#0F5C4E] cursor-pointer py-0.5"
                              >
                                <span className="truncate font-medium text-[#334155] hover:text-[#0F5C4E]">
                                  {s.name}
                                </span>
                                <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                                  {s.completeCode || s.emisCode}
                                </span>
                              </button>
                            ) : (
                              <div
                                key={s.id}
                                className="w-full flex items-center justify-between gap-2 text-[12px] py-0.5"
                              >
                                <span className="truncate font-medium text-[#334155]">
                                  {s.name}
                                </span>
                                <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                                  {s.completeCode || s.emisCode}
                                </span>
                              </div>
                            )
                          )
                        )}
                        {cluSchools.length > 5 && (
                          <div className="text-[11px] text-[#64748B]">
                            +{cluSchools.length - 5} more schools
                          </div>
                        )}
                      </div>

                      {clu.notes && (
                        <p className="text-[12px] text-[#64748B] leading-relaxed">{clu.notes}</p>
                      )}
                    </div>

                    {isAdmin && (
                      <div className="pt-3 border-t border-[#EEF0F4] flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openAssignModal(clu)}
                          className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F5C4E] text-white text-[12px] font-semibold hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          Assign Cluster Visit
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCluster(clu)}
                          aria-label={`Edit ${clu.name}`}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-md border border-[#CBD3DE] text-[#4E5B6B] hover:bg-[#F6F7F9] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {confirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCluster(clu.id);
                                setConfirmDeleteClusterId(null);
                              }}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteClusterId(null)}
                              className="min-h-[38px] px-2 py-1.5 rounded-md border border-[#CBD3DE] text-[#4E5B6B] text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteClusterId(clu.id)}
                            aria-label={`Delete ${clu.name}`}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-md border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* INSPECTIONS QUEUE TABLE & MOBILE CARDS */
        <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[#0F172A]">
                {queueTiles.find((t) => t.id === activeQueue)?.label}
              </h2>
              <p className="text-[12px] text-[#64748B]">
                Showing {filteredAssignments.length} scheduled inspection
                {filteredAssignments.length === 1 ? '' : 's'}
                {activeQueue === 'today' && ` · ${formatDisplayDate(today)}`}
                {activeQueue === 'tomorrow' && ` · ${formatDisplayDate(tomorrow)}`}
              </p>
            </div>
          </div>

          {filteredAssignments.length === 0 ? (
            <div className="p-10 text-center">
              <ClipboardCheck className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
              <p className="text-[14px] font-medium text-[#334155]">
                No inspections in this queue
              </p>
              <p className="text-[13px] text-[#64748B] mt-1">
                {isAdmin
                  ? 'Assign a school or cluster to a monitor to schedule field inspections.'
                  : 'All caught up for this queue.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      <th className="py-3 px-4">School</th>
                      <th className="py-3 px-3">Cluster</th>
                      <th className="py-3 px-3">Visit Type</th>
                      <th className="py-3 px-3">Monitor</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Metrics / Findings</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4] text-[13px]">
                    {filteredAssignments.map((asn) => {
                      const sch = schoolMap.get(asn.schoolId);
                      const clu = asn.clusterId ? clusterMap.get(asn.clusterId) : undefined;
                      const confirming = confirmDeleteAssignmentId === asn.id;
                      const isOverdue = asn.status !== 'Submitted' && asn.scheduledDate < today;

                      return (
                        <tr
                          key={asn.id}
                          className={`hover:bg-[#F9FAFB] ${isOverdue ? 'bg-[#FEF2F2]/40' : ''}`}
                        >
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() =>
                                isAdmin
                                  ? sch && onOpenSchool(sch.id)
                                  : openInspectionModal(asn)
                              }
                              className="text-left group cursor-pointer"
                            >
                              <div className="font-semibold text-[#0F172A] group-hover:text-[#0F5C4E]">
                                {sch?.name || 'Unknown School'}
                              </div>
                              <div className="text-[11px] font-mono text-[#64748B]">
                                {sch?.completeCode || sch?.emisCode || asn.schoolId}
                                {sch?.district ? ` · ${sch.district}` : ''}
                              </div>
                            </button>
                          </td>
                          <td className="py-3 px-3 text-[12px] text-[#4E5B6B]">
                            {clu ? (
                              <div>
                                <div className="font-medium text-[#334155]">{clu.name}</div>
                                <div className="font-mono text-[11px] text-[#64748B]">{clu.code}</div>
                              </div>
                            ) : (
                              <span className="text-[#94A3B8]">Single</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                                asn.visitType === 'SIS Verification'
                                  ? 'bg-[#F5F3FF] text-[#6D28D9]'
                                  : 'bg-[#F1F5F9] text-[#334155]'
                              }`}
                            >
                              {asn.visitType}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[#334155] font-medium whitespace-nowrap">
                            {asn.monitorName}
                          </td>
                          <td className="py-3 px-3 font-mono text-[12px] tabular-nums whitespace-nowrap text-[#334155]">
                            {formatDisplayDate(asn.scheduledDate)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {renderStatusBadge(asn)}
                          </td>
                          <td className="py-3 px-3 text-[12px] text-[#4E5B6B]">
                            {asn.visitType === 'SIS Verification' &&
                            (asn.sisReportedStudents !== undefined ||
                              asn.physicalHeadcount !== undefined) ? (
                              <div className="font-mono tabular-nums">
                                SIS: {asn.sisReportedStudents ?? '—'} · Phys:{' '}
                                {asn.physicalHeadcount ?? '—'}
                                {asn.ghostStudentsFound !== undefined && (
                                  <span
                                    className={`ml-1 ${
                                      asn.ghostStudentsFound > 0
                                        ? 'text-[#B91C1C] font-semibold'
                                        : 'text-[#15803D]'
                                    }`}
                                  >
                                    (Ghost: {asn.ghostStudentsFound})
                                  </span>
                                )}
                              </div>
                            ) : asn.approvedCount !== undefined ||
                              asn.maintenanceCount !== undefined ? (
                              <div className="font-mono tabular-nums">
                                <span className="text-[#15803D]">A:{asn.approvedCount ?? 0}</span>{' '}
                                <span className="text-[#B45309]">M:{asn.maintenanceCount ?? 0}</span>{' '}
                                <span className="text-[#B91C1C]">R:{asn.rejectedCount ?? 0}</span>
                              </div>
                            ) : (
                              <span className="text-[#94A3B8]">Pending field entry</span>
                            )}
                            {asn.faultAreas && (
                              <div className="text-[11px] text-[#B45309] truncate max-w-[200px]">
                                Fault: {asn.faultAreas}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openInspectionModal(asn)}
                                className={`min-h-[34px] inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer ${
                                  asn.status === 'Submitted'
                                    ? 'border border-[#CBD3DE] bg-white text-[#334155] hover:bg-[#F6F7F9]'
                                    : asn.status === 'Draft'
                                    ? 'bg-[#B45309] text-white hover:bg-[#92400E]'
                                    : 'bg-[#0F5C4E] text-white hover:bg-[#0B473C]'
                                }`}
                              >
                                {asn.status === 'Submitted' ? (
                                  <>
                                    <Eye className="w-3.5 h-3.5" />
                                    View
                                  </>
                                ) : asn.status === 'Draft' ? (
                                  <>
                                    <FileEdit className="w-3.5 h-3.5" />
                                    Resume Draft
                                  </>
                                ) : (
                                  <>
                                    <ClipboardCheck className="w-3.5 h-3.5" />
                                    Start
                                  </>
                                )}
                              </button>
                              {isAdmin &&
                                (confirming ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteAssignment(asn.id);
                                        setConfirmDeleteAssignmentId(null);
                                      }}
                                      className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteAssignmentId(null)}
                                      className="min-h-[34px] px-2 py-1 rounded-md border border-[#CBD3DE] text-[#4E5B6B] text-[11px] cursor-pointer"
                                    >
                                      No
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAssignmentId(asn.id)}
                                    aria-label="Delete assignment"
                                    className="min-h-[34px] p-1.5 rounded-md border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="lg:hidden divide-y divide-[#EEF0F4]">
                {filteredAssignments.map((asn) => {
                  const sch = schoolMap.get(asn.schoolId);
                  const clu = asn.clusterId ? clusterMap.get(asn.clusterId) : undefined;
                  const confirming = confirmDeleteAssignmentId === asn.id;
                  const isOverdue = asn.status !== 'Submitted' && asn.scheduledDate < today;

                  return (
                    <div
                      key={asn.id}
                      className={`p-4 space-y-2.5 ${isOverdue ? 'bg-[#FEF2F2]/40' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            isAdmin
                              ? sch && onOpenSchool(sch.id)
                              : openInspectionModal(asn)
                          }
                          className="text-left min-w-0 cursor-pointer"
                        >
                          <div className="text-[14px] font-bold text-[#0F172A] leading-snug">
                            {sch?.name || 'Unknown School'}
                          </div>
                          <div className="text-[11px] font-mono text-[#64748B]">
                            {sch?.completeCode || sch?.emisCode} · {sch?.district}
                          </div>
                        </button>
                        {renderStatusBadge(asn)}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#4E5B6B]">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                            asn.visitType === 'SIS Verification'
                              ? 'bg-[#F5F3FF] text-[#6D28D9]'
                              : 'bg-[#F1F5F9] text-[#334155]'
                          }`}
                        >
                          {asn.visitType}
                        </span>
                        <span className="font-mono">{formatDisplayDate(asn.scheduledDate)}</span>
                        <span>{asn.monitorName}</span>
                        {clu && <span className="text-[#0F5C4E] font-medium">{clu.code}</span>}
                      </div>

                      {asn.notes && (
                        <p className="text-[12px] text-[#64748B] line-clamp-2">{asn.notes}</p>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openInspectionModal(asn)}
                          className={`flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-[13px] font-semibold cursor-pointer ${
                            asn.status === 'Submitted'
                              ? 'border border-[#CBD3DE] bg-white text-[#334155]'
                              : asn.status === 'Draft'
                              ? 'bg-[#B45309] text-white'
                              : 'bg-[#0F5C4E] text-white'
                          }`}
                        >
                          {asn.status === 'Submitted'
                            ? 'View Submission'
                            : asn.status === 'Draft'
                            ? 'Resume Draft'
                            : 'Start Inspection'}
                        </button>
                        {isAdmin &&
                          (confirming ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteAssignment(asn.id);
                                setConfirmDeleteAssignmentId(null);
                              }}
                              className="min-h-[42px] px-3 rounded-md bg-[#DC2626] text-white text-[12px] font-semibold cursor-pointer"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAssignmentId(asn.id)}
                              aria-label="Delete assignment"
                              className="min-h-[42px] px-3 rounded-md border border-[#FECACA] text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
      </div>

      {/* CREATE / EDIT CLUSTER MODAL */}
      {clusterModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-[#E2E6EC] w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-2 z-10">
              <div>
                <h2 className="text-[16px] font-bold text-[#0F172A]">
                  {editingCluster ? 'Edit School Cluster' : 'Create School Cluster'}
                </h2>
                <p className="text-[12px] text-[#64748B]">
                  Group schools together and assign a primary Field Monitor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClusterModalOpen(false)}
                className="p-1.5 rounded hover:bg-[#F6F7F9] cursor-pointer"
              >
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>

            <form onSubmit={handleSaveClusterForm} className="p-5 space-y-4">
              {cError && (
                <div className="px-3 py-2 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[12px] text-[#991B1B] font-medium">
                  {cError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    Cluster Name *
                  </label>
                  <input
                    type="text"
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="e.g. Bahawalpur South Cluster-A"
                    className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0F5C4E]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    Cluster Code *
                  </label>
                  <input
                    type="text"
                    value={cCode}
                    onChange={(e) => setCCode(e.target.value.toUpperCase())}
                    placeholder="BWP-CLU-01"
                    className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono focus:outline-none focus:border-[#0F5C4E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    Province
                  </label>
                  <select
                    value={cProvince}
                    onChange={(e) => {
                      const nextProv = e.target.value;
                      setCProvince(nextProv);
                      const first = districts.find((d) => (d.province || 'Punjab') === nextProv);
                      setCDistrict(first?.name || '');
                      setCTehsil(first?.tehsils[0] || '');
                    }}
                    className="w-full min-h-[42px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
                  >
                    {provinces.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    District
                  </label>
                  <select
                    value={cDistrict}
                    onChange={(e) => {
                      const nextDist = e.target.value;
                      setCDistrict(nextDist);
                      const d = clusterDistrictOptions.find((item) => item.name === nextDist);
                      setCTehsil(d?.tehsils[0] || '');
                    }}
                    className="w-full min-h-[42px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
                  >
                    <option value="">Select District</option>
                    {clusterDistrictOptions.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    Tehsil
                  </label>
                  <select
                    value={cTehsil}
                    onChange={(e) => setCTehsil(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
                  >
                    <option value="">All / Select Tehsil</option>
                    {clusterTehsilOptions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                  Assigned Monitor *
                </label>
                <select
                  value={cMonitorId}
                  onChange={(e) => setCMonitorId(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
                >
                  <option value="">Select Monitor</option>
                  {monitors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.assignedDistrict || 'All Districts'}) — @{m.username}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-[12px] font-semibold text-[#334155]">
                    Select Schools ({cSchoolIds.length} selected) *
                  </label>
                  <div className="flex items-center gap-2">
                    {cDistrict && (
                      <button
                        type="button"
                        onClick={() => {
                          const ids = schools
                            .filter((s) => s.district === cDistrict)
                            .map((s) => s.id);
                          setCSchoolIds((prev) => Array.from(new Set([...prev, ...ids])));
                        }}
                        className="text-[11px] font-semibold text-[#0F5C4E] hover:underline cursor-pointer"
                      >
                        + All in {cDistrict}
                      </button>
                    )}
                    {cSchoolIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setCSchoolIds([])}
                        className="text-[11px] font-medium text-[#64748B] hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  value={cSchoolSearch}
                  onChange={(e) => setCSchoolSearch(e.target.value)}
                  placeholder="Filter schools by name, code, district..."
                  className="w-full min-h-[38px] px-3 py-1.5 mb-2 rounded-md border border-[#CBD3DE] text-[12px] focus:outline-none focus:border-[#0F5C4E]"
                />
                <div className="border border-[#E2E6EC] rounded-lg max-h-52 overflow-y-auto divide-y divide-[#EEF0F4]">
                  {filteredModalSchools.slice(0, 120).map((s) => {
                    const checked = cSchoolIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className={`flex items-center gap-3 px-3 py-2.5 text-[13px] cursor-pointer hover:bg-[#F6F7F9] ${
                          checked ? 'bg-[#EAF3F1]/50' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleClusterSchool(s.id)}
                          className="w-4 h-4 accent-[#0F5C4E]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-[#0F172A] truncate">{s.name}</div>
                          <div className="text-[11px] text-[#64748B] font-mono">
                            {s.completeCode || s.emisCode} · {s.district}
                            {s.tehsil ? ` / ${s.tehsil}` : ''} · {s.category}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                  {filteredModalSchools.length > 120 && (
                    <div className="px-3 py-2 text-[11px] text-[#64748B] bg-[#FAFBFD] text-center">
                      Showing first 120 of {filteredModalSchools.length} matching schools. Type a name, EMIS code, or tehsil above to narrow down.
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                  Cluster Notes
                </label>
                <textarea
                  value={cNotes}
                  onChange={(e) => setCNotes(e.target.value)}
                  rows={2}
                  placeholder="Route details, UC coverage, or focus instructions..."
                  className="w-full px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0F5C4E]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EEF0F4]">
                <button
                  type="button"
                  onClick={() => setClusterModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium text-[#334155] hover:bg-[#F6F7F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
                >
                  {editingCluster ? 'Save Cluster Changes' : 'Create Cluster'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN INSPECTION MODAL */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-[#E2E6EC] w-full max-w-lg shadow-xl">
            <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-bold text-[#0F172A]">Assign Field Inspection</h2>
                <p className="text-[12px] text-[#64748B]">
                  Schedule an entire cluster or a single school for a chosen date.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="p-1.5 rounded hover:bg-[#F6F7F9] cursor-pointer"
              >
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="p-5 space-y-4">
              {aError && (
                <div className="px-3 py-2 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[12px] text-[#991B1B] font-medium">
                  {aError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setAMode('cluster')}
                  className={`min-h-[38px] rounded-md text-[13px] font-semibold cursor-pointer ${
                    aMode === 'cluster'
                      ? 'bg-white text-[#0F5C4E] shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Assign Cluster
                </button>
                <button
                  type="button"
                  onClick={() => setAMode('school')}
                  className={`min-h-[38px] rounded-md text-[13px] font-semibold cursor-pointer ${
                    aMode === 'school'
                      ? 'bg-white text-[#0F5C4E] shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Single School
                </button>
              </div>

              {aMode === 'cluster' ? (
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    School Cluster *
                  </label>
                  <select
                    value={aClusterId}
                    onChange={(e) => {
                      setAClusterId(e.target.value);
                      const clu = clusterMap.get(e.target.value);
                      if (clu?.assignedMonitorId) setAMonitorId(clu.assignedMonitorId);
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
                  >
                    <option value="">Select Cluster</option>
                    {clusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name} ({c.schoolIds.length} schools)
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block text-[12px] font-semibold text-[#334155]">
                    School * ({filteredAssignSchools.length} matching)
                  </label>
                  <input
                    type="text"
                    value={aSchoolSearch}
                    onChange={(e) => setASchoolSearch(e.target.value)}
                    placeholder="Filter by school name, EMIS code, or tehsil..."
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-md border border-[#CBD3DE] text-[12px] focus:outline-none focus:border-[#0F5C4E]"
                  />
                  <select
                    value={aSchoolId}
                    onChange={(e) => setASchoolId(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
                  >
                    <option value="">Select School</option>
                    {filteredAssignSchools.slice(0, 100).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.completeCode || s.emisCode} — {s.name} ({s.tehsil || s.district})
                      </option>
                    ))}
                  </select>
                  {filteredAssignSchools.length > 100 && (
                    <div className="text-[11px] text-[#64748B]">
                      Showing first 100 of {filteredAssignSchools.length} matches. Search above to narrow the list.
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                  Assign to Monitor *
                </label>
                <select
                  value={aMonitorId}
                  onChange={(e) => setAMonitorId(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
                >
                  <option value="">Select Monitor</option>
                  {monitors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.assignedDistrict || 'All Districts'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                    Visit Type *
                  </label>
                  <select
                    value={aVisitType}
                    onChange={(e) => setAVisitType(e.target.value as VisitType)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
                  >
                    {VISIT_TYPES.map((vt) => (
                      <option key={vt} value={vt}>
                        {vt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[12px] font-semibold text-[#334155]">
                      Scheduled Date *
                    </label>
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setADate(today)}
                        className="text-[#0F5C4E] hover:underline cursor-pointer"
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => setADate(tomorrow)}
                        className="text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Tomorrow
                      </button>
                    </div>
                  </div>
                  <input
                    type="date"
                    value={aDate}
                    onChange={(e) => setADate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0F5C4E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                  Instructions / Focus Notes
                </label>
                <textarea
                  value={aNotes}
                  onChange={(e) => setANotes(e.target.value)}
                  rows={2}
                  placeholder="Key indicators, register checks, or SIS verification items..."
                  className="w-full px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0F5C4E]"
                />
              </div>

              <div className="rounded-lg bg-[#EAF3F1] border border-[#CBE0DA] px-3.5 py-2.5 text-[12px] text-[#0F5C4E]">
                Will schedule <strong>{assignClusterPreviewCount}</strong> inspection
                {assignClusterPreviewCount === 1 ? '' : 's'} for{' '}
                <strong>{monitorMap.get(aMonitorId)?.fullName || 'selected monitor'}</strong> on{' '}
                <strong>{formatDisplayDate(aDate)}</strong>.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EEF0F4]">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium text-[#334155] hover:bg-[#F6F7F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
                >
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FIELD INSPECTION EXECUTION / SUBMISSION MODAL */}
      {activeAssignment && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-[#E2E6EC] w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-[#E2E6EC] flex items-start justify-between gap-2 z-10">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16px] font-bold text-[#0F172A] truncate">
                    {activeSch?.name || 'School Inspection'}
                  </h2>
                  {renderStatusBadge(activeAssignment)}
                </div>
                <p className="text-[12px] text-[#64748B] font-mono mt-0.5">
                  {activeSch?.completeCode || activeSch?.emisCode} · {activeAssignment.visitType} ·{' '}
                  {formatDisplayDate(activeAssignment.scheduledDate)} · {activeAssignment.monitorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAssignment(null)}
                className="p-1.5 rounded hover:bg-[#F6F7F9] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5 text-[#64748B]" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {fError && (
                <div className="px-3 py-2 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[12px] text-[#991B1B] font-medium">
                  {fError}
                </div>
              )}

              {activeIsReadOnly && (
                <div className="rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-4 py-3 text-[12px] text-[#166534] flex items-center justify-between gap-2">
                  <span>
                    <strong>Submitted Inspection:</strong> Recorded and synced with Monitor Visits
                    and Admin Evaluation Reports.
                  </span>
                  {isAdmin && activeSch && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAssignment(null);
                        onOpenSchool(activeSch.id);
                      }}
                      className="font-semibold underline whitespace-nowrap cursor-pointer"
                    >
                      Open School
                    </button>
                  )}
                </div>
              )}

              {/* Indicator Counts */}
              <div>
                <h3 className="text-[12px] font-bold uppercase tracking-wide text-[#4E5B6B] mb-2">
                  PEF Indicator Summary
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#15803D] mb-1">
                      Approved
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={activeIsReadOnly}
                      value={fApproved}
                      onChange={(e) => setFApproved(Number(e.target.value))}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[14px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#B45309] mb-1">
                      Maintenance Req.
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={activeIsReadOnly}
                      value={fMaintenance}
                      onChange={(e) => setFMaintenance(Number(e.target.value))}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[14px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#B91C1C] mb-1">
                      Rejected
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={activeIsReadOnly}
                      value={fRejected}
                      onChange={(e) => setFRejected(Number(e.target.value))}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[14px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                    />
                  </div>
                </div>
              </div>

              {/* Register Last Dates */}
              <div>
                <h3 className="text-[12px] font-bold uppercase tracking-wide text-[#4E5B6B] mb-2">
                  Mandatory Register Dates
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      Teacher Attendance Register Last Date
                    </label>
                    <input
                      type="date"
                      disabled={activeIsReadOnly}
                      value={fTeacherRegDate}
                      onChange={(e) => setFTeacherRegDate(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] disabled:bg-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      PEF Visit Register Last Date
                    </label>
                    <input
                      type="date"
                      disabled={activeIsReadOnly}
                      value={fVisitRegDate}
                      onChange={(e) => setFVisitRegDate(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] disabled:bg-[#F8FAFC]"
                    />
                  </div>
                </div>
              </div>

              {/* SIS Verification Specific Fields */}
              {(activeAssignment.visitType === 'SIS Verification' ||
                activeAssignment.visitType === 'Functionality Visit' ||
                activeAssignment.sisReportedStudents !== undefined) && (
                <div>
                  <h3 className="text-[12px] font-bold uppercase tracking-wide text-[#6D28D9] mb-2">
                    SIS &amp; Headcount Verification
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                        SIS Reported Students
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={activeIsReadOnly}
                        value={fSisReported}
                        onChange={(e) => setFSisReported(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                        Physical Headcount
                        {activeAssignment.visitType === 'SIS Verification' ? ' *' : ''}
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={activeIsReadOnly}
                        value={fPhysicalHeadcount}
                        onChange={(e) => setFPhysicalHeadcount(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                        Ghost Students Found
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={activeIsReadOnly}
                        value={fGhostStudents}
                        onChange={(e) => setFGhostStudents(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                        Teachers Registered
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={activeIsReadOnly}
                        value={fTeacherReg}
                        onChange={(e) => setFTeacherReg(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                        Teachers Present
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={activeIsReadOnly}
                        value={fTeacherPresent}
                        onChange={(e) => setFTeacherPresent(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Books Distribution Specific Fields */}
              {activeAssignment.visitType === 'Books Distribution Visit' && (
                <div>
                  <h3 className="text-[12px] font-bold uppercase tracking-wide text-[#0F5C4E] mb-2">
                    PTB Books Distribution
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                        Demand
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={activeIsReadOnly}
                        value={fBooksDemand}
                        onChange={(e) => setFBooksDemand(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                        Received
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={activeIsReadOnly}
                        value={fBooksReceived}
                        onChange={(e) => setFBooksReceived(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                        Distributed
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={activeIsReadOnly}
                        value={fBooksDistributed}
                        onChange={(e) => setFBooksDistributed(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                        Deficit
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={activeIsReadOnly}
                        value={fBooksDeficit}
                        onChange={(e) => setFBooksDeficit(e.target.value)}
                        placeholder="Auto"
                        className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-mono tabular-nums disabled:bg-[#F8FAFC]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                  Fault Areas (comma separated)
                </label>
                <input
                  type="text"
                  disabled={activeIsReadOnly}
                  value={fFaultAreas}
                  onChange={(e) => setFFaultAreas(e.target.value)}
                  placeholder="e.g. Washroom door latch, Drinking water filter"
                  className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] disabled:bg-[#F8FAFC]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                  Field Notes &amp; Remarks
                </label>
                <textarea
                  rows={3}
                  disabled={activeIsReadOnly}
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                  placeholder="Record observations, pending repairs, or verification findings..."
                  className="w-full px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] disabled:bg-[#F8FAFC]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#EEF0F4]">
                <button
                  type="button"
                  onClick={() => setActiveAssignment(null)}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium text-[#334155] hover:bg-[#F6F7F9] cursor-pointer"
                >
                  {activeIsReadOnly ? 'Close' : 'Cancel'}
                </button>
                {!activeIsReadOnly && (
                  <>
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#D97706] bg-[#FFFBEB] text-[#92400E] text-[13px] font-semibold hover:bg-[#FEF3C7] cursor-pointer"
                    >
                      <FileEdit className="w-4 h-4" />
                      Save Draft
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmitFinal}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      Submit Inspection
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
