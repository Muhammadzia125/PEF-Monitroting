import { useMemo, useState } from 'react';
import { Download, Printer, ShieldCheck } from 'lucide-react';
import {
  getDistrictsForProvince,
  getProvincesFromDistricts,
  getTehsilsForDistrict,
} from '../data/pakistanGeo';
import { computeInfrastructureScore, VISIT_TYPES } from '../data/pefPolicies';
import { BrandEmblems } from './BrandEmblems';
import type {
  DistrictEntry,
  MonitorVisit,
  PhotoLog,
  School,
  SchoolCategory,
  StaffMember,
  VisitType,
} from '../types/mne';
import {
  exportCsv,
  formatDisplayDate,
  getIndicatorSummary,
  getSchoolAttendanceTotals,
  todayIso,
} from '../utils/storage';

interface EvaluationReportsViewProps {
  districts: DistrictEntry[];
  schools: School[];
  staff: StaffMember[];
  photos: PhotoLog[];
  visits: MonitorVisit[];
  adminName: string;
}

function getGrade(score: number): { label: string; color: string } {
  if (score >= 85) return { label: 'A — Exemplary', color: 'text-[#15803D]' };
  if (score >= 70) return { label: 'B — Satisfactory', color: 'text-[#0F5C4E]' };
  if (score >= 55) return { label: 'C — Needs Improvement', color: 'text-[#B45309]' };
  return { label: 'D — Non-Compliant', color: 'text-[#B91C1C]' };
}

