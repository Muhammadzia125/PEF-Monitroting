import { useEffect, useMemo, useState } from 'react';
import { Download, GraduationCap, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { DistrictEntry, School, StudentRecord } from '../types/mne';
import { exportStudentsCsv, getPhotoData } from '../utils/storage';

interface StudentAvatarProps {
  student: StudentRecord;
  size?: 'sm' | 'md' | 'lg';
  onPreview?: (url: string, student: StudentRecord) => void;
}

export function StudentAvatar({ student, size = 'md', onPreview }: StudentAvatarProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!student.picStorageKey) {
      setUrl(null);
      return;
    }
    getPhotoData(student.picStorageKey).then((data) => {
      if (active) setUrl(data);
    });
    return () => {
      active = false;
    };
  }, [student.picStorageKey]);

  const sizeClass =
    size === 'sm' ? 'w-9 h-9 text-[11px]' : size === 'lg' ? 'w-14 h-14 text-[16px]' : 'w-11 h-11 text-[13px]';

  const initials = student.studentName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (url) {
    return (
      <button
        type="button"
        onClick={() => onPreview?.(url, student)}
        className={`${sizeClass} rounded-lg overflow-hidden border border-[#CBD3DE] bg-white shrink-0 cursor-pointer hover:opacity-90`}
        aria-label={`Preview photo of ${student.studentName}`}
      >
        <img src={url} alt={student.studentName} className="w-full h-full object-cover" />
      </button>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-lg bg-[#EAF3F1] text-[#0F5C4E] font-bold flex items-center justify-center border border-[#CBE0DA] shrink-0`}
    >
      {initials || 'ST'}
    </div>
  );
}

interface StudentsViewProps {
  students: StudentRecord[];
  schools: School[];
  districts?: DistrictEntry[];
  lockedSchoolId?: string;
  embedded?: boolean;
  isAdmin?: boolean;
  canEdit?: boolean;
  onAddStudent: (schoolId?: string) => void;
  onEditStudent: (student: StudentRecord) => void;
  onDeleteStudent: (studentId: string) => void;
  onOpenSchool?: (schoolId: string) => void;
  onNotify?: (msg: string) => void;
}

export function StudentsView({
  students,
  schools,
  districts = [],
  lockedSchoolId,
  embedded = false,
  isAdmin = false,
  canEdit = true,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
  onOpenSchool,
  onNotify,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('All');
  const [filterSchoolId, setFilterSchoolId] = useState(lockedSchoolId || 'All');
  const [filterClass, setFilterClass] = useState('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; student: StudentRecord } | null>(null);

  const schoolMap = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);

  const baseStudents = useMemo(() => {
    if (lockedSchoolId) return students.filter((st) => st.schoolId === lockedSchoolId);
    return students;
  }, [students, lockedSchoolId]);

  const classOptions = useMemo(
    () => Array.from(new Set(baseStudents.map((s) => s.className).filter(Boolean))).sort(),
    [baseStudents]
  );

  const districtOptions = useMemo(() => {
    const fromDistricts = districts.map((d) => d.name);
    const fromSchools = schools.map((s) => s.district);
    return Array.from(new Set([...fromDistricts, ...fromSchools].filter(Boolean))).sort();
  }, [districts, schools]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseStudents
      .filter((st) => {
        if (!lockedSchoolId && filterSchoolId !== 'All' && st.schoolId !== filterSchoolId)
          return false;
        if (filterClass !== 'All' && st.className !== filterClass) return false;
        const sch = schoolMap.get(st.schoolId);
        if (!lockedSchoolId && filterDistrict !== 'All' && sch?.district !== filterDistrict)
          return false;
        if (q) {
          const hay = [
            st.registrationNo,
            st.studentName,
            st.fatherName,
            st.className,
            st.bFormNo,
            sch?.name,
            sch?.completeCode,
            sch?.emisCode,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.registrationNo.localeCompare(b.registrationNo, undefined, { numeric: true }));
  }, [baseStudents, lockedSchoolId, filterSchoolId, filterClass, filterDistrict, search, schoolMap]);

  const handleExport = () => {
    exportStudentsCsv(filtered, schools);
    onNotify?.(`Exported ${filtered.length} student record(s) to CSV.`);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      {!embedded ? (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-[#0F172A] font-display">
              Students Data
            </h1>
            <p className="text-[13px] text-[#64748B] mt-0.5">
              Unique registration numbers (digits only), student &amp; father names, class, photo,
              and B-Form records across schools.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={handleExport}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#334155] text-[13px] font-medium hover:bg-[#F6F7F9] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => onAddStudent(lockedSchoolId)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Student
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold text-[#0F172A]">
              Enrolled Students ({baseStudents.length})
            </h2>
            <p className="text-[12px] text-[#64748B]">
              Unique registration no (digits only), name, father name, class, pic &amp; B-Form no.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={handleExport}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD3DE] bg-white text-[#334155] text-[12px] font-medium hover:bg-[#F6F7F9] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => onAddStudent(lockedSchoolId)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#0F5C4E] text-white text-[12px] font-semibold hover:bg-[#0B473C] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Student
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-3 flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reg no, student name, father name, B-Form..."
            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0F5C4E]"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          {!lockedSchoolId && (
            <>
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

              <select
                value={filterSchoolId}
                onChange={(e) => setFilterSchoolId(e.target.value)}
                aria-label="Filter by school"
                className="min-h-[40px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E] max-w-[220px]"
              >
                <option value="All">All Schools</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </>
          )}

          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            aria-label="Filter by class"
            className="min-h-[40px] px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
          >
            <option value="All">All Classes</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {(search || filterClass !== 'All' || (!lockedSchoolId && (filterDistrict !== 'All' || filterSchoolId !== 'All'))) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilterClass('All');
                if (!lockedSchoolId) {
                  setFilterDistrict('All');
                  setFilterSchoolId('All');
                }
              }}
              className="min-h-[40px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#4E5B6B] hover:bg-[#F6F7F9] cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Table / Cards */}
      <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <GraduationCap className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
            <p className="text-[14px] font-medium text-[#334155]">No student records found</p>
            <p className="text-[13px] text-[#64748B] mt-1">
              {canEdit
                ? 'Click "Add Student" to register a student with unique registration number and B-Form.'
                : 'Try adjusting your search or filters.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    <th className="py-3 px-4">Pic</th>
                    <th className="py-3 px-3">Reg. No</th>
                    <th className="py-3 px-3">Student Name</th>
                    <th className="py-3 px-3">Father Name</th>
                    <th className="py-3 px-3">Class</th>
                    <th className="py-3 px-3">B-Form No</th>
                    {!lockedSchoolId && <th className="py-3 px-3">School</th>}
                    {canEdit && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F4] text-[13px]">
                  {filtered.map((st) => {
                    const sch = schoolMap.get(st.schoolId);
                    const confirming = confirmDeleteId === st.id;
                    return (
                      <tr key={st.id} className="hover:bg-[#F9FAFB]">
                        <td className="py-2.5 px-4">
                          <StudentAvatar
                            student={st}
                            size="md"
                            onPreview={(url, record) => setLightbox({ url, student: record })}
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-[#0F5C4E] tabular-nums">
                          {st.registrationNo}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#0F172A]">
                          {st.studentName}
                        </td>
                        <td className="py-2.5 px-3 text-[#4E5B6B]">{st.fatherName}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#334155] text-[11px] font-semibold">
                            {st.className}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[12px] text-[#334155] tabular-nums">
                          {st.bFormNo}
                        </td>
                        {!lockedSchoolId && (
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => sch && onOpenSchool?.(sch.id)}
                              className="text-left group cursor-pointer"
                            >
                              <div className="font-medium text-[#0F172A] group-hover:text-[#0F5C4E] truncate max-w-[200px]">
                                {sch?.name || '—'}
                              </div>
                              <div className="text-[11px] font-mono text-[#64748B]">
                                {sch?.completeCode || sch?.emisCode}
                              </div>
                            </button>
                          </td>
                        )}
                        {canEdit && (
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onEditStudent(st)}
                                aria-label={`Edit ${st.studentName}`}
                                className="min-h-[34px] px-2.5 py-1 rounded-md border border-[#CBD3DE] text-[#334155] hover:bg-[#F6F7F9] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {confirming ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteStudent(st.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#DC2626] text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="min-h-[34px] px-2 py-1 rounded-md border border-[#CBD3DE] text-[#4E5B6B] text-[11px] cursor-pointer"
                                  >
                                    No
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(st.id)}
                                  aria-label={`Delete ${st.studentName}`}
                                  className="min-h-[34px] px-2.5 py-1 rounded-md border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="lg:hidden divide-y divide-[#EEF0F4]">
              {filtered.map((st) => {
                const sch = schoolMap.get(st.schoolId);
                const confirming = confirmDeleteId === st.id;
                return (
                  <div key={st.id} className="p-4 flex items-start gap-3">
                    <StudentAvatar
                      student={st}
                      size="lg"
                      onPreview={(url, record) => setLightbox({ url, student: record })}
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-[#0F172A] truncate">
                            {st.studentName}
                          </div>
                          <div className="text-[12px] text-[#4E5B6B] truncate">
                            S/D of {st.fatherName}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[#EAF3F1] text-[#0F5C4E] font-mono text-[11px] font-bold shrink-0">
                          #{st.registrationNo}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#4E5B6B]">
                        <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#334155] text-[11px] font-semibold">
                          {st.className}
                        </span>
                        <span className="font-mono text-[11px]">B-Form: {st.bFormNo}</span>
                      </div>

                      {!lockedSchoolId && sch && (
                        <button
                          type="button"
                          onClick={() => onOpenSchool?.(sch.id)}
                          className="text-[12px] font-medium text-[#0F5C4E] hover:underline truncate block cursor-pointer"
                        >
                          {sch.name}
                        </button>
                      )}

                      {canEdit && (
                        <div className="flex items-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => onEditStudent(st)}
                            className="min-h-[38px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#334155] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          {confirming ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteStudent(st.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[38px] px-3 rounded-md bg-[#DC2626] text-white text-[12px] font-semibold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(st.id)}
                              aria-label={`Delete ${st.studentName}`}
                              className="min-h-[38px] px-3 rounded-md border border-[#FECACA] text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Photo Preview Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="bg-white rounded-xl overflow-hidden max-w-sm w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E6EC]">
              <div>
                <div className="text-[14px] font-bold text-[#0F172A]">
                  {lightbox.student.studentName}
                </div>
                <div className="text-[11px] font-mono text-[#64748B]">
                  Reg #{lightbox.student.registrationNo} · {lightbox.student.className}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-1.5 rounded hover:bg-[#F6F7F9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightbox.url}
              alt={lightbox.student.studentName}
              className="w-full max-h-[65vh] object-contain bg-[#0F172A]"
            />
            <div className="px-4 py-3 text-[12px] text-[#4E5B6B] space-y-0.5">
              <div>
                <strong className="text-[#0F172A]">Father:</strong> {lightbox.student.fatherName}
              </div>
              <div className="font-mono">
                <strong className="font-sans text-[#0F172A]">B-Form:</strong>{' '}
                {lightbox.student.bFormNo}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
