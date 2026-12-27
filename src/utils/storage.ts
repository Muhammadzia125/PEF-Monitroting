import JSZip from 'jszip';
import {
  buildSeedAssignments,
  createDefaultIndicators,
  DEFAULT_INDICATOR_TEMPLATES,
  SEED_ADMINS,
  SEED_CLUSTERS,
  SEED_DISTRICTS,
  SEED_PHOTOS,
  SEED_SCHOOLS,
  SEED_STAFF,
  SEED_STUDENTS,
  SEED_VISITS,
} from '../data/seedData';
import { createDefaultInfrastructure, createVisitChecklist, VISIT_TYPES } from '../data/pefPolicies';
import { buildRykMapSchools } from '../data/rykSchoolsData';
import { buildPunjabMapSchools } from '../data/punjabMapSchoolsData';
import { hashSecret, isHashedSecret } from './security';
import type {
  AdminAccount,
  AuthSession,
  DistrictEntry,
  IndicatorTemplate,
  InspectionAssignment,
  MneBackupPayload,
  MonitorVisit,
  PhotoLog,
  School,
  SchoolCluster,
  StaffMember,
  StudentRecord,
  VisitType,
} from '../types/mne';

// Fresh Monitoring PEF v2 namespace — resets previous EduTrack state cleanly
const STORAGE_KEYS = {
  admins: 'pef_mne_admins_v2',
  session: 'pef_mne_session_v2',
  districts: 'pef_mne_districts_v2',
  schools: 'pef_mne_schools_v2',
  schoolsOverlay: 'pef_mne_schools_overlay_v1',
  students: 'pef_mne_students_v2',
  staff: 'pef_mne_staff_v2',
  photos: 'pef_mne_photos_v2',
  visits: 'pef_mne_visits_v2',
  clusters: 'pef_mne_clusters_v2',
  assignments: 'pef_mne_assignments_v2',
  indicatorTemplates: 'pef_mne_indicator_templates_v2',
};

const IDB_NAME = 'pef_mne_media_v2';
const IDB_STORE = 'photo_blobs';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function savePhotoData(key: string, dataUrl: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (err) {
    console.warn('IndexedDB save failed:', err);
  }
}

export async function getPhotoData(key: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    const result = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function deletePhotoData(key: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
}

export async function getAllPhotoData(): Promise<Record<string, string>> {
  try {
    const db = await openMediaDb();
    const map: Record<string, string> = {};
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
            map[cursor.key] = cursor.value;
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return map;
  } catch {
    return {};
  }
}

function normalizeAdmin(a: Partial<AdminAccount>, idx: number): AdminAccount {
  const username = a.username || `user${idx + 1}`;
  const lower = username.toLowerCase();
  const inferredRole: AdminAccount['accountRole'] =
    a.accountRole === 'admin' || a.accountRole === 'monitor'
      ? a.accountRole
      : lower.startsWith('monitor') || (a.roleTitle || '').toLowerCase().includes('monitor')
      ? 'monitor'
      : 'admin';
  return {
    id: a.id || `acc-${idx + 1}`,
    username,
    password: a.password || 'password123',
    fullName: a.fullName || username,
    roleTitle: a.roleTitle || (inferredRole === 'admin' ? 'System Administrator' : 'Field Monitor'),
    accountRole: inferredRole,
    assignedDistrict: a.assignedDistrict || '',
    email: a.email || '',
    phone: a.phone || '',
    emailVerified: Boolean(a.emailVerified),
    phoneVerified: Boolean(a.phoneVerified),
    mustChangePassword: a.mustChangePassword,
    securityQuestion: a.securityQuestion,
    securityAnswerHash: a.securityAnswerHash,
    recoveryCodeHash: a.recoveryCodeHash,
    lastPasswordChange: a.lastPasswordChange,
  };
}

export async function migratePlaintextPasswords(
  admins: AdminAccount[],
  schools: School[]
): Promise<{ admins: AdminAccount[]; schools: School[]; changed: boolean }> {
  let changed = false;
  const nextAdmins = await Promise.all(
    admins.map(async (a) => {
      if (isHashedSecret(a.password)) return a;
      changed = true;
      const hashed = await hashSecret(a.password || 'password123');
      return { ...a, password: hashed };
    })
  );
  const nextSchools = await Promise.all(
    schools.map(async (s) => {
      if (isHashedSecret(s.portalPassword)) return s;
      changed = true;
      const hashed = await hashSecret(s.portalPassword || 'school123');
      return { ...s, portalPassword: hashed };
    })
  );
  return { admins: nextAdmins, schools: nextSchools, changed };
}

export function loadAdmins(): AdminAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.admins);
    if (!raw) return SEED_ADMINS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_ADMINS;
    const normalized = parsed.map(normalizeAdmin);
    if (!normalized.some((a) => a.accountRole === 'admin')) {
      normalized[0] = { ...normalized[0], accountRole: 'admin' };
    }
    return normalized;
  } catch {
    return SEED_ADMINS;
  }
}

