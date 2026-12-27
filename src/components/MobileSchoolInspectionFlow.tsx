import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileEdit,
  MapPin,
  Navigation,
  School as SchoolIcon,
  Search,
  Users,
  X,
} from 'lucide-react';
import type {
  InspectionAssignment,
  MonitorVisit,
  PhotoLog,
  School,
  SchoolCategory,
  StaffMember,
  StudentRecord,
} from '../types/mne';
import { getSchoolAttendanceTotals, resolvePhotoUrl, todayIso } from '../utils/storage';

function formatDmy(iso: string | undefined): string {
  if (!iso) return '—';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

function formatYmd(iso: string | undefined): string {
  if (!iso) return '—';
  return iso.slice(0, 10);
}

function statusDisplay(asn: InspectionAssignment, today: string): {
  label: string;
  colorClass: string;
} {
  if (asn.correctionRequested) {
    return { label: 'Pending Review', colorClass: 'text-[#B45309]' };
  }
  if (asn.correctionStatus === 'Accepted' && asn.status !== 'Submitted') {
    return { label: 'Reopened', colorClass: 'text-[#059669]' };
  }
  if (asn.correctionStatus === 'Rejected' && asn.status === 'Submitted') {
    return { label: 'Rejected', colorClass: 'text-[#DC2626]' };
  }
  if (asn.status === 'Submitted') {
    return { label: 'Submitted', colorClass: 'text-[#15803D]' };
  }
  if (asn.scheduledDate < today) {
    return { label: 'Overdue', colorClass: 'text-[#DC2626]' };
  }
  if (asn.status === 'Draft') {
    return { label: 'Draft', colorClass: 'text-[#B45309]' };
  }
  return { label: 'Pending', colorClass: 'text-[#475569]' };
}

/* =========================================================================
 * SCREENSHOT 1 & 2: DATE-CLUSTER ACCORDION LIST + SUBMITTED/CORRECTION TABS
 * ========================================================================= */
interface MobileClusterListProps {
  assignments: InspectionAssignment[];
  correctionAssignments?: InspectionAssignment[];
  showCorrectionTabs?: boolean;
  schoolMap: Map<string, School>;
  today: string;
  onSelectAssignment: (asn: InspectionAssignment) => void;
  emptyText?: string;
}

export function MobileClusterList({
  assignments,
  correctionAssignments = [],
  showCorrectionTabs = false,
  schoolMap,
  today,
  onSelectAssignment,
  emptyText = 'No school inspections found in this queue.',
}: MobileClusterListProps) {
  const [subTab, setSubTab] = useState<'submitted' | 'correction'>('submitted');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | SchoolCategory>('All');
  const [distFilter, setDistFilter] = useState('All');

  const rawList = showCorrectionTabs && subTab === 'correction' ? correctionAssignments : assignments;

  const districtOptions = useMemo(() => {
    const s = new Set<string>();
    for (const asn of rawList) {
      const d = schoolMap.get(asn.schoolId)?.district;
      if (d) s.add(d);
    }
    return Array.from(s).sort();
  }, [rawList, schoolMap]);

  const activeList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rawList.filter((asn) => {
      const sch = schoolMap.get(asn.schoolId);
      if (catFilter !== 'All' && sch?.category !== catFilter) return false;
      if (distFilter !== 'All' && sch?.district !== distFilter) return false;
      if (!q) return true;
      return `${sch?.name || ''} ${sch?.emisCode || ''} ${sch?.completeCode || ''} ${sch?.district || ''} ${sch?.tehsil || ''} ${sch?.address || ''} ${asn.monitorName || ''} ${sch?.category || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [rawList, schoolMap, search, catFilter, distFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, InspectionAssignment[]>();
    for (const asn of activeList) {
      const key = asn.scheduledDate || (asn.submittedAt ? asn.submittedAt.slice(0, 10) : today);
      const list = map.get(key) || [];
      list.push(asn);
      map.set(key, list);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([dateKey, items]) => {
        const uniqueSchools = new Set(items.map((i) => i.schoolId)).size;
        const uniqueMonitors = new Set(items.map((i) => i.monitorId || i.monitorName)).size;
        return {
          dateKey,
          displayDate: formatDmy(dateKey),
          items,
          schoolCount: uniqueSchools,
          monitorCount: uniqueMonitors,
        };
      });
  }, [activeList, today]);

  const [expandedDate, setExpandedDate] = useState<string | null>(
    () => groupedByDate[0]?.dateKey || null
  );

  useEffect(() => {
    if (groupedByDate.length === 0) {
      setExpandedDate(null);
      return;
    }
    if (!expandedDate || !groupedByDate.some((g) => g.dateKey === expandedDate)) {
      setExpandedDate(groupedByDate[0].dateKey);
    }
  }, [groupedByDate, expandedDate]);

  return (
    <div className="space-y-3">
      {/* Search Bar & Category Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search school name, code, district, tehsil..."
            className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl bg-white border border-[#CBD3DE] text-[14px] text-[#0F172A] shadow-sm focus:outline-none focus:border-[#0A3BA8]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(['All', 'EVS', 'FAS', 'NSP', 'PSRap'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                catFilter === cat
                  ? 'bg-[#0A3BA8] text-white border-[#0A3BA8]'
                  : 'bg-white text-[#475569] border-[#CBD3DE]'
              }`}
            >
              {cat}
            </button>
          ))}
          {districtOptions.length > 1 && (
            <select
              value={distFilter}
              onChange={(e) => setDistFilter(e.target.value)}
              aria-label="Filter by district"
              className="px-2.5 py-1.5 rounded-full text-[12px] font-medium bg-white text-[#334155] border border-[#CBD3DE] shrink-0"
            >
              <option value="All">All Districts</option>
              {districtOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="text-[15px] font-bold text-[#0F172A] px-1">
        Total Clusters: {groupedByDate.length}
      </div>

      {showCorrectionTabs && (
        <div className="bg-white rounded-xl border border-[#E2E6EC] grid grid-cols-2 overflow-hidden">
          <button
            type="button"
            onClick={() => setSubTab('submitted')}
            className={`py-3 text-[13px] font-bold uppercase tracking-wide border-b-[3px] transition-colors cursor-pointer ${
              subTab === 'submitted'
                ? 'border-[#0A3BA8] text-[#0A3BA8] bg-[#EFF6FF]/40'
                : 'border-transparent text-[#64748B]'
            }`}
          >
            SUBMITTED
          </button>
          <button
            type="button"
            onClick={() => setSubTab('correction')}
            className={`py-3 text-[13px] font-bold uppercase tracking-wide border-b-[3px] transition-colors cursor-pointer ${
              subTab === 'correction'
                ? 'border-[#0A3BA8] text-[#0A3BA8] bg-[#EFF6FF]/40'
                : 'border-transparent text-[#64748B]'
            }`}
          >
            CORRECTION{correctionAssignments.length > 0 ? ` (${correctionAssignments.length})` : ''}
          </button>
        </div>
      )}

      {groupedByDate.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E6EC] px-5 py-10 text-center space-y-2">
          <SchoolIcon className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <div className="text-[14px] font-medium text-[#475569]">{emptyText}</div>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByDate.map((group) => {
            const isOpen = expandedDate === group.dateKey;
            return (
              <div
                key={group.dateKey}
                className="bg-white rounded-2xl border border-[#E2E6EC]/80 shadow-[0_2px_10px_rgba(15,23,42,0.05)] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedDate(isOpen ? null : group.dateKey)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:bg-[#F8FAFC]"
                >
                  <div className="min-w-0 space-y-2.5 flex-1">
                    <div className="text-[16px] font-semibold text-[#0F172A] tabular-nums">
                      {group.displayDate}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F1F5F9] text-[12px] text-[#475569]">
                        <SchoolIcon className="w-4 h-4 text-[#0A3BA8] shrink-0" />
                        <span>School:</span>
                        <strong className="text-[#0F172A] tabular-nums">
                          {group.schoolCount}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F1F5F9] text-[12px] text-[#475569]">
                        <Users className="w-4 h-4 text-[#0A3BA8] shrink-0" />
                        <span>Assigned MEO&apos;s:</span>
                        <strong className="text-[#0F172A] tabular-nums">
                          {group.monitorCount}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-[#E2E8F0] text-[#334155] flex items-center justify-center shrink-0">
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4" strokeWidth={2.5} />
                    ) : (
                      <ChevronDown className="w-4 h-4" strokeWidth={2.5} />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-3.5 pb-3.5 pt-1 space-y-2.5">
                    {group.items.map((asn) => {
                      const sch = schoolMap.get(asn.schoolId);
                      const st = statusDisplay(asn, today);
                      const code = sch?.completeCode || sch?.emisCode || '—';
                      const schoolName = sch?.name || 'Unknown School';
                      const addressText = sch?.address || schoolName;
                      const showDate = asn.submittedAt
                        ? formatDmy(asn.submittedAt)
                        : formatDmy(asn.scheduledDate);

                      return (
                        <button
                          key={asn.id}
                          type="button"
                          onClick={() => onSelectAssignment(asn)}
                          className="w-full rounded-xl bg-[#F4F6FA] border border-[#E2E6EC]/70 px-4 py-3.5 text-left space-y-2 active:scale-[0.99] active:bg-[#EFF6FF] transition-all cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[14px] font-bold text-[#0F172A] font-mono tabular-nums pl-6">
                              {code}
                            </span>
                            <span className={`text-[13px] font-semibold ${st.colorClass}`}>
                              {st.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <SchoolIcon className="w-4 h-4 text-[#D97706] shrink-0" />
                            <span className="text-[15px] font-semibold text-[#0F172A] truncate uppercase">
                              {schoolName}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MapPin className="w-4 h-4 text-[#EF4444] shrink-0" />
                            <span className="text-[13px] text-[#64748B] truncate">
                              {addressText}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 text-[13px] text-[#0F172A] tabular-nums">
                            <Calendar className="w-4 h-4 text-[#0A3BA8] shrink-0" />
                            <span>{showDate}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =========================================================================
 * SCREENSHOT 6: SUBMITTED SIS VERIFICATIONS LIST (FLAT SCHOOL CARDS)
 * ========================================================================= */
interface MobileSisSubmittedListProps {
  assignments: InspectionAssignment[];
  schoolMap: Map<string, School>;
  onSelectAssignment: (asn: InspectionAssignment) => void;
}

export function MobileSisSubmittedList({
  assignments,
  schoolMap,
  onSelectAssignment,
}: MobileSisSubmittedListProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | SchoolCategory>('All');
  const [distFilter, setDistFilter] = useState('All');

  const districtOptions = useMemo(() => {
    const s = new Set<string>();
    for (const asn of assignments) {
      const d = schoolMap.get(asn.schoolId)?.district;
      if (d) s.add(d);
    }
    return Array.from(s).sort();
  }, [assignments, schoolMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((asn) => {
      const sch = schoolMap.get(asn.schoolId);
      if (catFilter !== 'All' && sch?.category !== catFilter) return false;
      if (distFilter !== 'All' && sch?.district !== distFilter) return false;
      if (!q) return true;
      return `${sch?.name || ''} ${sch?.emisCode || ''} ${sch?.completeCode || ''} ${sch?.district || ''} ${sch?.tehsil || ''} ${sch?.address || ''} ${sch?.category || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [assignments, schoolMap, search, catFilter, distFilter]);

  return (
    <div className="space-y-3">
      {/* Search Bar & Category Chips */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search school name, code, district, tehsil..."
            className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl bg-white border border-[#CBD3DE] text-[14px] text-[#0F172A] shadow-sm focus:outline-none focus:border-[#0A3BA8]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(['All', 'EVS', 'FAS', 'NSP', 'PSRap'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                catFilter === cat
                  ? 'bg-[#0A3BA8] text-white border-[#0A3BA8]'
                  : 'bg-white text-[#475569] border-[#CBD3DE]'
              }`}
            >
              {cat}
            </button>
          ))}
          {districtOptions.length > 1 && (
            <select
              value={distFilter}
              onChange={(e) => setDistFilter(e.target.value)}
              aria-label="Filter by district"
              className="px-2.5 py-1.5 rounded-full text-[12px] font-medium bg-white text-[#334155] border border-[#CBD3DE] shrink-0"
            >
              <option value="All">All Districts</option>
              {districtOptions.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="text-[15px] font-bold text-[#0F172A] px-1">
        Total Schools: {filtered.length}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E6EC] px-5 py-10 text-center space-y-2">
          <SchoolIcon className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <div className="text-[14px] font-medium text-[#475569]">
            No submitted SIS verifications found.
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((asn) => {
            const sch = schoolMap.get(asn.schoolId);
            const code = sch?.completeCode || sch?.emisCode || '—';
            const schoolName = sch?.name || 'Unknown School';
            const addressText = sch?.address || schoolName;
            const submissionDate = formatYmd(asn.submittedAt || asn.scheduledDate);

            return (
              <button
                key={asn.id}
                type="button"
                onClick={() => onSelectAssignment(asn)}
                className="w-full bg-white rounded-2xl border border-[#E2E6EC]/80 shadow-[0_2px_10px_rgba(15,23,42,0.05)] px-5 py-4 text-left space-y-2.5 active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="text-[14px] font-bold text-[#0F172A] font-mono tabular-nums pl-7">
                  {code}
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <SchoolIcon className="w-5 h-5 text-[#D97706] shrink-0" />
                  <span className="text-[15px] font-semibold text-[#0F172A] truncate uppercase">
                    {schoolName}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-[#EF4444] shrink-0" />
                  <span className="text-[13px] text-[#64748B] truncate">
                    {addressText}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1.5">
                  <div className="min-w-0">
                    <div className="text-[12px] text-[#64748B]">District</div>
                    <div className="text-[13px] font-medium text-[#0F172A] truncate mt-0.5">
                      {sch?.district || '—'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] text-[#64748B]">Tehsil</div>
                    <div className="text-[13px] font-medium text-[#0F172A] truncate mt-0.5">
                      {sch?.tehsil || '—'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] text-[#64748B] truncate">Submission Date</div>
                    <div className="text-[13px] font-medium text-[#0F172A] tabular-nums mt-0.5">
                      {submissionDate}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =========================================================================
 * PHOTO ITEM LOADER (resolves IndexedDB / URL photos cleanly)
 * ========================================================================= */
function ResolvedCampusPhoto({ photo }: { photo: PhotoLog }) {
  const [url, setUrl] = useState<string | null>(photo.imageUrl || null);
  const [loading, setLoading] = useState(!photo.imageUrl && Boolean(photo.storageKey));

  useEffect(() => {
    let active = true;
    if (photo.imageUrl) {
      setUrl(photo.imageUrl);
      setLoading(false);
      return;
    }
    if (!photo.storageKey) {
      setLoading(false);
      return;
    }
    setLoading(true);
    resolvePhotoUrl(photo)
      .then((res) => {
        if (active) setUrl(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [photo]);

  if (loading) {
    return (
      <div className="w-full h-44 rounded-lg bg-[#F1F5F9] animate-pulse flex items-center justify-center text-[12px] text-[#64748B]">
        Loading photo...
      </div>
    );
  }
  if (!url) {
    return (
      <div className="w-full h-36 rounded-lg bg-[#F8FAFC] border border-dashed border-[#CBD5E1] flex flex-col items-center justify-center gap-1 text-[#64748B]">
        <Camera className="w-6 h-6 text-[#94A3B8]" />
        <span className="text-[12px]">Photo file unavailable offline</span>
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={photo.title || photo.category}
      className="w-full h-52 object-cover rounded-lg border border-[#E2E6EC]"
    />
  );
}

/* =========================================================================
 * SCREENSHOT 3, 4 & 5: SCHOOL DETAIL + CORRECTION + TRACK + 7-STEP VIEWER
 * ========================================================================= */
interface MobileSchoolDetailScreenProps {
  assignment: InspectionAssignment;
  school: School | null;
  photos: PhotoLog[];
  staff: StaffMember[];
  students: StudentRecord[];
  visits: MonitorVisit[];
  currentUserName: string;
  isAdmin?: boolean;
  onBack: () => void;
  onUpdateAssignment: (item: InspectionAssignment) => void;
  onOpenFullForm: (asn: InspectionAssignment) => void;
  onOpenSchoolDossier: (schoolId: string) => void;
  onNotify: (msg: string) => void;
}

const STEP_TITLES = [
  'School Status',
  'Teachers & Staff',
  'Students & SIS',
  'Infrastructure',
  'Books & Registers',
  'Fault Areas & Findings',
  'Current Campus Picture Upload',
] as const;

export function MobileSchoolDetailScreen({
  assignment,
  school,
  photos,
  staff,
  students,
  visits,
  currentUserName,
  isAdmin = false,
  onBack,
  onUpdateAssignment,
  onOpenFullForm,
  onOpenSchoolDossier,
  onNotify,
}: MobileSchoolDetailScreenProps) {
  const [mode, setMode] = useState<'detail' | 'stepper'>('detail');
  const [stepIndex, setStepIndex] = useState(0);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState(assignment.correctionReason || '');
  const [trackOpen, setTrackOpen] = useState(false);

  const schoolPhotos = useMemo(
    () =>
      photos
        .filter((p) => p.schoolId === assignment.schoolId)
        .sort((a, b) => b.captureDate.localeCompare(a.captureDate)),
    [photos, assignment.schoolId]
  );

  const schoolStaff = useMemo(
    () => staff.filter((s) => s.schoolId === assignment.schoolId),
    [staff, assignment.schoolId]
  );

  const schoolStudents = useMemo(
    () => students.filter((st) => st.schoolId === assignment.schoolId),
    [students, assignment.schoolId]
  );

  const linkedVisit = useMemo(
    () =>
      visits.find((v) => v.id === assignment.visitId) ||
      visits
        .filter((v) => v.schoolId === assignment.schoolId)
        .sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0] ||
      null,
    [visits, assignment.visitId, assignment.schoolId]
  );

  const attTotals = useMemo(
    () => (school ? getSchoolAttendanceTotals(school) : { totalClasses: 0, totalStudents: 0, presentStudents: 0 }),
    [school]
  );

  const code = school?.completeCode || school?.emisCode || '—';
  const schoolName = school?.name || 'Unknown School';
  const addressText = school?.address || schoolName;
  const displayDate = formatDmy(assignment.submittedAt || assignment.scheduledDate);

  const handleSubmitCorrection = () => {
    const trimmed = correctionReason.trim();
    if (!trimmed) {
      onNotify('Please enter a correction reason before submitting.');
      return;
    }
    const updated: InspectionAssignment = {
      ...assignment,
      correctionRequested: true,
      correctionStatus: 'Pending',
      correctionReason: trimmed,
      correctionRequestedAt: new Date().toISOString(),
      correctionRequestedBy: currentUserName,
      correctionDecidedAt: undefined,
      correctionDecidedBy: undefined,
      correctionDecisionNote: undefined,
      updatedAt: new Date().toISOString(),
    };
    onUpdateAssignment(updated);
    setCorrectionOpen(false);
    onNotify('Correction request sent to Administrator in real time.');
  };

  const renderStepItems = () => {
    const inf = school?.infrastructure;
    const util = school?.utilities;

    if (stepIndex === 0) {
      const statusDuring = assignment.schoolStatusDuringMonitoring || 'Open';
      const addressCheck =
        assignment.addressVerification || (school?.address ? 'Correct' : 'Incorrect');
      const remarks = assignment.notes || linkedVisit?.summaryNotes || school?.notes || schoolName;
      return [
        { num: 1, title: 'School Code', primary: code, answer: code },
        { num: 2, title: 'School Name', primary: schoolName.toUpperCase(), answer: schoolName.toUpperCase() },
        { num: 3, title: 'School Status - During Monitoring', answer: statusDuring },
        { num: 4, title: 'School Address', answer: addressCheck },
        { num: 5, title: 'Remarks', answer: remarks },
      ].map((row) => (
        <div key={row.num} className="py-4 border-b border-[#E2E6EC] last:border-b-0 flex gap-3">
          <span className="text-[14px] text-[#64748B] font-medium shrink-0 w-5">{row.num}.</span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[14px] text-[#64748B]">{row.title}</div>
            {row.primary && (
              <div className="text-[14px] font-medium text-[#0F172A] break-words">
                {row.primary}
              </div>
            )}
            <div className="text-[14px] font-semibold text-[#0F172A] break-words">
              Answer: {row.answer}
            </div>
          </div>
        </div>
      ));
    }

    if (stepIndex === 1) {
      const registered = assignment.teacherRegisteredCount ?? linkedVisit?.teacherRegisteredCount ?? schoolStaff.length;
      const present =
        assignment.teacherPresentCount ??
        linkedVisit?.teacherPresentCount ??
        schoolStaff.filter((s) => s.status === 'Present').length;
      const absent = Math.max(0, registered - present);
      return [
        { num: 1, title: 'Total Registered Teachers', answer: String(registered) },
        { num: 2, title: 'Teachers Present During Visit', answer: String(present) },
        { num: 3, title: 'Teachers Absent / On Leave', answer: String(absent) },
        { num: 4, title: 'CNIC Roster Records Uploaded', answer: String(schoolStaff.length) },
        { num: 5, title: 'Principal / Head Teacher', answer: school?.principalName || 'Not specified' },
        { num: 6, title: 'Contact Number', answer: school?.principalPhone || 'Not specified' },
      ].map((row) => (
        <div key={row.num} className="py-4 border-b border-[#E2E6EC] last:border-b-0 flex gap-3">
          <span className="text-[14px] text-[#64748B] font-medium shrink-0 w-5">{row.num}.</span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[14px] text-[#64748B]">{row.title}</div>
            <div className="text-[14px] font-semibold text-[#0F172A] break-words">
              Answer: {row.answer}
            </div>
          </div>
        </div>
      ));
    }

    if (stepIndex === 2) {
      const sisCount = assignment.sisReportedStudents ?? linkedVisit?.sisReportedStudents ?? attTotals.totalStudents;
      const headcount = assignment.physicalHeadcount ?? linkedVisit?.physicalHeadcount ?? attTotals.presentStudents;
      const ghost =
        assignment.ghostStudentsFound ??
        linkedVisit?.ghostStudentsFound ??
        Math.max(0, sisCount - headcount);
      const pct = sisCount > 0 ? `${Math.round((headcount / sisCount) * 100)}%` : '—';
      return [
        { num: 1, title: 'SIS Reported Students', answer: String(sisCount) },
        { num: 2, title: 'Physical Headcount Verified', answer: String(headcount) },
        { num: 3, title: 'Variance / Ghost Students Found', answer: String(ghost) },
        { num: 4, title: 'Physical Attendance Rate', answer: pct },
        { num: 5, title: 'Individual Student Profiles (B-Form)', answer: String(schoolStudents.length) },
        { num: 6, title: 'Active Classes', answer: String(attTotals.totalClasses) },
      ].map((row) => (
        <div key={row.num} className="py-4 border-b border-[#E2E6EC] last:border-b-0 flex gap-3">
          <span className="text-[14px] text-[#64748B] font-medium shrink-0 w-5">{row.num}.</span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[14px] text-[#64748B]">{row.title}</div>
            <div className="text-[14px] font-semibold text-[#0F172A] break-words">
              Answer: {row.answer}
            </div>
          </div>
        </div>
      ));
    }

    if (stepIndex === 3) {
      return [
        { num: 1, title: 'Total / Functional Classrooms', answer: `${school?.classrooms ?? 0} / ${school?.functionalClassrooms ?? 0}` },
        { num: 2, title: 'Boundary Wall Status', answer: inf?.boundaryWallStatus || (util?.boundaryWall ? 'Present' : 'Not recorded') },
        { num: 3, title: 'Building Condition', answer: inf?.buildingCondition || 'Not recorded' },
        { num: 4, title: 'Electricity & Drinking Water', answer: `${util?.electricity ? 'Electricity Yes' : 'Electricity No'} · ${util?.drinkingWater ? 'Water Yes' : 'Water No'}` },
        { num: 5, title: 'Functional Toilets', answer: util?.washrooms ? `Available (${inf?.functionalToilets ?? 0} / ${inf?.totalToilets ?? 0} functional)` : 'Not Available' },
        { num: 6, title: 'Cleanliness Status', answer: inf?.cleanlinessStatus || 'Satisfactory' },
      ].map((row) => (
        <div key={row.num} className="py-4 border-b border-[#E2E6EC] last:border-b-0 flex gap-3">
          <span className="text-[14px] text-[#64748B] font-medium shrink-0 w-5">{row.num}.</span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[14px] text-[#64748B]">{row.title}</div>
            <div className="text-[14px] font-semibold text-[#0F172A] break-words">
              Answer: {row.answer}
            </div>
          </div>
        </div>
      ));
    }

    if (stepIndex === 4) {
      return [
        { num: 1, title: 'Books Demand', answer: String(assignment.booksDemand ?? linkedVisit?.booksDemand ?? 0) },
        { num: 2, title: 'Books Received', answer: String(assignment.booksReceived ?? linkedVisit?.booksReceived ?? 0) },
        { num: 3, title: 'Books Distributed', answer: String(assignment.booksDistributed ?? linkedVisit?.booksDistributed ?? 0) },
        { num: 4, title: 'Books Deficit', answer: String(assignment.booksDeficit ?? linkedVisit?.booksDeficit ?? 0) },
        {
          num: 5,
          title: 'Teacher Attendance Register (Last Date)',
          answer: formatDmy(assignment.teacherRegisterLastDate || linkedVisit?.teacherRegisterLastDate || school?.teacherAttendanceRegisterDate),
        },
        {
          num: 6,
          title: 'PEF Visit Register (Last Date)',
          answer: formatDmy(assignment.visitRegisterLastDate || linkedVisit?.visitRegisterLastDate || school?.visitRegisterDate),
        },
      ].map((row) => (
        <div key={row.num} className="py-4 border-b border-[#E2E6EC] last:border-b-0 flex gap-3">
          <span className="text-[14px] text-[#64748B] font-medium shrink-0 w-5">{row.num}.</span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[14px] text-[#64748B]">{row.title}</div>
            <div className="text-[14px] font-semibold text-[#0F172A] break-words">
              Answer: {row.answer}
            </div>
          </div>
        </div>
      ));
    }

    if (stepIndex === 5) {
      const indicators = school?.indicators || [];
      return (
        <div className="divide-y divide-[#E2E6EC]">
          {[
            { num: 1, title: 'Assigned Activity / Visit Type', answer: assignment.visitType },
            { num: 2, title: 'Assigned Monitor (MEO)', answer: assignment.monitorName || 'Unassigned' },
            { num: 3, title: 'Approved Indicators', answer: String(assignment.approvedCount ?? linkedVisit?.approvedCount ?? indicators.filter((i) => i.status === 'Approved').length) },
            { num: 4, title: 'Maintenance Required', answer: String(assignment.maintenanceCount ?? linkedVisit?.maintenanceCount ?? indicators.filter((i) => i.status === 'Maintenance Required').length) },
            { num: 5, title: 'Rejected Indicators', answer: String(assignment.rejectedCount ?? linkedVisit?.rejectedCount ?? indicators.filter((i) => i.status === 'Rejected').length) },
            {
              num: 6,
              title: 'Fault Areas',
              answer:
                assignment.faultAreas ||
                (linkedVisit?.faultAreas?.length ? linkedVisit.faultAreas.join(', ') : 'None reported'),
            },
            {
              num: 7,
              title: 'Observation Notes',
              answer: assignment.notes || linkedVisit?.summaryNotes || 'No remarks recorded.',
            },
          ].map((row) => (
            <div key={row.num} className="py-4 flex gap-3">
              <span className="text-[14px] text-[#64748B] font-medium shrink-0 w-5">{row.num}.</span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-[14px] text-[#64748B]">{row.title}</div>
                <div className="text-[14px] font-semibold text-[#0F172A] break-words">
                  Answer: {row.answer}
                </div>
              </div>
            </div>
          ))}
          {indicators.length > 0 && (
            <div className="py-4 space-y-2.5">
              <div className="text-[13px] font-bold text-[#0F172A]">
                Assigned Monitoring Indicators ({indicators.length})
              </div>
              <div className="space-y-2">
                {indicators.map((ind) => (
                  <div
                    key={ind.id}
                    className="rounded-xl bg-[#F8FAFC] border border-[#E2E6EC] px-3 py-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[#0F172A] leading-snug">
                        {ind.label}
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        {ind.category}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        ind.status === 'Approved'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : ind.status === 'Rejected'
                          ? 'bg-[#FEE2E2] text-[#991B1B]'
                          : ind.status === 'Maintenance Required'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {ind.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    // Step 7: Current Campus Picture Upload (Screenshot 5)
    const prioritizedSlots: { label: string; category: string }[] = [
      { label: 'Main Gate (Take Picture)', category: 'Main Gate' },
      { label: 'Internal Building Condition (Take Picture)', category: 'Building' },
      { label: 'Boundary Wall (Take Picture)', category: 'Boundary Wall' },
      { label: 'Washroom (Take Picture)', category: 'Washroom' },
    ];
    const usedIds = new Set<string>();
    const items: { label: string; photo: PhotoLog | null }[] = prioritizedSlots.map((slot) => {
      const match = schoolPhotos.find((p) => p.category === slot.category && !usedIds.has(p.id)) || null;
      if (match) usedIds.add(match.id);
      return { label: slot.label, photo: match };
    });
    for (const extra of schoolPhotos) {
      if (!usedIds.has(extra.id)) {
        items.push({ label: `${extra.category} — ${extra.title || formatDmy(extra.captureDate)}`, photo: extra });
      }
    }

    return items.map((item, idx) => (
      <div key={`${item.label}-${idx}`} className="py-4 border-b border-[#E2E6EC] last:border-b-0 space-y-3">
        <div className="flex gap-2.5">
          <span className="text-[14px] text-[#64748B] font-medium shrink-0">{idx + 1}.</span>
          <div className="text-[14px] text-[#64748B]">{item.label}</div>
        </div>
        {item.photo ? (
          <div className="space-y-1.5">
            <ResolvedCampusPhoto photo={item.photo} />
            <div className="text-[11px] text-[#64748B] flex items-center justify-between gap-2">
              <span>{item.photo.title || item.photo.category}</span>
              <span className="tabular-nums">{formatDmy(item.photo.captureDate)}</span>
            </div>
          </div>
        ) : (
          <div className="w-full h-32 rounded-lg bg-[#F8FAFC] border border-dashed border-[#CBD5E1] flex flex-col items-center justify-center gap-1.5 text-[#64748B]">
            <Camera className="w-6 h-6 text-[#94A3B8]" />
            <span className="text-[12px]">No photo uploaded yet</span>
            {isAdmin && school && (
              <button
                type="button"
                onClick={() => onOpenSchoolDossier(school.id)}
                className="text-[12px] font-semibold text-[#0A3BA8] hover:underline cursor-pointer"
              >
                Open School Photos to Upload
              </button>
            )}
          </div>
        )}
      </div>
    ));
  };

  /* ---------------- STEPPER MODE (SCREENSHOTS 4 & 5) ---------------- */
  if (mode === 'stepper') {
    const isLast = stepIndex === STEP_TITLES.length - 1;
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-[#F1F5F9] flex flex-col">
        {/* Royal Blue Top Bar */}
        <div className="bg-[#0A3BA8] text-white px-4 py-3.5 flex items-center gap-3 sticky top-0 z-30 shadow-sm">
          <button
            type="button"
            onClick={() => setMode('detail')}
            className="inline-flex items-center gap-2 text-[17px] font-medium text-white cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>Back</span>
          </button>
        </div>

        {/* 7-Step Horizontal Progress Dots */}
        <div className="px-4 pt-4 pb-2 bg-[#F1F5F9]">
          <div className="flex items-center justify-between gap-0">
            {STEP_TITLES.map((title, idx) => {
              const completed = idx < stepIndex;
              const active = idx === stepIndex;
              return (
                <div key={title} className="flex items-center flex-1 last:flex-none">
                  <button
                    type="button"
                    onClick={() => setStepIndex(idx)}
                    aria-label={`Step ${idx + 1}: ${title}`}
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      completed
                        ? 'bg-[#15803D] text-white'
                        : active
                        ? 'border-2 border-[#15803D] bg-white'
                        : 'border-2 border-[#94A3B8] bg-white'
                    }`}
                  >
                    {completed && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    {active && <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" />}
                  </button>
                  {idx < STEP_TITLES.length - 1 && (
                    <div
                      className={`h-[2px] flex-1 mx-0.5 ${
                        idx < stepIndex ? 'bg-[#15803D]' : 'bg-[#CBD5E1]'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <h2 className="mt-3 text-[17px] font-bold text-[#0F172A]">
            {STEP_TITLES[stepIndex]}
          </h2>
        </div>

        {/* Step Content Card */}
        <div className="flex-1 px-4 pb-24 pt-1">
          <div className="bg-white rounded-2xl border border-[#E2E6EC]/80 shadow-[0_2px_10px_rgba(15,23,42,0.05)] px-4">
            {renderStepItems()}
          </div>
        </div>

        {/* Pinned Bottom PREVIOUS / NEXT (or DONE) Bar */}
        <div className="fixed bottom-14 lg:bottom-0 inset-x-0 z-20 bg-[#F1F5F9]/95 backdrop-blur border-t border-[#E2E6EC] px-4 py-3 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="min-h-[46px] rounded-xl bg-[#0A3BA8] text-white text-[14px] font-bold uppercase tracking-wider disabled:opacity-45 cursor-pointer"
          >
            PREVIOUS
          </button>
          <button
            type="button"
            onClick={() => {
              if (isLast) {
                setMode('detail');
              } else {
                setStepIndex((i) => Math.min(STEP_TITLES.length - 1, i + 1));
              }
            }}
            className="min-h-[46px] rounded-xl bg-[#0A3BA8] text-white text-[14px] font-bold uppercase tracking-wider cursor-pointer"
          >
            {isLast ? 'DONE' : 'NEXT'}
          </button>
        </div>
      </div>
    );
  }

  /* ---------------- DETAIL MODE (SCREENSHOT 3) ---------------- */
  const hasGps =
    school?.latitude !== null &&
    school?.latitude !== undefined &&
    school?.longitude !== null &&
    school?.longitude !== undefined;
  const gMapsUrl = hasGps
    ? `https://www.google.com/maps/search/?api=1&query=${school!.latitude},${school!.longitude}`
    : null;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F1F5F9] pb-8">
      {/* Royal Blue Top Bar with Back + Correction Request */}
      <div className="bg-[#0A3BA8] text-white px-4 py-3.5 flex items-center justify-between gap-3 sticky top-0 z-30 shadow-sm">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[17px] font-medium text-white cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCorrectionReason(assignment.correctionReason || '');
            setCorrectionOpen(true);
          }}
          className="px-4 py-2 rounded-xl bg-white text-[#0A3BA8] text-[13px] font-bold shadow-sm active:scale-[0.98] cursor-pointer whitespace-nowrap"
        >
          Correction Request
        </button>
      </div>

      {/* Summary Card + Buttons */}
      <div className="px-4 pt-4 space-y-4">
        <div className="bg-white rounded-2xl border border-[#E2E6EC]/80 shadow-[0_2px_10px_rgba(15,23,42,0.06)] px-5 py-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[14px] text-[#64748B] font-medium tabular-nums">
              School Number: {code}
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0A3BA8] text-[11px] font-bold whitespace-nowrap">
              {assignment.visitType}
            </span>
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <SchoolIcon className="w-5 h-5 text-[#D97706] shrink-0" />
            <span className="text-[17px] font-bold text-[#0F172A] truncate uppercase">
              {schoolName}
            </span>
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="w-4 h-4 text-[#EF4444] shrink-0" />
            <span className="text-[14px] text-[#64748B] truncate">{addressText}</span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2">
            <div className="min-w-0">
              <div className="text-[13px] text-[#64748B]">District</div>
              <div className="text-[14px] font-medium text-[#0F172A] truncate mt-0.5">
                {school?.district || '—'}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[13px] text-[#64748B]">Tehsil</div>
              <div className="text-[14px] font-medium text-[#0F172A] truncate mt-0.5">
                {school?.tehsil || '—'}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[13px] text-[#64748B]">Date</div>
              <div className="text-[14px] font-medium text-[#0F172A] tabular-nums mt-0.5">
                {displayDate}
              </div>
            </div>
          </div>
        </div>

        {assignment.correctionRequested && (
          <div className="bg-[#FFFBEB] border border-[#F59E0B]/40 rounded-xl px-4 py-3 flex items-start gap-2.5 text-[13px] text-[#92400E]">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-bold">Correction Request — Pending Admin Review</div>
              <div className="mt-0.5 break-words">{assignment.correctionReason}</div>
              {assignment.correctionRequestedAt && (
                <div className="text-[11px] opacity-80 mt-1">
                  Requested {formatDmy(assignment.correctionRequestedAt)} by {assignment.correctionRequestedBy || currentUserName}
                </div>
              )}
            </div>
          </div>
        )}

        {!assignment.correctionRequested && assignment.correctionStatus === 'Accepted' && (
          <div className="bg-[#ECFDF5] border border-[#059669]/40 rounded-xl px-4 py-3 flex items-start gap-2.5 text-[13px] text-[#065F46]">
            <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-bold">Correction Accepted — Ready to Edit</div>
              {assignment.correctionDecisionNote && (
                <div className="mt-0.5 break-words">{assignment.correctionDecisionNote}</div>
              )}
              <div className="text-[11px] opacity-85 mt-1">
                Approved by {assignment.correctionDecidedBy || 'Administrator'}
                {assignment.correctionDecidedAt ? ` on ${formatDmy(assignment.correctionDecidedAt)}` : ''}
              </div>
            </div>
          </div>
        )}

        {!assignment.correctionRequested && assignment.correctionStatus === 'Rejected' && (
          <div className="bg-[#FEF2F2] border border-[#DC2626]/40 rounded-xl px-4 py-3 flex items-start gap-2.5 text-[13px] text-[#991B1B]">
            <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-bold">Correction Request Rejected</div>
              {assignment.correctionDecisionNote && (
                <div className="mt-0.5 break-words">Admin remarks: {assignment.correctionDecisionNote}</div>
              )}
              <div className="text-[11px] opacity-85 mt-1">
                Reviewed by {assignment.correctionDecidedBy || 'Administrator'}
                {assignment.correctionDecidedAt ? ` on ${formatDmy(assignment.correctionDecidedAt)}` : ''}
              </div>
            </div>
          </div>
        )}

        {/* Primary Action Buttons */}
        <button
          type="button"
          onClick={() => {
            setStepIndex(0);
            setMode('stepper');
          }}
          className="w-full min-h-[50px] rounded-xl bg-[#0A3BA8] text-white text-[15px] font-bold shadow-sm active:scale-[0.99] transition-transform cursor-pointer"
        >
          View Inspection
        </button>

        <button
          type="button"
          onClick={() => setTrackOpen(true)}
          className="w-full min-h-[50px] rounded-xl bg-white border border-[#0A3BA8] text-[#0A3BA8] text-[15px] font-bold active:bg-[#EFF6FF] transition-colors cursor-pointer"
        >
          Track School
        </button>

        {assignment.status !== 'Submitted' && (
          <button
            type="button"
            onClick={() => onOpenFullForm(assignment)}
            className="w-full min-h-[46px] rounded-xl bg-[#EAF3F1] border border-[#0F5C4E]/35 text-[#0F5C4E] text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileEdit className="w-4 h-4" />
            {assignment.status === 'Draft' ? 'Continue / Submit Inspection' : 'Start / Submit Inspection'}
          </button>
        )}
      </div>

      {/* Correction Request Modal */}
      {correctionOpen && (
        <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-[#E2E6EC] shadow-xl overflow-hidden">
            <div className="bg-[#0A3BA8] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-[15px] font-bold">Correction Request</h3>
              <button
                type="button"
                onClick={() => setCorrectionOpen(false)}
                aria-label="Close"
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="text-[13px] text-[#475569]">
                Request correction for <strong className="text-[#0F172A]">{schoolName}</strong> ({code}):
              </div>
              <textarea
                rows={4}
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="Describe what needs correction (e.g. school address, student count, register date, or photo)..."
                className="w-full px-3 py-2.5 rounded-lg border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0A3BA8]"
              />
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCorrectionOpen(false)}
                  className="min-h-[40px] px-4 rounded-lg border border-[#CBD3DE] text-[13px] font-medium text-[#334155] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmitCorrection}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0A3BA8] text-white text-[13px] font-bold cursor-pointer"
                >
                  Submit Request
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Track School Modal */}
      {trackOpen && (
        <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-[#E2E6EC] shadow-xl overflow-hidden">
            <div className="bg-[#0A3BA8] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-[15px] font-bold inline-flex items-center gap-2">
                <Navigation className="w-4 h-4" />
                Track School
              </h3>
              <button
                type="button"
                onClick={() => setTrackOpen(false)}
                aria-label="Close"
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[13px]">
              <div>
                <div className="font-bold text-[#0F172A] text-[15px] uppercase">{schoolName}</div>
                <div className="text-[#64748B] mt-0.5">{addressText}</div>
              </div>
              <div className="grid grid-cols-2 gap-2 bg-[#F8FAFC] border border-[#E2E6EC] rounded-xl p-3 font-mono text-[12px]">
                <div>
                  <div className="text-[#64748B] font-sans text-[11px]">Latitude</div>
                  <div className="font-semibold text-[#0F172A] mt-0.5">
                    {hasGps ? school!.latitude : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B] font-sans text-[11px]">Longitude</div>
                  <div className="font-semibold text-[#0F172A] mt-0.5">
                    {hasGps ? school!.longitude : 'N/A'}
                  </div>
                </div>
              </div>
              <div className="space-y-2 pt-1">
                {gMapsUrl && (
                  <a
                    href={gMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] rounded-xl bg-[#0A3BA8] text-white font-bold inline-flex items-center justify-center gap-2"
                  >
                    <MapPin className="w-4 h-4" />
                    Open in Google Maps
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {isAdmin && school && (
                  <button
                    type="button"
                    onClick={() => {
                      setTrackOpen(false);
                      onOpenSchoolDossier(school.id);
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-[#0A3BA8] text-[#0A3BA8] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <SchoolIcon className="w-4 h-4" />
                    Open Complete School Profile
                  </button>
                )}
                {!gMapsUrl && (
                  <div className="text-[12px] text-[#B45309] bg-[#FFFBEB] border border-[#F59E0B]/30 rounded-lg px-3 py-2">
                    No GPS coordinates saved for this school yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
 * MOBILE CATEGORIZED SCHOOLS DIRECTORY (ALL 2,989+ PUNJAB & RYK SCHOOLS)
 * ========================================================================= */
interface MobileSchoolsDirectoryProps {
  schools: School[];
  initialCategory?: 'All' | SchoolCategory;
  onBack: () => void;
  onOpenSchool: (schoolId: string) => void;
}

const DIR_PAGE_SIZE = 30;

export function MobileSchoolsDirectory({
  schools,
  initialCategory = 'All',
  onBack,
  onOpenSchool,
}: MobileSchoolsDirectoryProps) {
  const [category, setCategory] = useState<'All' | SchoolCategory>(initialCategory);
  const [district, setDistrict] = useState('All');
  const [level, setLevel] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setCategory(initialCategory);
    setPage(1);
  }, [initialCategory]);

  const catCounts = useMemo(() => {
    const c: Record<string, number> = { All: schools.length, EVS: 0, FAS: 0, NSP: 0, PSRap: 0 };
    for (const s of schools) {
      c[s.category] = (c[s.category] || 0) + 1;
    }
    return c;
  }, [schools]);

  const districtOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of schools) {
      if (category !== 'All' && s.category !== category) continue;
      if (s.district) set.add(s.district);
    }
    return Array.from(set).sort();
  }, [schools, category]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schools.filter((s) => {
      if (category !== 'All' && s.category !== category) return false;
      if (district !== 'All' && s.district !== district) return false;
      if (level !== 'All' && s.level !== level) return false;
      if (!q) return true;
      return `${s.name} ${s.emisCode} ${s.completeCode} ${s.district} ${s.tehsil} ${s.address} ${s.principalName} ${s.principalPhone} ${s.category} ${s.unionCouncil}`
        .toLowerCase()
        .includes(q);
    });
  }, [schools, category, district, level, search]);

  useEffect(() => {
    setPage(1);
  }, [category, district, level, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / DIR_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * DIR_PAGE_SIZE, safePage * DIR_PAGE_SIZE),
    [filtered, safePage]
  );

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F1F5F9] pb-8">
      <div className="bg-[#0A3BA8] text-white px-4 py-3.5 flex items-center justify-between gap-2 sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to dashboard"
            className="w-9 h-9 rounded-lg hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 text-white" />
          </button>
          <div className="min-w-0">
            <div className="text-[16px] font-bold leading-tight truncate">
              {category === 'All' ? 'All PEF Schools' : `${category} Schools`}
            </div>
            <div className="text-[11px] text-white/80 font-mono tabular-nums">
              {filtered.length} matching school{filtered.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 pt-3 space-y-3">
        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, EMIS/code, district, tehsil, owner..."
            className="w-full min-h-[46px] pl-10 pr-9 py-2 rounded-xl bg-white border border-[#CBD3DE] text-[14px] text-[#0F172A] shadow-sm focus:outline-none focus:border-[#0A3BA8]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(['All', 'EVS', 'FAS', 'NSP', 'PSRap'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setDistrict('All');
              }}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#0A3BA8] text-white border-[#0A3BA8]'
                  : 'bg-white text-[#334155] border-[#CBD3DE]'
              }`}
            >
              {cat} ({catCounts[cat] || 0})
            </button>
          ))}
        </div>

        {/* District & Level Filters */}
        <div className="grid grid-cols-2 gap-2">
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            aria-label="Filter by district"
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white border border-[#CBD3DE] text-[13px] text-[#0F172A]"
          >
            <option value="All">All Districts ({districtOptions.length})</option>
            {districtOptions.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            aria-label="Filter by level"
            className="min-h-[40px] px-3 py-2 rounded-xl bg-white border border-[#CBD3DE] text-[13px] text-[#0F172A]"
          >
            <option value="All">All Levels</option>
            <option value="Primary">Primary</option>
            <option value="Middle">Middle</option>
            <option value="High">High</option>
            <option value="Higher Secondary">Higher Secondary</option>
          </select>
        </div>

        {/* School Cards */}
        {paged.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E2E6EC] px-5 py-10 text-center space-y-2">
            <SchoolIcon className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <div className="text-[14px] font-medium text-[#475569]">
              No schools match your search or category filter.
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {paged.map((sch) => (
              <button
                key={sch.id}
                type="button"
                onClick={() => onOpenSchool(sch.id)}
                className="w-full bg-white rounded-2xl border border-[#E2E6EC]/80 shadow-[0_2px_10px_rgba(15,23,42,0.05)] px-4 py-3.5 text-left space-y-2 active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-[#0F172A] font-mono tabular-nums truncate">
                    {sch.emisCode}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#0A3BA8] text-[10px] font-bold uppercase tracking-wide shrink-0">
                    {sch.category} · {sch.level}
                  </span>
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <SchoolIcon className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span className="text-[15px] font-semibold text-[#0F172A] truncate uppercase">
                    {sch.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
                  <span className="text-[12px] text-[#64748B] truncate">
                    {sch.address || `${sch.tehsil}, ${sch.district}`}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-[12px]">
                  <div className="min-w-0">
                    <div className="text-[#94A3B8] text-[11px]">District</div>
                    <div className="font-medium text-[#0F172A] truncate">{sch.district}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[#94A3B8] text-[11px]">Tehsil</div>
                    <div className="font-medium text-[#0F172A] truncate">{sch.tehsil}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[#94A3B8] text-[11px]">Status</div>
                    <div className={`font-semibold truncate ${sch.status === 'Critical' ? 'text-[#DC2626]' : 'text-[#15803D]'}`}>
                      {sch.status === 'Critical' ? 'Cancellation' : 'Active'}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[40px] px-4 rounded-xl bg-white border border-[#CBD3DE] text-[13px] font-semibold text-[#0F172A] disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="text-[12px] font-mono text-[#475569]">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[40px] px-4 rounded-xl bg-[#0A3BA8] text-white text-[13px] font-semibold disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export { todayIso };