export function EvaluationReportsView({
  districts,
  schools,
  staff,
  photos,
  visits,
  adminName,
}: EvaluationReportsViewProps) {
  const [provinceFilter, setProvinceFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [tehsilFilter, setTehsilFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | SchoolCategory>('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState<'All' | VisitType>('All');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>('ALL');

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

  const filteredSchools = useMemo(() => {
    return schools.filter((s) => {
      if (provinceFilter !== 'All' && (s.province || 'Punjab') !== provinceFilter) return false;
      if (districtFilter !== 'All' && s.district !== districtFilter) return false;
      if (tehsilFilter !== 'All' && s.tehsil !== tehsilFilter) return false;
      if (categoryFilter !== 'All' && s.category !== categoryFilter) return false;
      if (selectedSchoolId !== 'ALL' && s.id !== selectedSchoolId) return false;
      return true;
    });
  }, [schools, provinceFilter, districtFilter, tehsilFilter, categoryFilter, selectedSchoolId]);

  const schoolRows = useMemo(() => {
    return filteredSchools.map((s) => {
      const att = getSchoolAttendanceTotals(s);
      const ind = getIndicatorSummary(s);
      const infScore = computeInfrastructureScore(s.infrastructure);
      const sStaff = staff.filter((m) => m.schoolId === s.id);
      const sPhotos = photos.filter((p) => p.schoolId === s.id);
      const sVisits = visits.filter(
        (v) =>
          v.schoolId === s.id &&
          (visitTypeFilter === 'All' || v.visitType === visitTypeFilter)
      );
      const verifiedPhotos = sPhotos.filter((p) => p.verificationStatus === 'Verified').length;
      const indPct = ind.total > 0 ? Math.round((ind.approved / ind.total) * 100) : 0;
      const overallScore = Math.round(infScore * 0.35 + indPct * 0.45 + att.attendancePct * 0.2);
      const grade = getGrade(overallScore);

      const corePresent = [
        'Main Gate',
        'Building',
        'Boundary Wall',
        'Washroom',
      ].filter((cat) => sPhotos.some((p) => p.category === cat)).length;

      const teacherRegPic = sPhotos.find((p) => p.category === 'Teacher Attendance Register');
      const visitRegPic = sPhotos.find((p) => p.category === 'Visit Register');

      return {
        school: s,
        att,
        ind,
        infScore,
        indPct,
        overallScore,
        grade,
        staffCount: sStaff.length,
        cnicComplete: sStaff.filter((m) => (m.cnic || '').replace(/\D/g, '').length === 13).length,
        eventsCount: (s.events || []).length,
        photosCount: sPhotos.length,
        verifiedPhotos,
        corePresent,
        teacherRegLastDate: teacherRegPic?.registerDate || s.teacherAttendanceRegisterDate || '',
        visitRegLastDate: visitRegPic?.registerDate || s.visitRegisterDate || '',
        visitsCount: sVisits.length,
        latestVisit: [...sVisits].sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0] || null,
      };
    });
  }, [filteredSchools, staff, photos, visits, visitTypeFilter]);

  const totals = useMemo(() => {
    const count = schoolRows.length;
    if (count === 0) {
      return { avgScore: 0, avgInf: 0, avgAtt: 0, totalVisits: 0, totalEvents: 0 };
    }
    return {
      avgScore: Math.round(schoolRows.reduce((s, r) => s + r.overallScore, 0) / count),
      avgInf: Math.round(schoolRows.reduce((s, r) => s + r.infScore, 0) / count),
      avgAtt: Math.round(schoolRows.reduce((s, r) => s + r.att.attendancePct, 0) / count),
      totalVisits: schoolRows.reduce((s, r) => s + r.visitsCount, 0),
      totalEvents: schoolRows.reduce((s, r) => s + r.eventsCount, 0),
    };
  }, [schoolRows]);

  const handleExportEvaluationCsv = () => {
    exportCsv(
      'Monitoring_PEF_Evaluation_Report',
      [
        'Complete Code',
        'EMIS Code',
        'School Name',
        'Category',
        'Phase',
        'Province',
        'District',
        'Tehsil',
        'Students Present',
        'Total Enrollment',
        'Attendance %',
        'Infrastructure Score %',
        'Indicators Approved',
        'Indicators Total',
        'Overall Score %',
        'PEF Grade',
        'Staff Total',
        'CNIC Verified',
        'Events Logged',
        'Core Photos (/4)',
        'Teacher Reg Last Date',
        'Visit Reg Last Date',
        'Visits Logged',
      ],
      schoolRows.map((r) => [
        r.school.completeCode || r.school.emisCode,
        r.school.emisCode,
        r.school.name,
        r.school.category,
        r.school.phase,
        r.school.province || 'Punjab',
        r.school.district,
        r.school.tehsil,
        r.att.presentStudents,
        r.att.totalStudents,
        r.att.attendancePct,
        r.infScore,
        r.ind.approved,
        r.ind.total,
        r.overallScore,
        r.grade.label,
        r.staffCount,
        r.cnicComplete,
        r.eventsCount,
        r.corePresent,
        r.teacherRegLastDate,
        r.visitRegLastDate,
        r.visitsCount,
      ])
    );
  };

  const singleRow = selectedSchoolId !== 'ALL' && schoolRows.length === 1 ? schoolRows[0] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0F5C4E] mb-1">
            <ShieldCheck className="w-4 h-4" />
            Admin-Only Confidential Report Center
          </div>
          <div className="flex items-center gap-3 mb-2 mt-2">
            <BrandEmblems size="md" />
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0F5C4E]">
              Punjab Education Foundation (PEF) · DigimonPEF
            </div>
          </div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#0F172A]">
            PEF Evaluation Reports
          </h1>
          <p className="mt-1 text-[14px] text-[#4E5B6B]">
            Generate official Monitoring PEF (DigimonPEF) evaluation reports by Province, District, Tehsil, Program, or individual school. Restricted to Admin accounts only.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportEvaluationCsv}
            disabled={schoolRows.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF Report
          </button>
        </div>
      </div>

      {/* Filters (hidden in print) */}
      <div className="no-print bg-white border border-[#E2E6EC] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <select
          value={provinceFilter}
          onChange={(e) => {
            setProvinceFilter(e.target.value);
            setDistrictFilter('All');
            setTehsilFilter('All');
            setSelectedSchoolId('ALL');
          }}
          aria-label="Province"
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
            setSelectedSchoolId('ALL');
          }}
          aria-label="District"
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
          onChange={(e) => {
            setTehsilFilter(e.target.value);
            setSelectedSchoolId('ALL');
          }}
          disabled={districtFilter === 'All'}
          aria-label="Tehsil"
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
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | SchoolCategory)}
          aria-label="Category"
          className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
        >
          <option value="All">All Programs</option>
          <option value="FAS">FAS</option>
          <option value="EVS">EVS</option>
          <option value="NSP">NSP</option>
          <option value="PSRap">PSRap</option>
        </select>
        <select
          value={visitTypeFilter}
          onChange={(e) => setVisitTypeFilter(e.target.value as 'All' | VisitType)}
          aria-label="Visit Type"
          className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
        >
          <option value="All">All Visit Types</option>
          {VISIT_TYPES.map((vt) => (
            <option key={vt} value={vt}>
              {vt}
            </option>
          ))}
        </select>
        <select
          value={selectedSchoolId}
          onChange={(e) => setSelectedSchoolId(e.target.value)}
          aria-label="School"
          className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
        >
          <option value="ALL">All Matching Schools</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.completeCode || s.emisCode})
            </option>
          ))}
        </select>
      </div>

      {/* Printable Official Report Header */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E6EC] pb-4">
          <div>
            <div className="text-[12px] font-bold uppercase tracking-widest text-[#0F5C4E]">
              Monitoring PEF — Official Evaluation Report
            </div>
            <h2 className="text-[22px] font-bold text-[#0F172A] mt-1">
              {singleRow
                ? `${singleRow.school.name} (${singleRow.school.completeCode || singleRow.school.emisCode})`
                : `Consolidated Evaluation (${schoolRows.length} Partner Schools)`}
            </h2>
            <p className="text-[12px] text-[#64748B] mt-1">
              Scope: {provinceFilter} / {districtFilter} / {tehsilFilter} · Program: {categoryFilter} · Visit Type: {visitTypeFilter}
            </p>
          </div>
          <div className="text-left sm:text-right text-[12px] text-[#64748B]">
            <div>Generated Date: <strong className="font-mono text-[#0F172A]">{formatDisplayDate(todayIso())}</strong></div>
            <div>Authorized By: <strong className="text-[#0F172A]">{adminName}</strong></div>
            <div>Classification: <strong className="text-[#0F5C4E]">Admin Confidential</strong></div>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 py-1">
          <div className="border-l-2 border-[#0F5C4E] pl-3">
            <div className="text-[11px] text-[#64748B] uppercase tracking-wide">Overall Score</div>
            <div className="text-[24px] font-bold font-mono tabular-nums text-[#0F172A]">
              {totals.avgScore}%
            </div>
          </div>
          <div className="border-l-2 border-[#0F5C4E] pl-3">
            <div className="text-[11px] text-[#64748B] uppercase tracking-wide">Infrastructure</div>
            <div className="text-[24px] font-bold font-mono tabular-nums text-[#0F172A]">
              {totals.avgInf}%
            </div>
          </div>
          <div className="border-l-2 border-[#0F5C4E] pl-3">
            <div className="text-[11px] text-[#64748B] uppercase tracking-wide">Avg Attendance</div>
            <div className="text-[24px] font-bold font-mono tabular-nums text-[#0F172A]">
              {totals.avgAtt}%
            </div>
          </div>
          <div className="border-l-2 border-[#CBD3DE] pl-3">
            <div className="text-[11px] text-[#64748B] uppercase tracking-wide">Field Visits</div>
            <div className="text-[24px] font-bold font-mono tabular-nums text-[#0F172A]">
              {totals.totalVisits}
            </div>
          </div>
          <div className="border-l-2 border-[#CBD3DE] pl-3">
            <div className="text-[11px] text-[#64748B] uppercase tracking-wide">Events Logged</div>
            <div className="text-[24px] font-bold font-mono tabular-nums text-[#0F172A]">
              {totals.totalEvents}
            </div>
          </div>
        </div>

        {/* Consolidated Evaluation Table */}
        <div className="overflow-x-auto border border-[#E2E6EC] rounded-lg">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#FAFBFD] border-b border-[#E2E6EC] text-[12px] font-semibold text-[#4E5B6B]">
                <th className="py-3 px-4">School &amp; Complete Code</th>
                <th className="py-3 px-3">Location</th>
                <th className="py-3 px-3">Attendance</th>
                <th className="py-3 px-3">Infra.</th>
                <th className="py-3 px-3">Indicators</th>
                <th className="py-3 px-3">Staff / CNIC</th>
                <th className="py-3 px-3">Photos &amp; Reg.</th>
                <th className="py-3 px-3">Score &amp; Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF0F4]">
              {schoolRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#64748B]">
                    No schools match the selected evaluation filters.
                  </td>
                </tr>
              ) : (
                schoolRows.map((r) => (
                  <tr key={r.school.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0F172A]">{r.school.name}</div>
                      <div className="text-[11px] font-mono text-[#64748B]">
                        {r.school.completeCode || r.school.emisCode} ·{' '}
                        <span className="font-sans font-semibold text-[#0F5C4E]">
                          {r.school.category}
                        </span>{' '}
                        ({r.school.phase})
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[#4E5B6B]">
                      <div>{r.school.district}</div>
                      <div>{r.school.tehsil}, {r.school.province || 'Punjab'}</div>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[12px]">
                      <div>{r.att.attendancePct}%</div>
                      <div className="text-[#64748B]">
                        {r.att.presentStudents}/{r.att.totalStudents}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums font-semibold">
                      {r.infScore}%
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[12px]">
                      <div className="text-[#15803D]">{r.ind.approved}/{r.ind.total} OK</div>
                      {r.ind.maintenance + r.ind.rejected > 0 && (
                        <div className="text-[#B45309]">
                          {r.ind.maintenance} maint · {r.ind.rejected} rej
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[12px]">
                      {r.cnicComplete}/{r.staffCount} CNIC
                    </td>
                    <td className="py-3 px-3 text-[11px] text-[#4E5B6B]">
                      <div className="font-mono">{r.corePresent}/4 core · {r.photosCount} total</div>
                      <div className="font-mono">T-Reg: {r.teacherRegLastDate || '—'}</div>
                      <div className="font-mono">V-Reg: {r.visitRegLastDate || '—'}</div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-mono font-bold text-[14px] text-[#0F172A]">
                        {r.overallScore}%
                      </div>
                      <div className={`text-[11px] font-semibold ${r.grade.color}`}>
                        {r.grade.label}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Single School Detailed Policy Indicator Breakdown */}
        {singleRow && (
          <div className="space-y-4 pt-2 border-t border-[#E2E6EC]">
            <h3 className="text-[15px] font-semibold text-[#0F172A]">
              Detailed PEF Policy Indicator Matrix — {singleRow.school.name}
            </h3>
            <div className="divide-y divide-[#EEF0F4] border border-[#E2E6EC] rounded-lg">
              {singleRow.school.indicators.map((ind) => (
                <div key={ind.id} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]">
                  <div>
                    {ind.policyRef && (
                      <span className="font-mono text-[11px] text-[#64748B] mr-2">
                        {ind.policyRef}
                      </span>
                    )}
                    <span className="text-[#0F172A]">{ind.label}</span>
                    {(ind.faultArea || ind.remarks) && (
                      <div className="text-[12px] text-[#64748B]">
                        {ind.faultArea ? `${ind.faultArea} — ` : ''}
                        {ind.remarks}
                      </div>
                    )}
                  </div>
                  <span
                    className={`text-[12px] font-semibold whitespace-nowrap ${
                      ind.status === 'Approved'
                        ? 'text-[#15803D]'
                        : ind.status === 'Maintenance Required'
                        ? 'text-[#B45309]'
                        : ind.status === 'Rejected'
                        ? 'text-[#B91C1C]'
                        : 'text-[#64748B]'
                    }`}
                  >
                    {ind.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-[#E2E6EC] flex flex-wrap justify-between gap-4 text-[11px] text-[#64748B]">
          <span>Monitoring PEF — Punjab Education Foundation Policy Evaluation System</span>
          <span>Report restricted to Authorized Admin accounts only.</span>
        </div>
      </div>
    </div>
  );
}