export function saveAdmins(admins: AdminAccount[]): void {
  localStorage.setItem(STORAGE_KEYS.admins, JSON.stringify(admins));
}

export function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession | null;
    if (!parsed || typeof parsed !== 'object' || !('role' in parsed)) return null;
    if (
      parsed.role === 'admin' ||
      parsed.role === 'monitor' ||
      parsed.role === 'school'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEYS.session);
    } else {
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
    }
  } catch {
    // Ignore storage restriction
  }
}

export function loadDistricts(): DistrictEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.districts);
    if (!raw) return SEED_DISTRICTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_DISTRICTS;
    return parsed.map((d: Partial<DistrictEntry>, idx: number) => ({
      id: d.id || `dst-${idx + 1}`,
      name: d.name || '',
      province: d.province || 'Punjab',
      tehsils: Array.isArray(d.tehsils) ? d.tehsils : [],
    }));
  } catch {
    return SEED_DISTRICTS;
  }
}

export function saveDistricts(districts: DistrictEntry[]): void {
  localStorage.setItem(STORAGE_KEYS.districts, JSON.stringify(districts));
}

export function loadIndicatorTemplates(): IndicatorTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.indicatorTemplates);
    if (!raw) return DEFAULT_INDICATOR_TEMPLATES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_INDICATOR_TEMPLATES;
  } catch {
    return DEFAULT_INDICATOR_TEMPLATES;
  }
}

export function saveIndicatorTemplates(templates: IndicatorTemplate[]): void {
  localStorage.setItem(STORAGE_KEYS.indicatorTemplates, JSON.stringify(templates));
}

function normalizeSchool(s: Partial<School>): School {
  const emis = s.emisCode || '00000000';
  const category =
    s.category === 'FAS' || s.category === 'EVS' || s.category === 'NSP' || s.category === 'PSRap'
      ? s.category
      : 'FAS';
  const phase = s.phase || 'Phase-1';
  const defaultPhaseShort = phase.replace(/phase[-\s]*/i, 'P');
  const defaultComplete = `${emis}-${category}-${defaultPhaseShort}`;
  const lastDate = s.lastInspectionDate || todayIso();

  return {
    ...(s as School),
    emisCode: emis,
    completeCode: s.completeCode || defaultComplete,
    category,
    phase,
    province: s.province || 'Punjab',
    portalPassword: s.portalPassword || 'school123',
    classesData: Array.isArray(s.classesData) ? s.classesData : [],
    indicators:
      Array.isArray(s.indicators) && s.indicators.length > 0
        ? s.indicators
        : createDefaultIndicators(lastDate),
    infrastructure: s.infrastructure
      ? { ...createDefaultInfrastructure(lastDate), ...s.infrastructure }
      : createDefaultInfrastructure(lastDate),
    events: Array.isArray(s.events) ? s.events : [],
    teacherAttendanceRegisterDate: s.teacherAttendanceRegisterDate || lastDate,
    visitRegisterDate: s.visitRegisterDate || lastDate,
  };
}

interface SchoolsOverlay {
  upserted: School[];
  deletedIds: string[];
}

let cachedBaseSchools: School[] | null = null;
let cachedBaseMap: Map<string, School> | null = null;

