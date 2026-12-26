import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { getDistrictsForProvince, getProvincesFromDistricts, getTehsilsForDistrict } from '../data/pakistanGeo';
import type { AttendanceStatus, DistrictEntry, School, StaffDesignation, StaffMember } from '../types/mne';
import { exportCsv, formatDisplayDate } from '../utils/storage';
import { AttendanceStatusText } from './StatusText';

interface StaffViewProps {
  staff: StaffMember[];
  schools: School[];
  districts?: DistrictEntry[];
  isAdmin?: boolean;
  onAddStaff: () => void;
  onEditStaff: (member: StaffMember) => void;
  onDeleteStaff: (staffId: string) => void;
  onOpenSchool: (schoolId: string) => void;
}

const DESIGNATIONS: StaffDesignation[] = [
  'Principal / Head Teacher',
  'Senior Teacher',
  'Subject Specialist',
  'Elementary Teacher',
  'Primary Teacher',
  'Lab Assistant',
  'Admin Officer',
  'Support Staff / Chowkidar',
];

export function StaffView({
  staff,
  schools,
  districts = [],
  isAdmin = false,
  onAddStaff,
  onEditStaff,
  onDeleteStaff,
  onOpenSchool,
}: StaffViewProps) {
  const [search, setSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [tehsilFilter, setTehsilFilter] = useState('All');
  const [schoolFilter, setSchoolFilter] = useState('All');
  const [designationFilter, setDesignationFilter] = useState<'All' | StaffDesignation>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AttendanceStatus>('All');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((m) => {
      const sch = schoolMap.get(m.schoolId);
      if (provinceFilter !== 'All' && (sch?.province || 'Punjab') !== provinceFilter) return false;
      if (districtFilter !== 'All' && sch?.district !== districtFilter) return false;
      if (tehsilFilter !== 'All' && sch?.tehsil !== tehsilFilter) return false;
      if (schoolFilter !== 'All' && m.schoolId !== schoolFilter) return false;
      if (designationFilter !== 'All' && m.designation !== designationFilter) return false;
      if (statusFilter !== 'All' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        (m.cnic || '').toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        m.employeeCode.toLowerCase().includes(q) ||
        m.designation.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.qualification.toLowerCase().includes(q) ||
        (sch?.name || '').toLowerCase().includes(q) ||
        (sch?.completeCode || '').toLowerCase().includes(q) ||
        (sch?.emisCode || '').toLowerCase().includes(q)
      );
    });
  }, [
    staff,
    schoolFilter,
    provinceFilter,
    districtFilter,
    tehsilFilter,
    designationFilter,
    statusFilter,
    search,
    schoolMap,
  ]);

  const counts = useMemo(() => {
    const c = { Present: 0, 'On Leave': 0, Transferred: 0, Vacant: 0 };
    for (const m of filtered) c[m.status]++;
    return c;
  }, [filtered]);

  const handleExportStaff = () => {
    if (!isAdmin) return;
    exportCsv(
      'Monitoring_PEF_Staff_CNIC_Roster',
      ['Employee Code', 'Full Name', 'CNIC', 'Phone', 'Email', 'Designation', 'Subject', 'Qualification', 'School Code', 'School Name', 'Province', 'District', 'Tehsil', 'Joining Date', 'Status'],
      filtered.map((m) => {
        const sch = schoolMap.get(m.schoolId);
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
          sch?.province || 'Punjab',
          sch?.district || '',
          sch?.tehsil || '',
          m.joiningDate,
          m.status,
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#0F172A]">
            Staff Directory (CNIC &amp; Contacts)
          </h1>
          <p className="mt-1 text-[14px] text-[#4E5B6B]">
            Complete teacher and staff roster with CNIC numbers, contact details, qualifications, and attendance standing.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={handleExportStaff}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} />
              Export CSV (Admin)
            </button>
          )}
          <button
            type="button"
            onClick={onAddStaff}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            Add Staff
          </button>
        </div>
      </div>

      {/* Filters including Province -> District -> Tehsil */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, CNIC, phone, employee code, subject, or school..."
            className="w-full pl-9 pr-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md text-[#0F172A]"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {districts.length > 0 && (
            <>
              <select
                value={provinceFilter}
                onChange={(e) => {
                  setProvinceFilter(e.target.value);
                  setDistrictFilter('All');
                  setTehsilFilter('All');
                }}
                aria-label="Filter by province"
                className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md text-[#0F172A]"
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
                className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md text-[#0F172A]"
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
                className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md text-[#0F172A] disabled:bg-[#F6F7F9]"
              >
                <option value="All">All Tehsils</option>
                {tehsilOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </>
          )}
          <select
            value={schoolFilter}
            onChange={(e) => setSchoolFilter(e.target.value)}
            aria-label="Filter by school"
            className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md text-[#0F172A]"
          >
            <option value="All">All Schools</option>
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={designationFilter}
            onChange={(e) => setDesignationFilter(e.target.value as 'All' | StaffDesignation)}
            aria-label="Filter by designation"
            className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md text-[#0F172A]"
          >
            <option value="All">All Designations</option>
            {DESIGNATIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | AttendanceStatus)}
            aria-label="Filter by attendance status"
            className="px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md text-[#0F172A]"
          >
            <option value="All">All Statuses</option>
            <option value="Present">Present</option>
            <option value="On Leave">On Leave</option>
            <option value="Transferred">Transferred</option>
            <option value="Vacant">Vacant</option>
          </select>
        </div>
      </div>

      {/* Inline summary */}
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#4E5B6B] tabular-nums">
        <span>{filtered.length} staff records</span>
        <span>·</span>
        <span className="text-[#15803D]">{counts.Present} present</span>
        <span>·</span>
        <span className="text-[#B45309]">{counts['On Leave']} on leave</span>
        <span>·</span>
        <span>{counts.Transferred} transferred</span>
        <span>·</span>
        <span className="text-[#B91C1C]">{counts.Vacant} vacant</span>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-8 text-center text-[14px] text-[#64748B]">
            No staff records match your filters.
          </div>
        ) : (
          filtered.map((m) => {
            const sch = schoolMap.get(m.schoolId);
            const isConfirming = pendingDeleteId === m.id;
            return (
              <div key={m.id} className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[15px] font-semibold text-[#0F172A]">{m.fullName}</div>
                    <div className="text-[12px] font-mono text-[#0F172A]">
                      CNIC: {m.cnic || 'Not recorded'}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      {m.designation} · <span className="font-mono">{m.employeeCode}</span>
                    </div>
                  </div>
                  <AttendanceStatusText status={m.status} />
                </div>
                {sch && (
                  <button
                    type="button"
                    onClick={() => onOpenSchool(sch.id)}
                    className="text-[13px] font-medium text-[#0F5C4E] hover:underline block text-left"
                  >
                    {sch.name} ({sch.completeCode || sch.emisCode})
                  </button>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EEF0F4] text-[13px]">
                  {m.phone ? (
                    <a href={`tel:${m.phone}`} className="font-mono text-[#0F5C4E] underline">
                      {m.phone}
                    </a>
                  ) : (
                    <span className="text-[#64748B]">No phone</span>
                  )}
                  {isConfirming ? (
                    <div className="flex items-center gap-3 text-[12px]">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteStaff(m.id);
                          setPendingDeleteId(null);
                        }}
                        className="font-medium text-[#B91C1C]"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="text-[#4E5B6B]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditStaff(m)}
                        aria-label={`Edit ${m.fullName}`}
                        className="p-2 rounded text-[#4E5B6B] hover:bg-[#EEF0F4]"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(m.id)}
                        aria-label={`Delete ${m.fullName}`}
                        className="p-2 rounded text-[#4E5B6B] hover:text-[#B91C1C]"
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
                <th className="py-3 px-5">Staff Name &amp; Code</th>
                <th className="py-3 px-4">CNIC Number</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Assigned School</th>
                <th className="py-3 px-4">Designation / Qual.</th>
                <th className="py-3 px-4">Joining Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF0F4] text-[14px]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center text-[#64748B]">
                    No staff records match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const sch = schoolMap.get(m.schoolId);
                  const isConfirming = pendingDeleteId === m.id;
                  return (
                    <tr key={m.id} className="hover:bg-[#F6F7F9] transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-[#0F172A]">{m.fullName}</div>
                        <div className="text-[12px] font-mono text-[#64748B]">
                          {m.employeeCode}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-[#0F172A] whitespace-nowrap">
                        {m.cnic || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-[13px] font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                          {m.phone || '—'}
                        </div>
                        {m.email && (
                          <div className="text-[11px] text-[#64748B] truncate max-w-[160px]">
                            {m.email}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {sch ? (
                          <button
                            type="button"
                            onClick={() => onOpenSchool(sch.id)}
                            className="text-[13px] font-medium text-[#0F5C4E] hover:underline text-left cursor-pointer"
                          >
                            {sch.name}
                          </button>
                        ) : (
                          <span className="text-[13px] text-[#64748B]">Unassigned</span>
                        )}
                        {sch && (
                          <div className="text-[11px] font-mono text-[#64748B]">
                            {sch.completeCode || sch.emisCode} ·{' '}
                            <span className="font-sans">{sch.district}, {sch.tehsil}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-[13px] text-[#0F172A]">{m.designation}</div>
                        <div className="text-[12px] text-[#64748B]">
                          {m.qualification || '—'} {m.subject ? `· ${m.subject}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-[#4E5B6B] whitespace-nowrap">
                        {formatDisplayDate(m.joiningDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <AttendanceStatusText status={m.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-2 text-[12px]">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteStaff(m.id);
                                setPendingDeleteId(null);
                              }}
                              className="font-medium text-[#B91C1C] hover:underline cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              className="text-[#4E5B6B] hover:underline cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditStaff(m)}
                              aria-label={`Edit ${m.fullName}`}
                              className="p-1.5 rounded text-[#4E5B6B] hover:text-[#0F172A] hover:bg-[#EEF0F4] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(m.id)}
                              aria-label={`Delete ${m.fullName}`}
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
    </div>
  );
}
