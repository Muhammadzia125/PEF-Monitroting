import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Plus, Upload, UserPlus } from 'lucide-react';
import type { AppView, MonitorVisit, PhotoLog, School, StaffMember } from '../types/mne';
import { formatCoords, formatDisplayDate } from '../utils/storage';
import { EvaluationStatusText, IndicatorStatusText, PhotoImage } from './StatusText';

interface OverviewViewProps {
  schools: School[];
  staff: StaffMember[];
  photos: PhotoLog[];
  visits?: MonitorVisit[];
  isAdmin?: boolean;
  monitorCount?: number;
  pendingCorrectionCount?: number;
  onNavigate: (view: AppView) => void;
  onOpenSchool: (schoolId: string) => void;
  onOpenPhoto: (photoId: string) => void;
  onAddSchool: () => void;
  onAddPhoto: () => void;
  onCreateMonitorLogin?: () => void;
  onCreateSchoolLogin?: () => void;
}

export function OverviewView({
  schools,
  staff,
  photos,
  visits = [],
  isAdmin = false,
  monitorCount = 0,
  pendingCorrectionCount = 0,
  onNavigate,
  onOpenSchool,
  onOpenPhoto,
  onAddSchool,
  onAddPhoto,
  onCreateMonitorLogin,
  onCreateSchoolLogin,
}: OverviewViewProps) {
  const [districtFilter, setDistrictFilter] = useState<string>('All');

  const districts = useMemo(
    () => ['All', ...Array.from(new Set(schools.map((s) => s.district))).sort()],
    [schools]
  );

  const filteredSchools = useMemo(
    () => (districtFilter === 'All' ? schools : schools.filter((s) => s.district === districtFilter)),
    [schools, districtFilter]
  );

  const filteredSchoolIds = useMemo(() => new Set(filteredSchools.map((s) => s.id)), [filteredSchools]);
  const filteredStaff = useMemo(
    () => staff.filter((m) => filteredSchoolIds.has(m.schoolId)),
    [staff, filteredSchoolIds]
  );
  const filteredPhotos = useMemo(
    () =>
      photos
        .filter((p) => filteredSchoolIds.has(p.schoolId))
        .sort((a, b) => b.captureDate.localeCompare(a.captureDate)),
    [photos, filteredSchoolIds]
  );

  const totalEnrollment = useMemo(
    () =>
      filteredSchools.reduce((sum, s) => {
        if (s.classesData.length > 0) {
          return sum + s.classesData.reduce((cs, c) => cs + c.totalStudents, 0);
        }
        return sum + s.enrollment;
      }, 0),
    [filteredSchools]
  );
  const totalPresentStudents = useMemo(
    () =>
      filteredSchools.reduce(
        (sum, s) => sum + s.classesData.reduce((cs, c) => cs + c.presentStudents, 0),
        0
      ),
    [filteredSchools]
  );
  const totalClassesCount = useMemo(
    () => filteredSchools.reduce((sum, s) => sum + s.classesData.length, 0),
    [filteredSchools]
  );
  const studentAttendancePct =
    totalEnrollment > 0 ? Math.round((totalPresentStudents / totalEnrollment) * 100) : 0;

  const indicatorStats = useMemo(() => {
    let approved = 0;
    let maintenance = 0;
    let rejected = 0;
    let total = 0;
    for (const s of filteredSchools) {
      for (const ind of s.indicators) {
        total++;
        if (ind.status === 'Approved') approved++;
        else if (ind.status === 'Maintenance Required') maintenance++;
        else if (ind.status === 'Rejected') rejected++;
      }
    }
    return { approved, maintenance, rejected, total };
  }, [filteredSchools]);

  const filteredVisits = useMemo(
    () =>
      visits
        .filter((v) => filteredSchoolIds.has(v.schoolId))
        .sort((a, b) => `${b.visitDate} ${b.visitTime}`.localeCompare(`${a.visitDate} ${a.visitTime}`)),
    [visits, filteredSchoolIds]
  );

  const topFaults = useMemo(() => {
    const list: {
      schoolId: string;
      schoolName: string;
      indicatorLabel: string;
      faultArea: string;
      status: School['indicators'][number]['status'];
      updatedAt: string;
    }[] = [];
    for (const s of filteredSchools) {
      for (const ind of s.indicators) {
        if (ind.status === 'Maintenance Required' || ind.status === 'Rejected') {
          list.push({
            schoolId: s.id,
            schoolName: s.name,
            indicatorLabel: ind.label,
            faultArea: ind.faultArea || ind.category,
            status: ind.status,
            updatedAt: ind.updatedAt,
          });
        }
      }
    }
    return list.slice(0, 6);
  }, [filteredSchools]);

  const presentStaffCount = useMemo(
    () => filteredStaff.filter((m) => m.status === 'Present').length,
    [filteredStaff]
  );

  const statusCounts = useMemo(() => {
    const counts = { Satisfactory: 0, 'Needs Attention': 0, Critical: 0 };
    for (const s of filteredSchools) counts[s.status]++;
    return counts;
  }, [filteredSchools]);

  const schoolMap = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);

  const districtSummary = useMemo(() => {
    const map = new Map<string, { schools: number; enrollment: number; staff: number; photos: number }>();
    for (const s of schools) {
      const entry = map.get(s.district) || { schools: 0, enrollment: 0, staff: 0, photos: 0 };
      entry.schools++;
      entry.enrollment += s.enrollment;
      map.set(s.district, entry);
    }
    for (const m of staff) {
      const sch = schoolMap.get(m.schoolId);
      if (!sch) continue;
      const entry = map.get(sch.district);
      if (entry) entry.staff++;
    }
    for (const p of photos) {
      const sch = schoolMap.get(p.schoolId);
      if (!sch) continue;
      const entry = map.get(sch.district);
      if (entry) entry.photos++;
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [schools, staff, photos, schoolMap]);

  const followUpSchools = useMemo(
    () =>
      filteredSchools
        .filter((s) => s.status !== 'Satisfactory')
        .sort((a, b) => (a.status === 'Critical' ? -1 : b.status === 'Critical' ? 1 : 0)),
    [filteredSchools]
  );

  const totalForBar = Math.max(1, filteredSchools.length);
  const pinnedCount = filteredSchools.filter((s) => s.latitude !== null && s.longitude !== null).length;

  return (
    <div className="space-y-8">
      {/* Header row with district segmented filter */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-[#E2E6EC] pb-6">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-[#0F172A] leading-tight">
            Monitoring &amp; Evaluation Overview
          </h1>
          <p className="mt-1.5 text-[14px] text-[#4E5B6B]">
            Basic school records, GPS coordinates, staff rosters, and dated photographic inspections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF0F4] rounded-lg self-start lg:self-auto">
          {districts.map((dist) => (
            <button
              key={dist}
              type="button"
              onClick={() => setDistrictFilter(dist)}
              className={`px-3 py-1.5 text-[13px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                districtFilter === dist
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#4E5B6B] hover:text-[#0F172A]'
              }`}
            >
              {dist === 'All' ? 'All Districts' : dist}
            </button>
          ))}
        </div>
      </div>

      {/* Pending Correction Requests Live Alert (Admin Only) */}
      {isAdmin && pendingCorrectionCount > 0 && (
        <section className="bg-[#FFFBEB] border border-[#F59E0B]/50 rounded-lg px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-[#92400E]">
                {pendingCorrectionCount} Pending Correction{' '}
                {pendingCorrectionCount === 1 ? 'Request' : 'Requests'}
              </div>
              <div className="text-[12px] text-[#B45309]">
                Submitted by field monitors and waiting for your Accept or Reject decision.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('corrections')}
            className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#D97706] hover:bg-[#B45309] text-white text-[13px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Review Requests
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Admin Portal Quick Login Controls */}
      {isAdmin && (onCreateMonitorLogin || onCreateSchoolLogin) && (
        <section className="bg-white border border-[#E2E6EC] rounded-lg px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-[#0F172A]">
              Portal Login Controls
            </div>
            <div className="text-[12px] text-[#64748B] mt-0.5 tabular-nums">
              <strong className="text-[#0F172A] font-mono">{monitorCount}</strong> Monitor logins ·{' '}
              <strong className="text-[#0F172A] font-mono">{schools.length}</strong> School logins · Create, edit passwords, or delete anytime.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onCreateMonitorLogin && (
              <button
                type="button"
                onClick={onCreateMonitorLogin}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                Add Monitor Login
              </button>
            )}
            {onCreateSchoolLogin && (
              <button
                type="button"
                onClick={onCreateSchoolLogin}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#0F5C4E] bg-[#EAF3F1] text-[#0F5C4E] text-[13px] font-medium hover:bg-[#D7EBE6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add School Login
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 text-[13px] font-medium text-[#4E5B6B] hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
            >
              Manage All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6EC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EC]">
        <div className="p-5">
          <div className="text-[13px] text-[#4E5B6B]">Registered Schools</div>
          <div className="mt-2 text-[32px] font-semibold tracking-tight text-[#0F172A] font-mono tabular-nums leading-none">
            {filteredSchools.length}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] tabular-nums">
            {pinnedCount} with GPS coordinates
          </div>
        </div>
        <div className="p-5 border-l lg:border-l-0 border-[#E2E6EC]">
          <div className="text-[13px] text-[#4E5B6B]">Student Enrollment</div>
          <div className="mt-2 text-[32px] font-semibold tracking-tight text-[#0F172A] font-mono tabular-nums leading-none">
            {totalEnrollment.toLocaleString()}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] tabular-nums">
            {filteredSchools.reduce((sum, s) => sum + s.functionalClassrooms, 0)} functional classrooms
          </div>
        </div>
        <div className="p-5">
          <div className="text-[13px] text-[#4E5B6B]">Assigned Staff</div>
          <div className="mt-2 text-[32px] font-semibold tracking-tight text-[#0F172A] font-mono tabular-nums leading-none">
            {filteredStaff.length}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] tabular-nums">
            {presentStaffCount} present on active roster
          </div>
        </div>
        <div className="p-5 border-l lg:border-l-0 border-[#E2E6EC]">
          <div className="text-[13px] text-[#4E5B6B]">Dated Photo Logs</div>
          <div className="mt-2 text-[32px] font-semibold tracking-tight text-[#0F172A] font-mono tabular-nums leading-none">
            {filteredPhotos.length}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] tabular-nums">
            {filteredPhotos[0] ? `Latest ${formatDisplayDate(filteredPhotos[0].captureDate)}` : 'No photos logged'}
          </div>
        </div>
      </div>

      {/* Secondary Monitoring Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6EC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EC]">
        <div className="p-5">
          <div className="text-[13px] text-[#4E5B6B]">Present Students</div>
          <div className="mt-2 text-[28px] font-semibold tracking-tight text-[#0F5C4E] font-mono tabular-nums leading-none">
            {totalPresentStudents.toLocaleString()}
            <span className="ml-1.5 text-[14px] font-normal text-[#64748B]">
              ({studentAttendancePct}%)
            </span>
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] tabular-nums">
            Across {totalClassesCount} reported classes
          </div>
        </div>
        <div className="p-5 border-l lg:border-l-0 border-[#E2E6EC]">
          <div className="text-[13px] text-[#4E5B6B]">Indicators Approved</div>
          <div className="mt-2 text-[28px] font-semibold tracking-tight text-[#15803D] font-mono tabular-nums leading-none">
            {indicatorStats.approved}
            <span className="ml-1 text-[14px] font-normal text-[#64748B]">
              / {indicatorStats.total}
            </span>
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] tabular-nums">
            {indicatorStats.rejected} rejected indicators
          </div>
        </div>
        <div className="p-5">
          <div className="text-[13px] text-[#4E5B6B]">Maintenance Required</div>
          <div className="mt-2 text-[28px] font-semibold tracking-tight text-[#B45309] font-mono tabular-nums leading-none">
            {indicatorStats.maintenance}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] tabular-nums">
            Flagged faults needing action
          </div>
        </div>
        <div className="p-5 border-l lg:border-l-0 border-[#E2E6EC]">
          <div className="text-[13px] text-[#4E5B6B]">Monitor Visits</div>
          <div className="mt-2 text-[28px] font-semibold tracking-tight text-[#0F172A] font-mono tabular-nums leading-none">
            {filteredVisits.length}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] tabular-nums">
            {filteredVisits[0]
              ? `Latest ${formatDisplayDate(filteredVisits[0].visitDate)}`
              : 'No visits logged yet'}
          </div>
        </div>
      </div>

      {/* Compliance bar + District breakdown split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-[16px] font-semibold text-[#0F172A]">Evaluation Standing</h2>
              <span className="text-[12px] text-[#64748B] tabular-nums">
                {filteredSchools.length} total
              </span>
            </div>

            <div className="mt-5 flex h-2.5 w-full overflow-hidden rounded-full bg-[#EEF0F4]">
              {statusCounts.Satisfactory > 0 && (
                <div
                  className="bg-[#15803D] transition-all"
                  style={{ width: `${(statusCounts.Satisfactory / totalForBar) * 100}%` }}
                />
              )}
              {statusCounts['Needs Attention'] > 0 && (
                <div
                  className="bg-[#B45309] transition-all"
                  style={{ width: `${(statusCounts['Needs Attention'] / totalForBar) * 100}%` }}
                />
              )}
              {statusCounts.Critical > 0 && (
                <div
                  className="bg-[#B91C1C] transition-all"
                  style={{ width: `${(statusCounts.Critical / totalForBar) * 100}%` }}
                />
              )}
            </div>

            <div className="mt-6 divide-y divide-[#EEF0F4]">
              {(
                [
                  { label: 'Satisfactory', count: statusCounts.Satisfactory, color: 'text-[#15803D]', note: 'Core facilities and records verified' },
                  { label: 'Needs Attention', count: statusCounts['Needs Attention'], color: 'text-[#B45309]', note: 'Maintenance or follow-up pending' },
                  { label: 'Critical', count: statusCounts.Critical, color: 'text-[#B91C1C]', note: 'Urgent water, safety, or staff issue' },
                ] as const
              ).map((item) => (
                <div key={item.label} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className={`text-[14px] font-medium ${item.color}`}>{item.label}</div>
                    <div className="text-[12px] text-[#64748B] mt-0.5">{item.note}</div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono tabular-nums text-[16px] font-semibold text-[#0F172A]">
                      {item.count}
                    </span>
                    <span className="ml-1.5 text-[12px] text-[#64748B] tabular-nums">
                      ({Math.round((item.count / totalForBar) * 100)}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#EEF0F4] flex items-center gap-3">
            <button
              type="button"
              onClick={onAddSchool}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              Add School
            </button>
            <button
              type="button"
              onClick={onAddPhoto}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4" strokeWidth={1.75} />
              Log Photo
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">District Summary</h2>
            <button
              type="button"
              onClick={() => onNavigate('locations')}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F5C4E] hover:underline cursor-pointer whitespace-nowrap"
            >
              View Locations
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                  <th className="py-3 px-6">District</th>
                  <th className="py-3 px-4 text-right">Schools</th>
                  <th className="py-3 px-4 text-right">Enrollment</th>
                  <th className="py-3 px-4 text-right">Staff</th>
                  <th className="py-3 px-6 text-right">Photos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF0F4] text-[14px]">
                {districtSummary.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-[#64748B]">
                      No districts registered yet.
                    </td>
                  </tr>
                ) : (
                  districtSummary.map(([district, stats]) => (
                    <tr
                      key={district}
                      onClick={() => setDistrictFilter(districtFilter === district ? 'All' : district)}
                      className="hover:bg-[#F6F7F9] cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-6 font-medium text-[#0F172A]">{district}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0F172A]">
                        {stats.schools}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0F172A]">
                        {stats.enrollment.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0F172A]">
                        {stats.staff}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums text-[#0F172A]">
                        {stats.photos}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Dated Photo Evidence */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-semibold text-[#0F172A]">Recent Inspection Photos</h2>
            <p className="text-[13px] text-[#4E5B6B] mt-0.5">
              Latest timestamped visual evidence recorded during school visits.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('photos')}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F5C4E] hover:underline cursor-pointer whitespace-nowrap"
          >
            All Photos ({filteredPhotos.length})
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {filteredPhotos.length === 0 ? (
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-10 text-center">
            <p className="text-[14px] text-[#4E5B6B]">No inspection photos logged for this selection yet.</p>
            <button
              type="button"
              onClick={onAddPhoto}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload First Photo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredPhotos.slice(0, 4).map((photo) => {
              const sch = schoolMap.get(photo.schoolId);
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onOpenPhoto(photo.id)}
                  className="group text-left bg-white border border-[#E2E6EC] rounded-lg overflow-hidden hover:border-[#94A3B8] transition-colors cursor-pointer flex flex-col"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#EEF0F4]">
                    <PhotoImage
                      photo={photo}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-4 flex flex-col flex-1">
                    <div className="flex items-center gap-1.5 text-[12px] text-[#64748B] font-mono tabular-nums">
                      <span>{formatDisplayDate(photo.captureDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans truncate">{photo.category}</span>
                    </div>
                    <h3 className="mt-1.5 text-[14px] font-semibold text-[#0F172A] line-clamp-1">
                      {photo.title}
                    </h3>
                    <div className="mt-1 text-[13px] text-[#4E5B6B] truncate">
                      {sch?.name || 'Unknown School'}
                    </div>
                    <div className="mt-auto pt-3 flex items-center justify-between text-[12px]">
                      <EvaluationStatusText status={photo.evaluationRating} />
                      <span className="text-[#64748B] truncate max-w-[120px]">{photo.inspectorName}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Priority Follow-up Table */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">Schools Requiring Follow-Up</h2>
            <p className="text-[13px] text-[#4E5B6B] mt-0.5">
              Facilities flagged as Needs Attention or Critical during evaluation visits.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('schools')}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F5C4E] hover:underline cursor-pointer whitespace-nowrap"
          >
            Full Registry
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                <th className="py-3 px-6">School &amp; Code</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Last Visit</th>
                <th className="py-3 px-4">Standing</th>
                <th className="py-3 px-6">Observation Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF0F4] text-[14px]">
              {followUpSchools.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-6 text-center text-[#4E5B6B]">
                    All schools in this district selection are currently marked Satisfactory.
                  </td>
                </tr>
              ) : (
                followUpSchools.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => onOpenSchool(s.id)}
                    className="hover:bg-[#F6F7F9] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-6">
                      <div className="font-medium text-[#0F172A]">{s.name}</div>
                      <div className="text-[11px] font-mono tabular-nums text-[#0F172A]">
                        {s.completeCode || s.emisCode}
                      </div>
                      <div className="text-[12px] text-[#64748B]">
                        <span className="font-semibold text-[#0F5C4E]">{s.category}</span> · {s.phase} · {s.level}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-[13px] text-[#0F172A]">{s.district}</div>
                      <div className="text-[12px] font-mono tabular-nums text-[#64748B]">
                        {formatCoords(s.latitude, s.longitude)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-[#0F172A] whitespace-nowrap">
                      {formatDisplayDate(s.lastInspectionDate)}
                    </td>
                    <td className="py-3.5 px-4">
                      <EvaluationStatusText status={s.status} />
                    </td>
                    <td className="py-3.5 px-6 text-[13px] text-[#4E5B6B] max-w-md truncate">
                      {s.notes || 'Pending review'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent Monitor Visits & Active Fault Places */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">Recent Monitor Visits</h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                Who visited which school, date, and indicator summary.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('visits')}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F5C4E] hover:underline cursor-pointer whitespace-nowrap"
            >
              Visits &amp; Faults
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-4">Monitor</th>
                  <th className="py-3 px-4">School</th>
                  <th className="py-3 px-6 text-right">Ok / Maint</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF0F4] text-[13px]">
                {filteredVisits.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-6 text-center text-[#64748B]">
                      No monitor visits logged yet.
                    </td>
                  </tr>
                ) : (
                  filteredVisits.slice(0, 5).map((v) => {
                    const sch = schoolMap.get(v.schoolId);
                    return (
                      <tr
                        key={v.id}
                        onClick={() => sch && onOpenSchool(sch.id)}
                        className="hover:bg-[#F6F7F9] cursor-pointer"
                      >
                        <td className="py-3 px-6 font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                          {formatDisplayDate(v.visitDate)}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                          {v.monitorName}
                        </td>
                        <td className="py-3 px-4 max-w-[240px]">
                          <div className="text-[#0F172A] font-medium truncate">
                            {sch?.name || 'Unknown School'}
                          </div>
                          {sch && (
                            <div className="text-[11px] font-mono tabular-nums text-[#64748B] truncate">
                              {sch.completeCode || sch.emisCode} ·{' '}
                              <span className="font-sans font-semibold text-[#0F5C4E]">{sch.category}</span> ·{' '}
                              <span className="font-sans">{sch.phase}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-6 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="text-[#15803D]">{v.approvedCount}</span>
                          <span className="mx-1 text-[#CBD3DE]">/</span>
                          <span className="text-[#B45309]">{v.maintenanceCount}</span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">Active Fault Places</h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                Current maintenance &amp; rejected areas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('visits')}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F5C4E] hover:underline cursor-pointer whitespace-nowrap"
            >
              Filter Words
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-[#EEF0F4]">
            {topFaults.length === 0 ? (
              <div className="py-8 px-6 text-center text-[13px] text-[#64748B]">
                No active maintenance or rejected indicators.
              </div>
            ) : (
              topFaults.map((f, idx) => (
                <button
                  key={`${f.schoolId}-${idx}`}
                  type="button"
                  onClick={() => onOpenSchool(f.schoolId)}
                  className="w-full px-6 py-3.5 text-left hover:bg-[#F6F7F9] transition-colors cursor-pointer flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[#0F172A] truncate">
                      {f.faultArea} · {f.indicatorLabel}
                    </div>
                    <div className="text-[12px] text-[#64748B] truncate mt-0.5">
                      {f.schoolName}
                    </div>
                  </div>
                  <IndicatorStatusText status={f.status} />
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