function ensureBaseSchools(): { list: School[]; map: Map<string, School> } {
  if (cachedBaseSchools && cachedBaseMap) {
    return { list: cachedBaseSchools, map: cachedBaseMap };
  }
  const templates = loadIndicatorTemplates();
  const rykSchools = buildRykMapSchools(templates);
  const punjabSchools = buildPunjabMapSchools(templates, '2026-12-20');
  const seenIds = new Set<string>();
  const seenCodes = new Set<string>();
  const list: School[] = [];
  const map = new Map<string, School>();
  for (const s of [...SEED_SCHOOLS, ...rykSchools, ...punjabSchools]) {
    if (seenIds.has(s.id)) continue;
    const codeKey = (s.emisCode || '').trim().toUpperCase();
    if (codeKey && seenCodes.has(codeKey)) continue;
    seenIds.add(s.id);
    if (codeKey) seenCodes.add(codeKey);
    list.push(s);
    map.set(s.id, s);
  }
  cachedBaseSchools = list;
  cachedBaseMap = map;
  return { list, map };
}

export function loadSchools(): School[] {
  const { list: baseList, map: baseMap } = ensureBaseSchools();
  let overlay: SchoolsOverlay = { upserted: [], deletedIds: [] };

  try {
    const rawOverlay = localStorage.getItem(STORAGE_KEYS.schoolsOverlay);
    if (rawOverlay) {
      const parsed = JSON.parse(rawOverlay) as Partial<SchoolsOverlay>;
      overlay = {
        upserted: Array.isArray(parsed.upserted) ? parsed.upserted.map(normalizeSchool) : [],
        deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
      };
    } else {
      // One-time migration from legacy v2 full-list key into compact overlay
      const legacyRaw = localStorage.getItem(STORAGE_KEYS.schools);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        if (Array.isArray(legacyParsed) && legacyParsed.length > 0) {
          const normalizedLegacy = legacyParsed.map(normalizeSchool);
          const customOrEdited = normalizedLegacy.filter((s) => {
            if (!baseMap.has(s.id)) return true;
            // Preserve user-edited seed schools (e.g. password changed, updated info)
            return s.updatedAt !== baseMap.get(s.id)!.updatedAt || isHashedSecret(s.portalPassword);
          });
          overlay = { upserted: customOrEdited, deletedIds: [] };
          try {
            localStorage.setItem(STORAGE_KEYS.schoolsOverlay, JSON.stringify(overlay));
            localStorage.removeItem(STORAGE_KEYS.schools);
          } catch {
            // Ignore quota issues during migration
          }
        }
      }
    }
  } catch {
    overlay = { upserted: [], deletedIds: [] };
  }

  const deletedSet = new Set(overlay.deletedIds);
  const upsertedMap = new Map<string, School>();
  for (const s of overlay.upserted) {
    if (!deletedSet.has(s.id)) {
      upsertedMap.set(s.id, s);
    }
  }

  const result: School[] = [];
  for (const base of baseList) {
    if (deletedSet.has(base.id)) continue;
    const override = upsertedMap.get(base.id);
    if (override) {
      result.push(override);
      upsertedMap.delete(base.id);
    } else {
      result.push(base);
    }
  }
  for (const extra of upsertedMap.values()) {
    result.push(extra);
  }
  return result;
}

export function saveSchools(schools: School[]): void {
  const { map: baseMap } = ensureBaseSchools();
  const presentIds = new Set<string>();
  const upserted: School[] = [];
  for (const s of schools) {
    presentIds.add(s.id);
    const baseRef = baseMap.get(s.id);
    if (!baseRef || baseRef !== s) {
      upserted.push(s);
    }
  }
  const deletedIds: string[] = [];
  for (const id of baseMap.keys()) {
    if (!presentIds.has(id)) {
      deletedIds.push(id);
    }
  }
  try {
    const payload: SchoolsOverlay = { upserted, deletedIds };
    localStorage.setItem(STORAGE_KEYS.schoolsOverlay, JSON.stringify(payload));
    localStorage.removeItem(STORAGE_KEYS.schools);
  } catch (err) {
    console.warn('Could not persist schools overlay to localStorage:', err);
  }
}

export function resetSchoolsCache(): void {
  cachedBaseSchools = null;
  cachedBaseMap = null;
  localStorage.removeItem(STORAGE_KEYS.schoolsOverlay);
  localStorage.removeItem(STORAGE_KEYS.schools);
}

function normalizeStaff(m: Partial<StaffMember>): StaffMember {
  return {
    ...(m as StaffMember),
    cnic: m.cnic || '',
    phone: m.phone || '',
    email: m.email || '',
    subject: m.subject || '',
    qualification: m.qualification || '',
    notes: m.notes || '',
  };
}

