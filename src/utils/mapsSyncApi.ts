import { createDefaultInfrastructure } from '../data/pefPolicies';
import { RYK_MAPS_SOURCE_URL, RYK_STARTER_PASSWORD_HASH } from '../data/rykSchoolsData';
import type {
  GenderType,
  IndicatorTemplate,
  MonitoringIndicator,
  School,
  SchoolCategory,
  SchoolLevel,
} from '../types/mne';
import { todayIso } from './storage';

export interface FetchedMapSchool {
  code: string;
  name: string;
  category: SchoolCategory;
  phase: string;
  district: string;
  tehsil: string;
  level: SchoolLevel;
  genderType: GenderType;
  address: string;
  unionCouncil: string;
  ownerName: string;
  phone: string;
  altPhone: string;
  cnic: string;
  teamLead: string;
  statusRaw: string;
  isActive: boolean;
  latitude: number | null;
  longitude: number | null;
  extraNotes: string;
}

export interface MapSyncResponse {
  ok: true;
  mapId: string;
  sourceName: string;
  total: number;
  fetchedAt: string;
  schools: FetchedMapSchool[];
}

export type MapVerificationStatus = 'verified' | 'new' | 'updated' | 'flagged';

export interface ComparedMapRow {
  row: FetchedMapSchool;
  status: MapVerificationStatus;
  matchedSchoolId?: string;
  changes: string[];
}

export interface LastMapSyncInfo {
  mapUrl: string;
  sourceName: string;
  totalFetched: number;
  added: number;
  updated: number;
  verified: number;
  flagged: number;
  syncedAt: string;
}

const LAST_SYNC_KEY = 'pef_mne_last_map_sync_v1';

export function loadLastMapSync(): LastMapSyncInfo | null {
  try {
    const raw = localStorage.getItem(LAST_SYNC_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LastMapSyncInfo;
  } catch {
    return null;
  }
}

export function saveLastMapSync(info: LastMapSyncInfo): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, JSON.stringify(info));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchGoogleMyMapsSchools(
  mapUrl: string = RYK_MAPS_SOURCE_URL
): Promise<MapSyncResponse> {
  const res = await fetch('/api/maps/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mapUrl }),
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid response from server.' }));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Failed to fetch map data (HTTP ${res.status}).`);
  }
  return data as MapSyncResponse;
}

function buildNotes(row: FetchedMapSchool, sourceName: string): string {
  const parts: string[] = [`Verified from Google My Maps (${sourceName})`];
  if (row.teamLead) parts.push(`Team Lead (M&E): ${row.teamLead}`);
  if (row.cnic) parts.push(`Applicant CNIC: ${row.cnic}`);
  if (row.extraNotes) parts.push(row.extraNotes);
  return parts.join(' · ');
}

function coordsDiffer(a: number | null, b: number | null): boolean {
  if (a === null && b === null) return false;
  if (a === null || b === null) return true;
  return Math.abs(a - b) > 0.0001;
}

export function compareMapSchools(
  fetched: FetchedMapSchool[],
  existingSchools: School[]
): {
  rows: ComparedMapRow[];
  counts: { total: number; verified: number; added: number; updated: number; flagged: number };
} {
  const byCode = new Map<string, School>();
  for (const s of existingSchools) {
    byCode.set(s.emisCode.trim().toLowerCase(), s);
  }

  let verified = 0;
  let added = 0;
  let updated = 0;
  let flagged = 0;

  const rows: ComparedMapRow[] = fetched.map((row) => {
    const existing = byCode.get(row.code.trim().toLowerCase());
    if (!existing) {
      if (!row.isActive) {
        flagged++;
        return { row, status: 'flagged', changes: ['New record marked Under Cancellation'] };
      }
      added++;
      return { row, status: 'new', changes: ['New school in map link'] };
    }

    const changes: string[] = [];
    if (existing.name.trim().toLowerCase() !== row.name.trim().toLowerCase()) changes.push('Name');
    if (existing.tehsil.trim().toLowerCase() !== row.tehsil.trim().toLowerCase()) changes.push('Tehsil');
    if (existing.category !== row.category) changes.push('Category');
    if (row.phone && existing.principalPhone.trim() !== row.phone.trim()) changes.push('Phone');
    if (row.ownerName && existing.principalName.trim().toLowerCase() !== row.ownerName.trim().toLowerCase()) {
      changes.push('Owner/Principal');
    }
    if (row.address && existing.address.trim().toLowerCase() !== row.address.trim().toLowerCase()) {
      changes.push('Address');
    }
    if (coordsDiffer(existing.latitude, row.latitude) || coordsDiffer(existing.longitude, row.longitude)) {
      changes.push('GPS');
    }
    if (!row.isActive && existing.status !== 'Critical') {
      changes.push('Under Cancellation');
    }

    if (!row.isActive) {
      flagged++;
      return {
        row,
        status: 'flagged',
        matchedSchoolId: existing.id,
        changes: changes.length > 0 ? changes : ['Status: Under Cancellation'],
      };
    }

    if (changes.length > 0) {
      updated++;
      return { row, status: 'updated', matchedSchoolId: existing.id, changes };
    }

    verified++;
    return { row, status: 'verified', matchedSchoolId: existing.id, changes: [] };
  });

  return {
    rows,
    counts: { total: fetched.length, verified, added, updated, flagged },
  };
}

