import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  getDistrictsForProvince,
  getProvincesFromDistricts,
  getTehsilsForDistrict,
} from '../data/pakistanGeo';
import { createVisitChecklist, VISIT_TYPES } from '../data/pefPolicies';
import type {
  ChecklistStatus,
  DistrictEntry,
  MonitorVisit,
  School,
  VisitChecklistItem,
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

interface MonitorVisitsViewProps {
  visits: MonitorVisit[];
  schools: School[];
  districts: DistrictEntry[];
  currentMonitorName: string;
  currentMonitorUsername: string;
  isAdmin?: boolean;
  onAddVisit: (visit: MonitorVisit) => void;
  onDeleteVisit: (visitId: string) => void;
  onOpenSchool: (schoolId: string) => void;
}

const CHECKLIST_STATUS_STYLE: Record<ChecklistStatus, string> = {
  Compliant: 'text-[#15803D]',
  'Needs Attention': 'text-[#B45309]',
  'Non-Compliant': 'text-[#B91C1C]',
  'N/A': 'text-[#64748B]',
};

export function MonitorVisitsView({
  visits,
  schools,
  districts,
  currentMonitorName,
  currentMonitorUsername,
  isAdmin = false,
  onAddVisit,
  onDeleteVisit,
  onOpenSchool,
}: MonitorVisitsViewProps) {
  const [search, setSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [tehsilFilter, setTehsilFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState<'All' | VisitType>('All');
  const [monitorFilter, setMonitorFilter] = useState('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Visit logging modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [schoolId, setSchoolId] = useState(schools[0]?.id || '');
  const [visitType, setVisitType] = useState<VisitType>('Functionality Visit');
  const [visitDate, setVisitDate] = useState(todayIso());
  const [visitTime, setVisitTime] = useState(currentTimeHhMm());
  const [purpose, setPurpose] = useState('');
  const [checklist, setChecklist] = useState<VisitChecklistItem[]>(() =>
    createVisitChecklist('Functionality Visit')
  );
  const [faultInput, setFaultInput] = useState('');
  const [summaryNotes, setSummaryNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [teacherRegisterLastDate, setTeacherRegisterLastDate] = useState(todayIso());
  const [visitRegisterLastDate, setVisitRegisterLastDate] = useState(todayIso());

  // Specific type fields
  const [sisReportedStudents, setSisReportedStudents] = useState('');
  const [physicalHeadcount, setPhysicalHeadcount] = useState('');
  const [ghostStudentsFound, setGhostStudentsFound] = useState('0');
  const [teacherRegisteredCount, setTeacherRegisteredCount] = useState('');
  const [teacherPresentCount, setTeacherPresentCount] = useState('');
  const [booksDemand, setBooksDemand] = useState('');
  const [booksReceived, setBooksReceived] = useState('');
  const [booksDistributed, setBooksDistributed] = useState('');
  const [inquiryRefNo, setInquiryRefNo] = useState('');
  const [inquirySubject, setInquirySubject] = useState('');
  const [inquirySeverity, setInquirySeverity] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Medium');
  const [inquiryRecommendation, setInquiryRecommendation] = useState('');
  const [witnessesInterviewed, setWitnessesInterviewed] = useState('');

  const schoolMap = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);
  const provinceOptions = useMemo(() => getProvincesFromDistricts(districts), [districts]);
  const districtOptions = useMemo(
    () => getDistrictsForProvince(districts, provinceFilter),
    [districts, provinceFilter]
  );
  const tehsilOptions = useMemo(
    () =>
      districtFilter === 'All'
        ? []
        : getTehsilsForDistrict(districts, districtFilter, provinceFilter),
    [districts, districtFilter, provinceFilter]
  );

  const monitorsList = useMemo(
    () => Array.from(new Set(visits.map((v) => v.monitorName).filter(Boolean))).sort(),
    [visits]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...visits]
      .sort((a, b) => `${b.visitDate} ${b.visitTime}`.localeCompare(`${a.visitDate} ${a.visitTime}`))
      .filter((v) => {
        const sch = schoolMap.get(v.schoolId);
        if (provinceFilter !== 'All' && (sch?.province || 'Punjab') !== provinceFilter) return false;
        if (districtFilter !== 'All' && sch?.district !== districtFilter) return false;
        if (tehsilFilter !== 'All' && sch?.tehsil !== tehsilFilter) return false;
        if (visitTypeFilter !== 'All' && v.visitType !== visitTypeFilter) return false;
        if (monitorFilter !== 'All' && v.monitorName !== monitorFilter) return false;
        if (!q) return true;
        return (
          v.monitorName.toLowerCase().includes(q) ||
          v.visitType.toLowerCase().includes(q) ||
          v.purpose.toLowerCase().includes(q) ||
          (v.inquiryRefNo || '').toLowerCase().includes(q) ||
          (v.inquirySubject || '').toLowerCase().includes(q) ||
          v.faultAreas.some((f) => f.toLowerCase().includes(q)) ||
          v.summaryNotes.toLowerCase().includes(q) ||
          (sch?.name || '').toLowerCase().includes(q) ||
          (sch?.completeCode || '').toLowerCase().includes(q) ||
          (sch?.emisCode || '').toLowerCase().includes(q)
        );
      });
  }, [visits, search, provinceFilter, districtFilter, tehsilFilter, visitTypeFilter, monitorFilter, schoolMap]);

  const handleOpenModal = (defaultType: VisitType = 'Functionality Visit') => {
    setSchoolId(schools[0]?.id || '');
    setVisitType(defaultType);
    setVisitDate(todayIso());
    setVisitTime(currentTimeHhMm());
    setPurpose('');
    setChecklist(createVisitChecklist(defaultType));
    setFaultInput('');
    setSummaryNotes('');
    setFollowUpDate('');
    setTeacherRegisterLastDate(todayIso());
    setVisitRegisterLastDate(todayIso());
    const sch = schools[0];
    setSisReportedStudents(sch ? String(getSchoolAttendanceTotals(sch).totalStudents) : '');
    setPhysicalHeadcount(sch ? String(getSchoolAttendanceTotals(sch).presentStudents) : '');
    setGhostStudentsFound('0');
    setTeacherRegisteredCount('');
    setTeacherPresentCount('');
    setBooksDemand('');
    setBooksReceived('');
    setBooksDistributed('');
    setInquiryRefNo('');
    setInquirySubject('');
    setInquirySeverity('Medium');
    setInquiryRecommendation('');
    setWitnessesInterviewed('');
    setModalOpen(true);
  };

  const handleVisitTypeChange = (nextType: VisitType) => {
    setVisitType(nextType);
    setChecklist(createVisitChecklist(nextType));
  };

  const handleSchoolChange = (nextSchoolId: string) => {
    setSchoolId(nextSchoolId);
    const sch = schoolMap.get(nextSchoolId);
    if (sch) {
      const att = getSchoolAttendanceTotals(sch);
      setSisReportedStudents(String(att.totalStudents));
      setPhysicalHeadcount(String(att.presentStudents));
      if (sch.teacherAttendanceRegisterDate) setTeacherRegisterLastDate(sch.teacherAttendanceRegisterDate);
      if (sch.visitRegisterDate) setVisitRegisterLastDate(sch.visitRegisterDate);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sch = schoolMap.get(schoolId);
    if (!sch) return;
    const indSum = getIndicatorSummary(sch);
    const att = getSchoolAttendanceTotals(sch);
    const faultAreas = faultInput
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean);

    const parsedDemand = Number(booksDemand) || 0;
    const parsedReceived = Number(booksReceived) || 0;
    const parsedDist = Number(booksDistributed) || 0;

    const visit: MonitorVisit = {
      id: generateId('vst'),
      schoolId: sch.id,
      monitorName: currentMonitorName || 'Field Monitor',
      monitorUsername: currentMonitorUsername || 'monitor',
      visitDate,
      visitTime,
      visitType,
      purpose: purpose.trim() || `${visitType} — ${sch.name}`,
      checklist,
      approvedCount:
        checklist.filter((c) => c.status === 'Compliant').length || indSum.approved,
      maintenanceCount:
        checklist.filter((c) => c.status === 'Needs Attention').length || indSum.maintenance,
      rejectedCount:
        checklist.filter((c) => c.status === 'Non-Compliant').length || indSum.rejected,
      faultAreas,
      totalClassesSnapshot: att.totalClasses,
      totalEnrollmentSnapshot: att.totalStudents,
      presentStudentsSnapshot: Number(physicalHeadcount) || att.presentStudents,
      sisReportedStudents:
        visitType === 'SIS Verification' || visitType === 'Functionality Visit'
          ? Number(sisReportedStudents) || att.totalStudents
          : undefined,
      physicalHeadcount:
        visitType === 'SIS Verification' || visitType === 'Functionality Visit'
          ? Number(physicalHeadcount) || att.presentStudents
          : undefined,
      ghostStudentsFound:
        visitType === 'SIS Verification' ? Math.max(0, Number(ghostStudentsFound) || 0) : undefined,
      teacherRegisteredCount:
        visitType === 'Functionality Visit' || visitType === 'SIS Verification'
          ? Number(teacherRegisteredCount) || undefined
          : undefined,
      teacherPresentCount:
        visitType === 'Functionality Visit' || visitType === 'SIS Verification'
          ? Number(teacherPresentCount) || undefined
          : undefined,
      booksDemand: visitType === 'Books Distribution Visit' ? parsedDemand : undefined,
      booksReceived: visitType === 'Books Distribution Visit' ? parsedReceived : undefined,
      booksDistributed: visitType === 'Books Distribution Visit' ? parsedDist : undefined,
      booksDeficit:
        visitType === 'Books Distribution Visit'
          ? Math.max(0, parsedDemand - parsedDist)
          : undefined,
      inquiryRefNo: visitType === 'Inquiry Visit' ? inquiryRefNo.trim() : undefined,
      inquirySubject: visitType === 'Inquiry Visit' ? inquirySubject.trim() : undefined,
      inquirySeverity: visitType === 'Inquiry Visit' ? inquirySeverity : undefined,
      inquiryRecommendation:
        visitType === 'Inquiry Visit' ? inquiryRecommendation.trim() : undefined,
      witnessesInterviewed:
        visitType === 'Inquiry Visit' ? witnessesInterviewed.trim() : undefined,
      teacherRegisterLastDate,
      visitRegisterLastDate,
      followUpDate: followUpDate || undefined,
      summaryNotes: summaryNotes.trim(),
      createdAt: new Date().toISOString(),
    };

    onAddVisit(visit);
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    if (!isAdmin) return;
    exportCsv(
      'Monitoring_PEF_Visits',
      ['Date', 'Time', 'Visit Type', 'Monitor', 'School Code', 'School Name', 'Province', 'District', 'Tehsil', 'Compliant', 'Needs Attention', 'Non-Compliant', 'Fault Areas', 'Teacher Reg Date', 'Visit Reg Date', 'Notes'],
      filtered.map((v) => {
        const sch = schoolMap.get(v.schoolId);
        return [
          v.visitDate,
          v.visitTime,
          v.visitType,
          v.monitorName,
          sch?.completeCode || sch?.emisCode || '',
          sch?.name || '',
          sch?.province || 'Punjab',
          sch?.district || '',
          sch?.tehsil || '',
          v.approvedCount,
          v.maintenanceCount,
          v.rejectedCount,
          v.faultAreas.join('; '),
          v.teacherRegisterLastDate || '',
          v.visitRegisterLastDate || '',
          v.summaryNotes,
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#0F172A]">
            Monitor Visits &amp; Field Forms
          </h1>
          <p className="mt-1 text-[14px] text-[#4E5B6B]">
            Conduct all 6 PEF visit types with policy-aligned checklists, register date checks, and fault tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export CSV (Admin)
            </button>
          )}
          <button
            type="button"
            onClick={() => handleOpenModal('Functionality Visit')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Log School Visit
          </button>
        </div>
      </div>

      {/* Quick Start Tiles for All 6 Visit Types */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {VISIT_TYPES.map((vt) => {
          const count = visits.filter((v) => v.visitType === vt).length;
          return (
            <button
              key={vt}
              type="button"
              onClick={() => handleOpenModal(vt)}
              className="text-left p-3 bg-white border border-[#E2E6EC] hover:border-[#0F5C4E] rounded-lg transition-colors cursor-pointer"
            >
              <div className="text-[12px] font-semibold text-[#0F172A] leading-snug">{vt}</div>
              <div className="mt-1 text-[11px] font-mono text-[#64748B]">{count} logged</div>
            </button>
          );
        })}
      </div>

      {/* Province / District / Tehsil / Visit Type / Monitor Filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by school, code, monitor name, visit type, inquiry ref, or fault word..."
            className="w-full pl-9 pr-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <select
            value={provinceFilter}
            onChange={(e) => {
              setProvinceFilter(e.target.value);
              setDistrictFilter('All');
              setTehsilFilter('All');
            }}
            aria-label="Filter by province"
            className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All Provinces</option>
            {provinceOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={districtFilter}
            onChange={(e) => {
              setDistrictFilter(e.target.value);
              setTehsilFilter('All');
            }}
            aria-label="Filter by district"
            className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All Districts</option>
            {districtOptions.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            value={tehsilFilter}
            onChange={(e) => setTehsilFilter(e.target.value)}
            disabled={districtFilter === 'All'}
            aria-label="Filter by tehsil"
            className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md disabled:bg-[#F6F7F9]"
          >
            <option value="All">All Tehsils</option>
            {tehsilOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={visitTypeFilter}
            onChange={(e) => setVisitTypeFilter(e.target.value as 'All' | VisitType)}
            aria-label="Filter by visit type"
            className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All 6 Visit Types</option>
            {VISIT_TYPES.map((vt) => (
              <option key={vt} value={vt}>
                {vt}
              </option>
            ))}
          </select>
          <select
            value={monitorFilter}
            onChange={(e) => setMonitorFilter(e.target.value)}
            aria-label="Filter by monitor"
            className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All Monitors</option>
            {monitorsList.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Visit Records List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-10 text-center text-[14px] text-[#64748B]">
            No monitor visits match your filters.
          </div>
        ) : (
          filtered.map((v) => {
            const sch = schoolMap.get(v.schoolId);
            const isExpanded = expandedId === v.id;
            const isConfirming = pendingDeleteId === v.id;
            return (
              <div key={v.id} className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12px] font-semibold uppercase tracking-wide text-[#0F5C4E]">
                        {v.visitType}
                      </span>
                      <span className="text-[#CBD3DE]">·</span>
                      <span className="font-mono text-[12px] text-[#4E5B6B]">
                        {formatDisplayDate(v.visitDate)} {v.visitTime}
                      </span>
                      <span className="text-[#CBD3DE]">·</span>
                      <span className="text-[12px] font-medium text-[#0F172A]">
                        Monitor: {v.monitorName}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {sch ? (
                        <button
                          type="button"
                          onClick={() => onOpenSchool(sch.id)}
                          className="text-[15px] font-semibold text-[#0F172A] hover:text-[#0F5C4E] hover:underline cursor-pointer text-left"
                        >
                          {sch.name}
                        </button>
                      ) : (
                        <span className="text-[15px] font-semibold text-[#64748B]">School removed</span>
                      )}
                      {sch && (
                        <span className="text-[12px] font-mono text-[#64748B]">
                          {sch.completeCode || sch.emisCode} · {sch.district}, {sch.tehsil}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[12px] tabular-nums">
                      <span className="text-[#15803D] font-medium">{v.approvedCount} Compliant</span>
                      <span className="text-[#B45309] font-medium">{v.maintenanceCount} Attention</span>
                      <span className="text-[#B91C1C] font-medium">{v.rejectedCount} Non-Compliant</span>
                      {v.faultAreas.length > 0 && (
                        <span className="text-[#991B1B]">
                          Faults: {v.faultAreas.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : v.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      {isExpanded ? 'Hide Details' : 'View Checklist'}
                    </button>
                    {isAdmin &&
                      (isConfirming ? (
                        <div className="flex items-center gap-2 text-[12px]">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteVisit(v.id);
                              setPendingDeleteId(null);
                            }}
                            className="font-medium text-[#B91C1C] cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="text-[#4E5B6B] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(v.id)}
                          aria-label="Delete visit"
                          className="p-2 rounded text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-[#EEF0F4] bg-[#FAFBFD] space-y-4 text-[13px]">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
                      <div>
                        <div className="text-[#64748B]">Attendance Snapshot</div>
                        <div className="font-mono font-semibold text-[#0F172A]">
                          {v.presentStudentsSnapshot} / {v.totalEnrollmentSnapshot} ({v.totalClassesSnapshot} classes)
                        </div>
                      </div>
                      <div>
                        <div className="text-[#64748B]">Teacher Reg. Last Date</div>
                        <div className="font-mono font-semibold text-[#0F172A]">
                          {formatDisplayDate(v.teacherRegisterLastDate || '')}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#64748B]">Visit Reg. Last Date</div>
                        <div className="font-mono font-semibold text-[#0F172A]">
                          {formatDisplayDate(v.visitRegisterLastDate || '')}
                        </div>
                      </div>
                      {v.followUpDate && (
                        <div>
                          <div className="text-[#64748B]">Follow-Up Target</div>
                          <div className="font-mono font-semibold text-[#B45309]">
                            {formatDisplayDate(v.followUpDate)}
                          </div>
                        </div>
                      )}
                    </div>

                    {v.visitType === 'Books Distribution Visit' && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded bg-white border border-[#E2E6EC] font-mono text-[12px]">
                        <div>Demand: <strong>{v.booksDemand ?? 0}</strong></div>
                        <div>Received: <strong>{v.booksReceived ?? 0}</strong></div>
                        <div>Distributed: <strong>{v.booksDistributed ?? 0}</strong></div>
                        <div className={v.booksDeficit ? 'text-[#B91C1C]' : 'text-[#15803D]'}>
                          Deficit: <strong>{v.booksDeficit ?? 0}</strong>
                        </div>
                      </div>
                    )}

                    {v.visitType === 'SIS Verification' && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded bg-white border border-[#E2E6EC] font-mono text-[12px]">
                        <div>SIS Reported: <strong>{v.sisReportedStudents ?? 0}</strong></div>
                        <div>Physical Count: <strong>{v.physicalHeadcount ?? 0}</strong></div>
                        <div className={(v.ghostStudentsFound || 0) > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}>
                          Ghost Found: <strong>{v.ghostStudentsFound ?? 0}</strong>
                        </div>
                        <div>
                          Teachers: <strong>{v.teacherPresentCount ?? '—'}/{v.teacherRegisteredCount ?? '—'}</strong>
                        </div>
                      </div>
                    )}

                    {v.visitType === 'Inquiry Visit' && (
                      <div className="p-3 rounded bg-white border border-[#E2E6EC] space-y-1 text-[12px]">
                        <div><strong>Ref No:</strong> <span className="font-mono">{v.inquiryRefNo || '—'}</span> · <strong>Severity:</strong> {v.inquirySeverity || '—'}</div>
                        <div><strong>Subject:</strong> {v.inquirySubject || '—'}</div>
                        {v.witnessesInterviewed && <div><strong>Witnesses:</strong> {v.witnessesInterviewed}</div>}
                        {v.inquiryRecommendation && <div><strong>Recommendation:</strong> {v.inquiryRecommendation}</div>}
                      </div>
                    )}

                    {v.checklist.length > 0 && (
                      <div className="divide-y divide-[#EEF0F4] border border-[#E2E6EC] rounded-md bg-white overflow-hidden">
                        {v.checklist.map((item) => (
                          <div key={item.id} className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-mono text-[11px] text-[#64748B] mr-2">
                                {item.policyRef}
                              </span>
                              <span className="text-[#0F172A]">{item.label}</span>
                              {item.remarks && (
                                <div className="text-[12px] text-[#64748B] mt-0.5">{item.remarks}</div>
                              )}
                            </div>
                            <span className={`text-[12px] font-semibold whitespace-nowrap ${CHECKLIST_STATUS_STYLE[item.status]}`}>
                              {item.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {v.summaryNotes && (
                      <div className="text-[13px] text-[#334155]">
                        <strong>Summary Notes:</strong> {v.summaryNotes}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Log Visit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4 overflow-y-auto">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-3xl bg-white rounded-lg border border-[#E2E6EC] shadow-xl max-h-[94vh] flex flex-col"
          >
            <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-[18px] font-semibold text-[#0F172A]">
                  Log PEF Monitor Visit
                </h2>
                <p className="text-[12px] text-[#64748B]">
                  Monitor: {currentMonitorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-5 py-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    School *
                  </label>
                  <select
                    required
                    value={schoolId}
                    onChange={(e) => handleSchoolChange(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
                  >
                    {schools.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.completeCode || s.emisCode} — {s.name} ({s.district})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Visit Type * (6 PEF Types)
                  </label>
                  <select
                    value={visitType}
                    onChange={(e) => handleVisitTypeChange(e.target.value as VisitType)}
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] font-semibold text-[#0F5C4E] border border-[#0F5C4E]/40 rounded-md bg-[#EAF3F1]"
                  >
                    {VISIT_TYPES.map((vt) => (
                      <option key={vt} value={vt}>
                        {vt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Visit Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Visit Time
                  </label>
                  <input
                    type="time"
                    value={visitTime}
                    onChange={(e) => setVisitTime(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Teacher Attendance Register Last Date
                  </label>
                  <input
                    type="date"
                    value={teacherRegisterLastDate}
                    onChange={(e) => setTeacherRegisterLastDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    PEF Visit Register Last Date
                  </label>
                  <input
                    type="date"
                    value={visitRegisterLastDate}
                    onChange={(e) => setVisitRegisterLastDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
                  />
                </div>
              </div>

              {/* Type-Specific Data Sections */}
              {(visitType === 'Functionality Visit' || visitType === 'SIS Verification') && (
                <div className="p-4 rounded-lg border border-[#E2E6EC] bg-[#FAFBFD] grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      SIS Reported
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={sisReportedStudents}
                      onChange={(e) => setSisReportedStudents(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Physical Count
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={physicalHeadcount}
                      onChange={(e) => setPhysicalHeadcount(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                  {visitType === 'SIS Verification' && (
                    <div>
                      <label className="block text-[11px] font-medium text-[#475569] mb-1">
                        Ghost Students
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={ghostStudentsFound}
                        onChange={(e) => setGhostStudentsFound(e.target.value)}
                        className="w-full min-h-[38px] px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Teachers Reg.
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={teacherRegisteredCount}
                      onChange={(e) => setTeacherRegisteredCount(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Teachers Present
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={teacherPresentCount}
                      onChange={(e) => setTeacherPresentCount(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                </div>
              )}

              {visitType === 'Books Distribution Visit' && (
                <div className="p-4 rounded-lg border border-[#E2E6EC] bg-[#FAFBFD] grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[#475569] mb-1">
                      Textbooks Demand
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={booksDemand}
                      onChange={(e) => setBooksDemand(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#475569] mb-1">
                      Books Received
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={booksReceived}
                      onChange={(e) => setBooksReceived(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#475569] mb-1">
                      Books Distributed
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={booksDistributed}
                      onChange={(e) => setBooksDistributed(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                </div>
              )}

              {visitType === 'Inquiry Visit' && (
                <div className="p-4 rounded-lg border border-[#E2E6EC] bg-[#FAFBFD] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#475569] mb-1">
                        Inquiry / Complaint Ref No.
                      </label>
                      <input
                        type="text"
                        value={inquiryRefNo}
                        onChange={(e) => setInquiryRefNo(e.target.value)}
                        placeholder="e.g. PEF-INQ-2026-041"
                        className="w-full min-h-[40px] px-3 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#475569] mb-1">
                        Severity Level
                      </label>
                      <select
                        value={inquirySeverity}
                        onChange={(e) =>
                          setInquirySeverity(e.target.value as 'Low' | 'Medium' | 'High' | 'Critical')
                        }
                        className="w-full min-h-[40px] px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[#475569] mb-1">
                      Inquiry Subject / Allegation
                    </label>
                    <input
                      type="text"
                      value={inquirySubject}
                      onChange={(e) => setInquirySubject(e.target.value)}
                      placeholder="Brief subject of inquiry"
                      className="w-full min-h-[40px] px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#475569] mb-1">
                        Witnesses Interviewed
                      </label>
                      <input
                        type="text"
                        value={witnessesInterviewed}
                        onChange={(e) => setWitnessesInterviewed(e.target.value)}
                        placeholder="Names / roles interviewed"
                        className="w-full min-h-[40px] px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#475569] mb-1">
                        Recommended Action
                      </label>
                      <input
                        type="text"
                        value={inquiryRecommendation}
                        onChange={(e) => setInquiryRecommendation(e.target.value)}
                        placeholder="Warning / Fine / Follow-up / Cleared"
                        className="w-full min-h-[40px] px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* PEF Policy Checklist */}
              <div className="space-y-2.5">
                <h3 className="text-[14px] font-semibold text-[#0F5C4E]">
                  {visitType} — PEF Policy Checklist
                </h3>
                <div className="border border-[#E2E6EC] rounded-lg divide-y divide-[#EEF0F4] overflow-hidden">
                  {checklist.map((item, idx) => (
                    <div key={item.id} className="p-3 bg-white space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="text-[13px] text-[#0F172A]">
                          <span className="font-mono text-[11px] text-[#64748B] mr-2">
                            {item.policyRef}
                          </span>
                          {item.label}
                        </div>
                        <select
                          value={item.status}
                          onChange={(e) =>
                            setChecklist((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? { ...row, status: e.target.value as ChecklistStatus }
                                  : row
                              )
                            )
                          }
                          className="min-h-[36px] px-2.5 py-1 text-[12px] font-medium border border-[#CBD3DE] rounded-md bg-white shrink-0"
                        >
                          <option value="Compliant">Compliant</option>
                          <option value="Needs Attention">Needs Attention</option>
                          <option value="Non-Compliant">Non-Compliant</option>
                          <option value="N/A">N/A</option>
                        </select>
                      </div>
                      {item.status !== 'Compliant' && item.status !== 'N/A' && (
                        <input
                          type="text"
                          value={item.remarks}
                          onChange={(e) =>
                            setChecklist((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, remarks: e.target.value } : row
                              )
                            )
                          }
                          placeholder="Add fault detail / corrective remark..."
                          className="w-full min-h-[36px] px-2.5 py-1 text-[12px] border border-[#CBD3DE] rounded-md"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Fault Areas (comma separated)
                  </label>
                  <input
                    type="text"
                    value={faultInput}
                    onChange={(e) => setFaultInput(e.target.value)}
                    placeholder="e.g. Boys Washroom, Water Cooler"
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#475569] mb-1">
                    Follow-Up Target Date
                  </label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">
                  Visit Summary &amp; Instructions
                </label>
                <textarea
                  rows={3}
                  value={summaryNotes}
                  onChange={(e) => setSummaryNotes(e.target.value)}
                  placeholder="Enter overall inspection findings, directions issued to school head, and next steps..."
                  className="w-full px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
                />
              </div>

              <div className="pt-3 border-t border-[#E2E6EC] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
                >
                  Save {visitType}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