export function loadStaff(): StaffMember[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.staff);
    if (!raw) return SEED_STAFF;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeStaff) : SEED_STAFF;
  } catch {
    return SEED_STAFF;
  }
}

export function saveStaff(staff: StaffMember[]): void {
  localStorage.setItem(STORAGE_KEYS.staff, JSON.stringify(staff));
}

export function loadStudents(): StudentRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.students);
    if (!raw) return SEED_STUDENTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_STUDENTS;
  } catch {
    return SEED_STUDENTS;
  }
}

export function saveStudents(students: StudentRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(students));
}

export function formatBForm(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

function normalizePhoto(p: Partial<PhotoLog>): PhotoLog {
  return {
    ...(p as PhotoLog),
    uploadedByRole: p.uploadedByRole || 'monitor',
    uploadedByName: p.uploadedByName || p.inspectorName || 'Field Monitor',
    verificationStatus: p.verificationStatus || 'Pending',
    verificationRemarks: p.verificationRemarks || '',
    verifiedBy: p.verifiedBy || '',
    verifiedAt: p.verifiedAt || '',
    faultArea: p.faultArea || '',
    registerDate: p.registerDate || '',
  };
}

export function loadPhotos(): PhotoLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.photos);
    if (!raw) return SEED_PHOTOS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizePhoto) : SEED_PHOTOS;
  } catch {
    return SEED_PHOTOS;
  }
}

export function savePhotos(photos: PhotoLog[]): void {
  localStorage.setItem(STORAGE_KEYS.photos, JSON.stringify(photos));
}

function normalizeVisit(v: Partial<MonitorVisit>): MonitorVisit {
  const vt: VisitType =
    v.visitType && VISIT_TYPES.includes(v.visitType) ? v.visitType : 'Functionality Visit';
  return {
    ...(v as MonitorVisit),
    visitType: vt,
    purpose: v.purpose || `${vt} inspection`,
    checklist: Array.isArray(v.checklist) && v.checklist.length > 0 ? v.checklist : createVisitChecklist(vt),
    faultAreas: Array.isArray(v.faultAreas) ? v.faultAreas : [],
  };
}

export function loadVisits(): MonitorVisit[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.visits);
    if (!raw) return SEED_VISITS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeVisit) : SEED_VISITS;
  } catch {
    return SEED_VISITS;
  }
}

export function saveVisits(visits: MonitorVisit[]): void {
  localStorage.setItem(STORAGE_KEYS.visits, JSON.stringify(visits));
}

export function loadClusters(): SchoolCluster[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.clusters);
    if (!raw) return SEED_CLUSTERS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_CLUSTERS;
  } catch {
    return SEED_CLUSTERS;
  }
}

export function saveClusters(clusters: SchoolCluster[]): void {
  localStorage.setItem(STORAGE_KEYS.clusters, JSON.stringify(clusters));
}

export function loadAssignments(): InspectionAssignment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.assignments);
    if (!raw) return buildSeedAssignments();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : buildSeedAssignments();
  } catch {
    return buildSeedAssignments();
  }
}

export function saveAssignments(assignments: InspectionAssignment[]): void {
  localStorage.setItem(STORAGE_KEYS.assignments, JSON.stringify(assignments));
}