export function mergeMapSchoolsIntoDatabase(
  existingSchools: School[],
  comparedRows: ComparedMapRow[],
  sourceName: string,
  templates: IndicatorTemplate[]
): { nextSchools: School[]; added: number; updated: number; verified: number; flagged: number } {
  const today = todayIso();
  const baseInfra = createDefaultInfrastructure(today);
  const baseIndicators: MonitoringIndicator[] = templates.map((t) => ({
    id: t.id,
    label: t.label,
    category: t.category,
    policyRef: t.policyRef,
    status: 'Pending',
    faultArea: '',
    remarks: '',
    updatedAt: today,
    reviewedBy: '',
  }));

  const byId = new Map(existingSchools.map((s) => [s.id, s]));
  const toAppend: School[] = [];
  let added = 0;
  let updated = 0;
  let verified = 0;
  let flagged = 0;

  for (const item of comparedRows) {
    const { row, status, matchedSchoolId } = item;
    if (status === 'flagged') flagged++;

    if (matchedSchoolId && byId.has(matchedSchoolId)) {
      const current = byId.get(matchedSchoolId)!;
      if (status === 'updated' || (status === 'flagged' && current.status !== 'Critical')) {
        updated++;
        byId.set(matchedSchoolId, {
          ...current,
          name: row.name,
          category: row.category,
          phase: row.phase || current.phase,
          district: row.district || current.district,
          tehsil: row.tehsil || current.tehsil,
          address: row.address || current.address,
          unionCouncil: row.unionCouncil || current.unionCouncil,
          principalName: row.ownerName || current.principalName,
          principalPhone: row.phone || current.principalPhone,
          latitude: row.latitude ?? current.latitude,
          longitude: row.longitude ?? current.longitude,
          status: row.isActive ? current.status : 'Critical',
          notes: buildNotes(row, sourceName),
          updatedAt: today,
        });
      } else {
        verified++;
      }
      continue;
    }

    // New school from Google My Maps
    added++;
    const phaseSlug = (row.phase || 'P1').replace(/[^a-zA-Z0-9]+/g, '');
    toAppend.push({
      id: `ryk-${row.code}`,
      emisCode: row.code,
      completeCode: `${row.code}-${row.category}-${phaseSlug}`,
      category: row.category,
      phase: row.phase || 'Phase-1',
      portalPassword: RYK_STARTER_PASSWORD_HASH,
      mustChangePassword: true,
      name: row.name,
      level: row.level,
      shift: 'Morning',
      genderType: row.genderType,
      province: 'Punjab',
      district: row.district || 'Rahim Yar Khan',
      tehsil: row.tehsil || 'Rahim Yar Khan',
      unionCouncil: row.unionCouncil,
      address: row.address,
      latitude: row.latitude,
      longitude: row.longitude,
      establishedYear: null,
      enrollment: 0,
      classrooms: 4,
      functionalClassrooms: 4,
      principalName: row.ownerName || 'Principal',
      principalPhone: row.phone,
      principalEmail: '',
      utilities: {
        electricity: true,
        drinkingWater: true,
        boundaryWall: true,
        washrooms: true,
        scienceLab: false,
        library: false,
      },
      infrastructure: { ...baseInfra },
      events: [],
      teacherAttendanceRegisterDate: today,
      visitRegisterDate: today,
      classesData: [],
      indicators: baseIndicators.map((ind) => ({ ...ind })),
      lastInspectionDate: today,
      status: row.isActive ? 'Satisfactory' : 'Critical',
      notes: buildNotes(row, sourceName),
      createdAt: today,
      updatedAt: today,
    });
  }

  return {
    nextSchools: [...existingSchools.map((s) => byId.get(s.id) || s), ...toAppend],
    added,
    updated,
    verified,
    flagged,
  };
}
