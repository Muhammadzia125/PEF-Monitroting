import { useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, MapPin, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  getDistrictsForProvince,
  getProvincesFromDistricts,
  getTehsilsForDistrict,
} from '../data/pakistanGeo';
import { computeInfrastructureScore } from '../data/pefPolicies';
import type {
  DistrictEntry,
  EvaluationStatus,
  PhotoLog,
  School,
  SchoolCategory,
  SchoolLevel,
  StaffMember,
} from '../types/mne';
import {
  buildMapsUrl,
  exportCsv,
  formatCoords,
  formatDisplayDate,
  getSchoolAttendanceTotals,
} from '../utils/storage';
import { EvaluationStatusText } from './StatusText';

interface SchoolsViewProps {
  schools: School[];
  districts?: DistrictEntry[];
  staff: StaffMember[];
  photos: PhotoLog[];
  canDelete?: boolean;
  isAdmin?: boolean;
  onOpenSchool: (schoolId: string) => void;
  onAddSchool: () => void;
  onEditSchool: (school: School) => void;
  onDeleteSchool: (schoolId: string) => void;
}

export function SchoolsView({
  schools,
  districts = [],
  staff,
  photos,
  canDelete = true,
  isAdmin = false,
  onOpenSchool,
  onAddSchool,
  onEditSchool,
  onDeleteSchool,
}: SchoolsViewProps) {
  const [search, setSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [tehsilFilter, setTehsilFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | SchoolCategory>('All');
  const [phaseFilter, setPhaseFilter] = useState('All');
  const [levelFilter, setLevelFilter] = useState<'All' | SchoolLevel>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | EvaluationStatus>('All');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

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

  const phases = useMemo(() => {
    const set = new Set<string>();
    for (const s of schools) if (s.phase) set.add(s.phase);
    return ['All', ...Array.from(set).sort()];
  }, [schools]);

  const staffCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of staff) map.set(m.schoolId, (map.get(m.schoolId) || 0) + 1);
    return map;
  }, [staff]);

  const photoCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of photos) map.set(p.schoolId, (map.get(p.schoolId) || 0) + 1);
    return map;
  }, [photos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schools.filter((s) => {
      if (provinceFilter !== 'All' && (s.province || 'Punjab') !== provinceFilter) return false;
      if (districtFilter !== 'All' && s.district !== districtFilter) return false;
      if (tehsilFilter !== 'All' && s.tehsil !== tehsilFilter) return false;
      if (categoryFilter !== 'All' && s.category !== categoryFilter) return false;
      if (phaseFilter !== 'All' && s.phase !== phaseFilter) return false;
      if (levelFilter !== 'All' && s.level !== levelFilter) return false;
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.completeCode || '').toLowerCase().includes(q) ||
        s.emisCode.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.phase || '').toLowerCase().includes(q) ||
        (s.province || '').toLowerCase().includes(q) ||
        s.district.toLowerCase().includes(q) ||
        s.tehsil.toLowerCase().includes(q) ||
        s.principalName.toLowerCase().includes(q)
      );
    });
  }, [schools, search, provinceFilter, districtFilter, tehsilFilter, categoryFilter, phaseFilter, levelFilter, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, provinceFilter, districtFilter, tehsilFilter, categoryFilter, phaseFilter, levelFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedSchools = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const handleExportCsv = () => {
    if (!isAdmin) return;
    exportCsv(
      'Monitoring_PEF_Schools',
      ['Complete Code', 'EMIS Code', 'School Name', 'Category', 'Phase', 'Level', 'Province', 'District', 'Tehsil', 'Principal', 'Phone', 'Total Students', 'Present', 'Attendance %', 'Infra Score %', 'Events', 'Last Inspection', 'Status'],
      filtered.map((s) => {
        const att = getSchoolAttendanceTotals(s);
        return [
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
          att.totalStudents,
          att.presentStudents,
          att.attendancePct,
          computeInfrastructureScore(s.infrastructure),
          (s.events || []).length,
          s.lastInspectionDate,
          s.status,
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#0F172A]">Schools Registry</h1>
          <p className="mt-1 text-[14px] text-[#4E5B6B]">
            PEF partner schools by Province, District, Tehsil, Complete Code, Program Category, and Phase.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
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
            onClick={onAddSchool}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Register School
          </button>
        </div>
      </div>

      {/* Search & Cascading Province -> District -> Tehsil + Program Filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by school name, complete code, EMIS, principal, district, or tehsil..."
            className="w-full pl-9 pr-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2">
          <select
            value={provinceFilter}
            onChange={(e) => {
              setProvinceFilter(e.target.value);
              setDistrictFilter('All');
              setTehsilFilter('All');
            }}
            aria-label="Province"
            className="px-2.5 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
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
            aria-label="District"
            className="px-2.5 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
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
            aria-label="Tehsil"
            className="px-2.5 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md disabled:bg-[#F6F7F9]"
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
            aria-label="Program Category"
            className="px-2.5 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All Categories</option>
            <option value="FAS">FAS</option>
            <option value="EVS">EVS</option>
            <option value="NSP">NSP</option>
            <option value="PSRap">PSRap</option>
          </select>
          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            aria-label="Phase"
            className="px-2.5 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            {phases.map((p) => (
              <option key={p} value={p}>
                {p === 'All' ? 'All Phases' : p}
              </option>
            ))}
          </select>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as 'All' | SchoolLevel)}
            aria-label="Level"
            className="px-2.5 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All Levels</option>
            <option value="Primary">Primary</option>
            <option value="Middle">Middle</option>
            <option value="High">High</option>
            <option value="Higher Secondary">Higher Secondary</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | EvaluationStatus)}
            aria-label="Status"
            className="px-2.5 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All Statuses</option>
            <option value="Satisfactory">Satisfactory</option>
            <option value="Needs Attention">Needs Attention</option>
            <option value="Critical">Critical</option>
          </select>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[14px]">
            <thead>
              <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                <th className="py-3 px-5">School &amp; Complete Code</th>
                <th className="py-3 px-4">Province / District / Tehsil</th>
                <th className="py-3 px-4">GPS</th>
                <th className="py-3 px-4">Infra / Events</th>
                <th className="py-3 px-4">Staff / Photos</th>
                <th className="py-3 px-4">Last Visit</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF0F4]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#64748B]">
                    No schools match your filters.
                  </td>
                </tr>
              ) : (
                pagedSchools.map((s) => {
                  const isConfirming = pendingDeleteId === s.id;
                  const infScore = computeInfrastructureScore(s.infrastructure);
                  return (
                    <tr key={s.id} className="hover:bg-[#F6F7F9]">
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => onOpenSchool(s.id)}
                          className="font-semibold text-[#0F5C4E] hover:underline text-left cursor-pointer"
                        >
                          {s.name}
                        </button>
                        <div className="text-[12px] font-mono text-[#64748B]">
                          {s.completeCode || s.emisCode} ·{' '}
                          <span className="font-sans font-semibold text-[#0F5C4E]">{s.category}</span> ·{' '}
                          <span className="font-sans">{s.phase}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[13px]">
                        <div className="text-[#0F172A]">{s.district}, {s.tehsil}</div>
                        <div className="text-[11px] text-[#64748B]">{s.province || 'Punjab'}</div>
                      </td>
                      <td className="py-3.5 px-4 text-[12px] font-mono whitespace-nowrap">
                        {s.latitude !== null && s.longitude !== null ? (
                          <a
                            href={buildMapsUrl(s.latitude, s.longitude)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#0F5C4E] hover:underline"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            {formatCoords(s.latitude, s.longitude)}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-[#64748B]">Not set</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[12px] font-mono whitespace-nowrap">
                        <div className="font-semibold text-[#0F172A]">Infra: {infScore}%</div>
                        <div className="text-[#64748B]">{(s.events || []).length} events</div>
                      </td>
                      <td className="py-3.5 px-4 text-[12px] font-mono whitespace-nowrap">
                        <div>{staffCounts.get(s.id) || 0} staff</div>
                        <div className="text-[#64748B]">{photoCounts.get(s.id) || 0} photos</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[12px] text-[#4E5B6B] whitespace-nowrap">
                        {formatDisplayDate(s.lastInspectionDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <EvaluationStatusText status={s.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-2 text-[12px]">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSchool(s.id);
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
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditSchool(s)}
                              aria-label={`Edit ${s.name}`}
                              className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(s.id)}
                                aria-label={`Delete ${s.name}`}
                                className="p-1.5 rounded text-[#4E5B6B] hover:text-[#B91C1C] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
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
        {filtered.length > PAGE_SIZE && (
          <div className="px-5 py-3 border-t border-[#E2E6EC] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-3 text-[13px]">
            <span className="text-[#4E5B6B] font-mono tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} schools
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[34px] px-3 py-1 rounded border border-[#CBD3DE] bg-white text-[#334155] font-medium hover:bg-[#F6F7F9] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <span className="font-mono tabular-nums text-[#0F172A] px-1">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[34px] px-3 py-1 rounded border border-[#CBD3DE] bg-white text-[#334155] font-medium hover:bg-[#F6F7F9] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