export function clearAndResetDemoData(): void {
  // Also purge any legacy v1 EduTrack keys on explicit reset
  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
  cachedBaseSchools = null;
  cachedBaseMap = null;
  [
    'edutrack_mne_admins_v1',
    'edutrack_mne_session_v1',
    'edutrack_mne_districts_v1',
    'edutrack_mne_schools_v1',
    'edutrack_mne_staff_v1',
    'edutrack_mne_photos_v1',
    'edutrack_mne_visits_v1',
    'edutrack_mne_indicator_templates_v1',
  ].forEach((k) => localStorage.removeItem(k));
  indexedDB.deleteDatabase(IDB_NAME);
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentTimeHhMm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function formatDisplayDate(iso: string): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatCoords(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null || Number.isNaN(lat) || Number.isNaN(lng)) return 'Not set';
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export function buildMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function getMapLink(lat: number | null, lng: number | null): string | null {
  if (lat === null || lng === null || Number.isNaN(lat) || Number.isNaN(lng)) return null;
  return buildMapsUrl(lat, lng);
}

export function getOsmMapLink(lat: number | null, lng: number | null): string | null {
  if (lat === null || lng === null || Number.isNaN(lat) || Number.isNaN(lng)) return null;
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=16/${lat.toFixed(6)}/${lng.toFixed(6)}`;
}

export async function downloadSchoolPhotosZip(
  photos: PhotoLog[],
  schoolName: string
): Promise<number> {
  return downloadPhotosAsZip(photos, new Map<string, School>(), `${schoolName}_Photos`);
}

export function exportSchoolsCsv(schools: School[]): void {
  exportCsv(
    'Monitoring_PEF_Schools',
    ['Complete Code', 'EMIS Code', 'School Name', 'Category', 'Phase', 'Level', 'Province', 'District', 'Tehsil', 'Principal', 'Phone', 'Enrollment', 'Classrooms', 'Last Inspection', 'Status'],
    schools.map((s) => [
      s.completeCode || s.emisCode,
      s.emisCode,
      s.name,
      s.category,
      s.phase,
      s.level,
      s.province || 'Punjab',
      s.district,
      s.tehsil,
      s.principalName,
      s.principalPhone,
      s.enrollment,
      s.classrooms,
      s.lastInspectionDate,
      s.status,
    ])
  );
}

export function exportStaffCsv(staff: StaffMember[], schools: School[]): void {
  const sMap = new Map(schools.map((s) => [s.id, s]));
  exportCsv(
    'Monitoring_PEF_Staff_CNIC',
    ['Employee Code', 'Full Name', 'CNIC', 'Phone', 'Email', 'Designation', 'Subject', 'Qualification', 'School Code', 'School Name', 'District', 'Tehsil', 'Joining Date', 'Status'],
    staff.map((m) => {
      const sch = sMap.get(m.schoolId);
      return [
        m.employeeCode,
        m.fullName,
        m.cnic || '',
        m.phone || '',
        m.email || '',
        m.designation,
        m.subject,
        m.qualification,
        sch?.completeCode || sch?.emisCode || '',
        sch?.name || '',
        sch?.district || '',
        sch?.tehsil || '',
        m.joiningDate,
        m.status,
      ];
    })
  );
}

export function exportStudentsCsv(students: StudentRecord[], schools: School[]): void {
  const sMap = new Map(schools.map((s) => [s.id, s]));
  const safe = (v: string | number | null | undefined) => {
    const str = v === null || v === undefined ? '' : String(v);
    return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  };
  exportCsv(
    'Monitoring_PEF_Students',
    ['Registration No', 'Student Name', 'Father Name', 'Class', 'B-Form No', 'School Code', 'School Name', 'District', 'Tehsil'],
    students.map((st) => {
      const sch = sMap.get(st.schoolId);
      return [
        safe(st.registrationNo),
        safe(st.studentName),
        safe(st.fatherName),
        safe(st.className),
        safe(st.bFormNo),
        safe(sch?.completeCode || sch?.emisCode || ''),
        safe(sch?.name || ''),
        safe(sch?.district || ''),
        safe(sch?.tehsil || ''),
      ];
    })
  );
}

export function exportPhotosCsv(photos: PhotoLog[], schools: School[]): void {
  const sMap = new Map(schools.map((s) => [s.id, s]));
  exportCsv(
    'Monitoring_PEF_Photos',
    ['School Code', 'School Name', 'Category', 'Title', 'Capture Date', 'Register Last Date', 'Uploaded By', 'Verification', 'Fault Area', 'Remarks'],
    photos.map((p) => {
      const sch = sMap.get(p.schoolId);
      return [
        sch?.completeCode || sch?.emisCode || '',
        sch?.name || '',
        p.category,
        p.title,
        p.captureDate,
        p.registerDate || '',
        p.uploadedByName,
        p.verificationStatus,
        p.faultArea,
        p.verificationRemarks,
      ];
    })
  );
}

export function getSchoolAttendanceTotals(school: School): {
  totalClasses: number;
  totalStudents: number;
  presentStudents: number;
  attendancePct: number;
} {
  if (!school.classesData || school.classesData.length === 0) {
    return {
      totalClasses: school.classrooms || 0,
      totalStudents: school.enrollment || 0,
      presentStudents: 0,
      attendancePct: 0,
    };
  }
  const totalClasses = school.classesData.length;
  const totalStudents = school.classesData.reduce((s, r) => s + (Number(r.totalStudents) || 0), 0);
  const presentStudents = school.classesData.reduce((s, r) => s + (Number(r.presentStudents) || 0), 0);
  const attendancePct = totalStudents > 0 ? Math.round((presentStudents / totalStudents) * 100) : 0;
  return { totalClasses, totalStudents, presentStudents, attendancePct };
}

export function getIndicatorSummary(school: School): {
  approved: number;
  maintenance: number;
  rejected: number;
  pending: number;
  total: number;
} {
  const list = school.indicators || [];
  let approved = 0;
  let maintenance = 0;
  let rejected = 0;
  let pending = 0;
  for (const ind of list) {
    if (ind.status === 'Approved') approved += 1;
    else if (ind.status === 'Maintenance Required') maintenance += 1;
    else if (ind.status === 'Rejected') rejected += 1;
    else pending += 1;
  }
  return { approved, maintenance, rejected, pending, total: list.length };
}

export function sanitizeFileName(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 90);
}

export function parseGpsInput(raw: string): { lat: number; lng: number } | null {
  const cleaned = raw.trim();
  const match = cleaned.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

export const parseLatLngInput = parseGpsInput;

export async function resolvePhotoUrl(photo: PhotoLog): Promise<string | null> {
  if (photo.storageKey) {
    const stored = await getPhotoData(photo.storageKey);
    if (stored) return stored;
  }
  if (photo.imageUrl) return photo.imageUrl;
  return null;
}

export async function compressImageFile(
  file: File,
  maxDimension = 1600,
  quality = 0.82
): Promise<{ dataUrl: string; sizeKB: number; fileSizeKB: number; width: number; height: number }> {
  const bitmapUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image file.'));
    el.src = bitmapUrl;
  });

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const fallbackSize = Math.round(file.size / 1024);
    return {
      dataUrl: bitmapUrl,
      sizeKB: fallbackSize,
      fileSizeKB: fallbackSize,
      width: img.width,
      height: img.height,
    };
  }
  ctx.drawImage(img, 0, 0, width, height);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const approxBytes = Math.round(((dataUrl.length - 22) * 3) / 4);
  const sizeKB = Math.max(1, Math.round(approxBytes / 1024));
  return { dataUrl, sizeKB, fileSizeKB: sizeKB, width, height };
}

export async function downloadSinglePhoto(photo: PhotoLog, school?: School | string): Promise<boolean> {
  const url = await resolvePhotoUrl(photo);
  if (!url) return false;
  let blob: Blob;
  if (url.startsWith('data:')) {
    const [header, b64] = url.split(',');
    const mimeMatch = header.match(/data:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const binary = atob(b64);
    const arr = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) arr[i] = binary.charCodeAt(i);
    blob = new Blob([arr], { type: mime });
  } else {
    const res = await fetch(url);
    if (!res.ok) return false;
    blob = await res.blob();
  }

  const code =
    typeof school === 'string'
      ? sanitizeFileName(school)
      : school
      ? sanitizeFileName(school.completeCode || school.emisCode)
      : 'school';
  const cat = sanitizeFileName(photo.category);
  const datePart = photo.registerDate || photo.captureDate || todayIso();
  const titlePart = sanitizeFileName(photo.title || 'photo');
  const fileName = `${code}_${cat}_${datePart}_${titlePart}.jpg`;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return true;
}

export async function downloadPhotosAsZip(
  photos: PhotoLog[],
  schoolMap: Map<string, School>,
  zipName = 'Monitoring_PEF_Photos'
): Promise<number> {
  const zip = new JSZip();
  let added = 0;
  for (let i = 0; i < photos.length; i += 1) {
    const photo = photos[i];
    const url = await resolvePhotoUrl(photo);
    if (!url) continue;
    const school = schoolMap.get(photo.schoolId);
    const folder = sanitizeFileName(school ? `${school.completeCode || school.emisCode}_${school.name}` : 'school');
    const name = `${String(i + 1).padStart(2, '0')}_${sanitizeFileName(photo.category)}_${photo.registerDate || photo.captureDate}_${sanitizeFileName(photo.title)}.jpg`;

    if (url.startsWith('data:')) {
      const b64 = url.split(',')[1];
      zip.file(`${folder}/${name}`, b64, { base64: true });
      added += 1;
    } else {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const buf = await res.arrayBuffer();
          zip.file(`${folder}/${name}`, buf);
          added += 1;
        }
      } catch {
        // skip
      }
    }
  }
  if (added === 0) return 0;
  const blob = await zip.generateAsync({ type: 'blob' });
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = `${sanitizeFileName(zipName)}_${todayIso()}.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
  return added;
}

export function exportCsv(
  fileName: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const escape = (val: string | number | boolean | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(fileName)}_${todayIso()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportFullBackupJson(
  districts: DistrictEntry[],
  schools: School[],
  staff: StaffMember[],
  photos: PhotoLog[],
  visits: MonitorVisit[],
  admins: AdminAccount[],
  indicatorTemplates: IndicatorTemplate[]
): Promise<void> {
  const photoDataMap = await getAllPhotoData();
  const payload: MneBackupPayload = {
    version: 3,
    appName: 'Monitoring PEF',
    exportedAt: new Date().toISOString(),
    districts,
    schools,
    staff,
    photos,
    visits,
    admins,
    indicatorTemplates,
    photoDataMap,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Monitoring_PEF_Backup_${todayIso()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportIndicatorsCsv(schools: School[]): void {
  const headers = [
    'Complete Code',
    'EMIS Code',
    'School Name',
    'Province',
    'District',
    'Tehsil',
    'Category',
    'Phase',
    'Indicator Category',
    'Indicator',
    'Policy Ref',
    'Status',
    'Fault Area',
    'Remarks',
    'Reviewed By',
    'Updated At',
  ];
  const rows: (string | number)[][] = [];
  for (const s of schools) {
    for (const ind of s.indicators) {
      rows.push([
        s.completeCode || s.emisCode,
        s.emisCode,
        s.name,
        s.province || 'Punjab',
        s.district,
        s.tehsil,
        s.category,
        s.phase || '',
        ind.category,
        ind.label,
        ind.policyRef || '',
        ind.status,
        ind.faultArea || '',
        ind.remarks || '',
        ind.reviewedBy || '',
        ind.updatedAt || '',
      ]);
    }
  }
  exportCsv('Monitoring_PEF_Indicators', headers, rows);
}

export function exportVisitsCsv(visits: MonitorVisit[], schools: School[]): void {
  const schoolMap = new Map(schools.map((s) => [s.id, s]));
  const headers = [
    'Visit Date',
    'Visit Time',
    'Visit Type',
    'Monitor Name',
    'School Complete Code',
    'EMIS Code',
    'School Name',
    'Province',
    'District',
    'Tehsil',
    'Category',
    'Purpose',
    'Total Enrollment',
    'Present Students',
    'Approved Indicators',
    'Maintenance Required',
    'Rejected Indicators',
    'Teacher Attendance Reg Date',
    'Visit Reg Date',
    'SIS Headcount',
    'Ghost Students Found',
    'Books Distributed',
    'Books Deficit',
    'Inquiry Ref',
    'Fault Areas',
    'Summary Notes',
  ];
  const rows = visits.map((v) => {
    const s = schoolMap.get(v.schoolId);
    return [
      v.visitDate,
      v.visitTime || '',
      v.visitType || 'Functionality Visit',
      v.monitorName,
      s?.completeCode || s?.emisCode || '',
      s?.emisCode || '',
      s?.name || '',
      s?.province || 'Punjab',
      s?.district || '',
      s?.tehsil || '',
      s?.category || '',
      v.purpose || '',
      v.totalEnrollmentSnapshot,
      v.presentStudentsSnapshot,
      v.approvedCount,
      v.maintenanceCount,
      v.rejectedCount,
      v.teacherRegisterLastDate || '',
      v.visitRegisterLastDate || '',
      v.physicalHeadcount ?? '',
      v.ghostStudentsFound ?? '',
      v.booksDistributed ?? '',
      v.booksDeficit ?? '',
      v.inquiryRefNo || '',
      Array.isArray(v.faultAreas) ? v.faultAreas.join('; ') : '',
      v.summaryNotes || '',
    ];
  });
  exportCsv('Monitoring_PEF_Visits', headers, rows);
}

export async function exportJsonBackup(
  schools: School[],
  staff: StaffMember[],
  photos: PhotoLog[],
  districts: DistrictEntry[],
  visits: MonitorVisit[],
  admins: AdminAccount[],
  indicatorTemplates: IndicatorTemplate[]
): Promise<void> {
  await exportFullBackupJson(districts, schools, staff, photos, visits, admins, indicatorTemplates);
}

