import { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Crosshair,
  Download,
  ExternalLink,
  KeyRound,
  LogOut,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ClassAttendanceRow,
  IndicatorStatus,
  MonitorVisit,
  PhotoCategory,
  PhotoLog,
  School,
  StaffMember,
  StudentRecord,
} from '../types/mne';
import {
  downloadSchoolPhotosZip,
  downloadSinglePhoto,
  formatDisplayDate,
  generateId,
  getMapLink,
  parseLatLngInput,
  todayIso,
} from '../utils/storage';
import { BrandEmblems } from './BrandEmblems';
import { PWAInstallButton } from './PWAInstallButton';
import { SchoolEventsForm } from './SchoolEventsForm';
import { SchoolInfrastructureForm } from './SchoolInfrastructureForm';
import { StudentsView } from './StudentsView';
import {
  AttendanceStatusText,
  IndicatorStatusText,
  PhotoImage,
  VerificationStatusText,
} from './StatusText';

interface SchoolPortalViewProps {
  school: School;
  students?: StudentRecord[];
  staff: StaffMember[];
  photos: PhotoLog[];
  visits: MonitorVisit[];
  isAdminPreview?: boolean;
  onReturnToAdmin?: () => void;
  onUpdateSchool: (school: School) => void;
  onAddStudent?: (schoolId: string) => void;
  onEditStudent?: (student: StudentRecord) => void;
  onDeleteStudent?: (studentId: string) => void;
  onAddStaff: (schoolId: string) => void;
  onEditStaff: (member: StaffMember) => void;
  onDeleteStaff: (staffId: string) => void;
  onAddPhoto: (schoolId: string, defaultCategory?: PhotoCategory) => void;
  onOpenPhoto: (photoId: string) => void;
  onOpenSecurity?: () => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

export function SchoolPortalView({
  school,
  students = [],
  staff,
  photos,
  visits,
  isAdminPreview = false,
  onReturnToAdmin,
  onUpdateSchool,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
  onAddStaff,
  onEditStaff,
  onDeleteStaff,
  onAddPhoto,
  onOpenPhoto,
  onOpenSecurity,
  onLogout,
  onNotify,
}: SchoolPortalViewProps) {
  const [tab, setTab] = useState<'form' | 'students' | 'infrastructure' | 'events' | 'indicators' | 'photos' | 'staff' | 'visits'>('form');
  const [newClassName, setNewClassName] = useState('');
  const [newClassTotal, setNewClassTotal] = useState('');
  const [newClassPresent, setNewClassPresent] = useState('');
  const [newClassTeacher, setNewClassTeacher] = useState('');
  const [coordPaste, setCoordPaste] = useState('');
  const [gpsStatus, setGpsStatus] = useState('');
  const [zipping, setZipping] = useState(false);

  const sortedPhotos = useMemo(
    () => [...photos].sort((a, b) => b.captureDate.localeCompare(a.captureDate)),
    [photos]
  );

  const sortedVisits = useMemo(
    () => [...visits].sort((a, b) => `${b.visitDate} ${b.visitTime}`.localeCompare(`${a.visitDate} ${a.visitTime}`)),
    [visits]
  );

  const totalClasses = school.classesData.length;
  const totalEnrollment =
    totalClasses > 0
      ? school.classesData.reduce((sum, c) => sum + c.totalStudents, 0)
      : school.enrollment;
  const totalPresent = school.classesData.reduce((sum, c) => sum + c.presentStudents, 0);
  const attendancePct = totalEnrollment > 0 ? Math.round((totalPresent / totalEnrollment) * 100) : 0;

  const approvedIndicators = school.indicators.filter((i) => i.status === 'Approved').length;
  const maintenanceIndicators = school.indicators.filter((i) => i.status === 'Maintenance Required').length;

  const handleClassChange = (
    id: string,
    field: keyof ClassAttendanceRow,
    value: string | number
  ) => {
    const nextClasses = school.classesData.map((row) =>
      row.id === id ? { ...row, [field]: value } : row
    );
    const nextTotal = nextClasses.reduce((sum, c) => sum + c.totalStudents, 0);
    onUpdateSchool({
      ...school,
      classesData: nextClasses,
      enrollment: nextTotal,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    const total = Math.max(0, Number(newClassTotal) || 0);
    const present = Math.min(total, Math.max(0, Number(newClassPresent) || 0));
    const nextClasses: ClassAttendanceRow[] = [
      ...school.classesData,
      {
        id: generateId('cls'),
        className: newClassName.trim(),
        totalStudents: total,
        presentStudents: present,
        teacherAssigned: newClassTeacher.trim(),
      },
    ];
    onUpdateSchool({
      ...school,
      classesData: nextClasses,
      enrollment: nextClasses.reduce((sum, c) => sum + c.totalStudents, 0),
      updatedAt: new Date().toISOString(),
    });
    setNewClassName('');
    setNewClassTotal('');
    setNewClassPresent('');
    setNewClassTeacher('');
    onNotify('Added class attendance row');
  };

  const handleRemoveClass = (id: string) => {
    const nextClasses = school.classesData.filter((c) => c.id !== id);
    onUpdateSchool({
      ...school,
      classesData: nextClasses,
      enrollment: nextClasses.reduce((sum, c) => sum + c.totalStudents, 0),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleIndicatorChange = (
    indId: string,
    field: 'status' | 'faultArea' | 'remarks',
    value: string
  ) => {
    const next = school.indicators.map((ind) =>
      ind.id === indId
        ? { ...ind, [field]: value, updatedAt: todayIso() }
        : ind
    );
    onUpdateSchool({
      ...school,
      indicators: next,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS not supported on this device.');
      return;
    }
    setGpsStatus('Detecting GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onUpdateSchool({
          ...school,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          updatedAt: new Date().toISOString(),
        });
        setGpsStatus(`GPS updated (±${Math.round(pos.coords.accuracy)} m).`);
        onNotify('School GPS coordinates updated');
      },
      (err) => setGpsStatus(err.message || 'Location permission denied.'),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const handleZipDownload = async () => {
    if (sortedPhotos.length === 0) return;
    setZipping(true);
    try {
      const count = await downloadSchoolPhotosZip(sortedPhotos, school.name);
      onNotify(count > 0 ? `Downloaded ${count} photos as ZIP` : 'No photos available');
    } finally {
      setZipping(false);
    }
  };

  const mapLink = getMapLink(school.latitude, school.longitude);

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      {isAdminPreview && onReturnToAdmin && (
        <div className="bg-[#0F2C27] text-white px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <span>
            <strong>Admin Portal Control:</strong> Viewing School Principal Portal for{' '}
            <span className="underline">{school.name}</span>
          </span>
          <button
            type="button"
            onClick={onReturnToAdmin}
            className="px-3 py-1 rounded bg-white text-[#0F2C27] text-[12px] font-semibold hover:bg-[#EAF3F1] cursor-pointer whitespace-nowrap"
          >
            Return to Admin Portal
          </button>
        </div>
      )}
      {/* Top Bar */}
      <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#E2E6EC] px-4 sm:px-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <BrandEmblems size="sm" className="hidden sm:inline-flex shrink-0" />
          <div className="min-w-0">
            <div className="text-[15px] sm:text-[16px] font-bold text-[#0F172A] font-display truncate">
              {school.name}
            </div>
            <div className="text-[12px] text-[#64748B] truncate tabular-nums">
              <span className="font-mono text-[#0F172A] font-medium">{school.completeCode || school.emisCode}</span>
              <span className="mx-1.5">·</span>
              <span className="font-semibold text-[#0F5C4E]">{school.category}</span>
              <span className="mx-1.5">·</span>
              <span>{school.phase}</span>
              <span className="mx-1.5">·</span>
              <span className="font-mono">EMIS {school.emisCode}</span>
              <span className="mx-1.5">·</span>
              <span>
                {school.district}
                {school.tehsil ? ` / ${school.tehsil}` : ''}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="header" className="hidden md:inline-flex" />
          {!isAdminPreview && onOpenSecurity && (
            <button
              type="button"
              onClick={onOpenSecurity}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-4 h-4 text-[#0F5C4E]" />
              <span className="hidden sm:inline">Password &amp; OTP</span>
              <span className="sm:hidden">Security</span>
            </button>
          )}
          <button
            type="button"
            onClick={isAdminPreview && onReturnToAdmin ? onReturnToAdmin : onLogout}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            {isAdminPreview ? 'Exit Preview' : 'Sign Out'}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!isAdminPreview && school.mustChangePassword && onOpenSecurity && (
          <div className="bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#92400E]">
            <span>
              <strong>Security reminder:</strong> Please replace your temporary password and set a Forgot Password recovery question.
            </span>
            <button
              type="button"
              onClick={onOpenSecurity}
              className="px-3 py-1.5 rounded bg-white text-[#92400E] font-semibold border border-[#F59E0B]/40 cursor-pointer whitespace-nowrap"
            >
              Update Now
            </button>
          </div>
        )}
        {/* Live KPI Summary */}
        <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-[#E2E6EC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EC]">
          <div className="p-4">
            <div className="text-[12px] text-[#64748B]">Total Classes</div>
            <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#0F172A]">
              {totalClasses}
            </div>
          </div>
          <div className="p-4 border-l lg:border-l-0 border-[#E2E6EC]">
            <div className="text-[12px] text-[#64748B]">Total Enrollment</div>
            <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#0F172A]">
              {totalEnrollment.toLocaleString()}
            </div>
          </div>
          <div className="p-4">
            <div className="text-[12px] text-[#64748B]">Present Students</div>
            <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#0F5C4E]">
              {totalPresent.toLocaleString()}
              <span className="ml-1.5 text-[13px] font-normal text-[#64748B]">({attendancePct}%)</span>
            </div>
          </div>
          <div className="p-4 border-l lg:border-l-0 border-[#E2E6EC]">
            <div className="text-[12px] text-[#64748B]">Indicators Approved</div>
            <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#15803D]">
              {approvedIndicators}/{school.indicators.length}
            </div>
          </div>
          <div className="p-4 col-span-2 lg:col-span-1">
            <div className="text-[12px] text-[#64748B]">Maintenance Needed</div>
            <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#B45309]">
              {maintenanceIndicators}
            </div>
          </div>
        </div>

        {/* Portal Tabs */}
        <div className="flex items-center gap-5 border-b border-[#E2E6EC] text-[14px] overflow-x-auto">
          {(
            [
              { id: 'form', label: 'Classes & Location' },
              { id: 'students', label: `Students (${students.length})` },
              { id: 'infrastructure', label: 'Infrastructure Form' },
              { id: 'events', label: `Ceremony & Events (${(school.events || []).length})` },
              { id: 'indicators', label: `Indicators (${school.indicators.length})` },
              { id: 'photos', label: `Photos & Registers (${photos.length})` },
              { id: 'staff', label: `Staff CNIC (${staff.length})` },
              { id: 'visits', label: `Monitor Visits (${visits.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-3 font-medium border-b-2 whitespace-nowrap cursor-pointer min-h-[44px] ${
                tab === t.id
                  ? 'border-[#0F5C4E] text-[#0F5C4E]'
                  : 'border-transparent text-[#4E5B6B] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Monitoring Form, Class Attendance & Indicators */}
        {tab === 'form' && (
          <div className="space-y-6">
            {/* Location & Quick Info */}
            <section className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <h2 className="text-[16px] font-semibold text-[#0F172A]">School Location &amp; GPS</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {mapLink && (
                    <a
                      href={mapLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0F5C4E] hover:underline"
                    >
                      Google Maps
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleCaptureGps}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium cursor-pointer"
                  >
                    <Crosshair className="w-4 h-4" />
                    Auto GPS
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={coordPaste}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCoordPaste(val);
                    const parsed = parseLatLngInput(val);
                    if (parsed) {
                      onUpdateSchool({
                        ...school,
                        latitude: Number(parsed.lat.toFixed(6)),
                        longitude: Number(parsed.lng.toFixed(6)),
                        updatedAt: new Date().toISOString(),
                      });
                      setGpsStatus(`Updated coordinates: ${parsed.lat.toFixed(5)}, ${parsed.lng.toFixed(5)}`);
                    }
                  }}
                  placeholder="Paste Google Maps link or lat, lng"
                  className="sm:col-span-2 min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
                />
                <div className="text-[13px] font-mono tabular-nums text-[#0F172A] flex items-center">
                  {school.latitude !== null && school.longitude !== null
                    ? `${school.latitude.toFixed(5)}, ${school.longitude.toFixed(5)}`
                    : 'No GPS set'}
                </div>
              </div>
              {gpsStatus && <p className="text-[12px] text-[#0F5C4E] font-medium">{gpsStatus}</p>}
            </section>

            {/* Class-Wise Enrollment & Present Students */}
            <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2E6EC]">
                <h2 className="text-[16px] font-semibold text-[#0F172A]">
                  Class-Wise Students &amp; Present Attendance
                </h2>
                <p className="text-[12px] text-[#64748B] mt-0.5">
                  Update total enrolled and present students for each class. Totals update automatically.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                      <th className="py-2.5 px-5">Class</th>
                      <th className="py-2.5 px-3 text-right">Total Students</th>
                      <th className="py-2.5 px-3 text-right">Present</th>
                      <th className="py-2.5 px-3 text-right">%</th>
                      <th className="py-2.5 px-4">Class Teacher</th>
                      <th className="py-2.5 px-4 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF0F4] text-[13px]">
                    {school.classesData.map((row) => {
                      const pct =
                        row.totalStudents > 0
                          ? Math.round((row.presentStudents / row.totalStudents) * 100)
                          : 0;
                      return (
                        <tr key={row.id}>
                          <td className="py-2.5 px-5">
                            <input
                              type="text"
                              value={row.className}
                              onChange={(e) => handleClassChange(row.id, 'className', e.target.value)}
                              className="w-28 sm:w-36 px-2 py-1.5 text-[13px] border border-[#E2E6EC] rounded focus:border-[#0F5C4E] focus:outline-none font-medium"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <input
                              type="number"
                              min={0}
                              value={row.totalStudents}
                              onChange={(e) =>
                                handleClassChange(row.id, 'totalStudents', Math.max(0, Number(e.target.value) || 0))
                              }
                              className="w-20 px-2 py-1.5 text-[13px] font-mono tabular-nums text-right border border-[#CBD3DE] rounded"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <input
                              type="number"
                              min={0}
                              value={row.presentStudents}
                              onChange={(e) =>
                                handleClassChange(
                                  row.id,
                                  'presentStudents',
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className="w-20 px-2 py-1.5 text-[13px] font-mono tabular-nums text-right border border-[#CBD3DE] rounded"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F5C4E]">
                            {pct}%
                          </td>
                          <td className="py-2.5 px-4">
                            <input
                              type="text"
                              value={row.teacherAssigned}
                              onChange={(e) => handleClassChange(row.id, 'teacherAssigned', e.target.value)}
                              placeholder="Teacher name"
                              className="w-36 px-2 py-1.5 text-[13px] border border-[#E2E6EC] rounded"
                            />
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveClass(row.id)}
                              aria-label={`Remove ${row.className}`}
                              className="p-1.5 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#FAFBFD] border-t border-[#E2E6EC] font-semibold text-[13px]">
                      <td className="py-2.5 px-5">{totalClasses} Classes</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{totalEnrollment}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F5C4E]">
                        {totalPresent}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F5C4E]">
                        {attendancePct}%
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Add class form */}
              <form
                onSubmit={handleAddClass}
                className="p-4 border-t border-[#EEF0F4] bg-[#FAFBFD] grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-center"
              >
                <input
                  type="text"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="Class (e.g. Grade 5)"
                  className="col-span-2 sm:col-span-1 min-h-[40px] px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                />
                <input
                  type="number"
                  min={0}
                  value={newClassTotal}
                  onChange={(e) => setNewClassTotal(e.target.value)}
                  placeholder="Total students"
                  className="min-h-[40px] px-3 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                />
                <input
                  type="number"
                  min={0}
                  value={newClassPresent}
                  onChange={(e) => setNewClassPresent(e.target.value)}
                  placeholder="Present"
                  className="min-h-[40px] px-3 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md"
                />
                <input
                  type="text"
                  value={newClassTeacher}
                  onChange={(e) => setNewClassTeacher(e.target.value)}
                  placeholder="Teacher (optional)"
                  className="col-span-2 sm:col-span-1 min-h-[40px] px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                />
                <button
                  type="submit"
                  className="col-span-2 sm:col-span-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Class
                </button>
              </form>
            </section>

          </div>
        )}

        {/* Dedicated Tab: Monitoring Indicators (also shown in Monitor Portal) */}
        {tab === 'indicators' && (
          <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-[#0F172A]">
                  Monitoring Indicators Form
                </h2>
                  <p className="text-[12px] text-[#64748B] mt-0.5">
                    Submit current facility conditions, specific fault places, and remarks. Monitor reviews and confirms status.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNotify('Monitoring indicators saved')}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#EAF3F1] text-[#0F5C4E] text-[13px] font-medium cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Auto-Saved
                </button>
              </div>

              <div className="divide-y divide-[#EEF0F4]">
                {school.indicators.map((ind) => (
                  <div key={ind.id} className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    <div className="lg:col-span-4">
                      <div className="text-[14px] font-medium text-[#0F172A]">{ind.label}</div>
                      <div className="text-[12px] text-[#64748B] mt-0.5">
                        {ind.category}
                        {ind.reviewedBy && ` · Reviewed by ${ind.reviewedBy}`}
                      </div>
                    </div>
                    <div className="lg:col-span-2">
                      <select
                        value={ind.status}
                        onChange={(e) =>
                          handleIndicatorChange(ind.id, 'status', e.target.value as IndicatorStatus)
                        }
                        aria-label={`Status for ${ind.label}`}
                        className="w-full min-h-[40px] px-2.5 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Maintenance Required">Maintenance Required</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                    </div>
                    <div className="lg:col-span-3">
                      <input
                        type="text"
                        value={ind.faultArea}
                        onChange={(e) => handleIndicatorChange(ind.id, 'faultArea', e.target.value)}
                        placeholder="Exact place / fault area"
                        className="w-full min-h-[40px] px-3 py-1.5 text-[13px] border border-[#CBD3DE] rounded-md"
                      />
                    </div>
                    <div className="lg:col-span-3">
                      <input
                        type="text"
                        value={ind.remarks}
                        onChange={(e) => handleIndicatorChange(ind.id, 'remarks', e.target.value)}
                        placeholder="Remarks / details"
                        className="w-full min-h-[40px] px-3 py-1.5 text-[13px] border border-[#CBD3DE] rounded-md"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
        )}

        {/* Tab 2: School Photos & Monitor Verification Status */}
        {tab === 'photos' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[#0F172A]">
                  Uploaded Photos &amp; Verification Status ({sortedPhotos.length})
                </h2>
                <p className="text-[13px] text-[#4E5B6B]">
                  Upload up to 5 photos at once and check whether the Monitor marked each photo Verified, Rejected, or Maintenance Required.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {sortedPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleZipDownload}
                    disabled={zipping}
                    className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    {zipping ? 'Zipping...' : 'Download All'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAddPhoto(school.id)}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Upload Up to 5 Pics
                </button>
              </div>
            </div>

            {sortedPhotos.length === 0 ? (
              <div className="bg-white border border-[#E2E6EC] rounded-lg p-12 text-center">
                <Camera className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
                <p className="text-[14px] text-[#4E5B6B]">No photos uploaded for your school yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {sortedPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenPhoto(photo.id)}
                      className="aspect-[4/3] w-full overflow-hidden bg-[#EEF0F4] cursor-pointer block"
                    >
                      <PhotoImage photo={photo} className="w-full h-full object-cover" />
                    </button>
                    <div className="p-4 flex flex-col flex-1 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-mono tabular-nums text-[#64748B]">
                          {formatDisplayDate(photo.captureDate)}
                        </span>
                        <VerificationStatusText status={photo.verificationStatus} />
                      </div>
                      <h3 className="text-[15px] font-semibold text-[#0F172A]">{photo.title}</h3>
                      <div className="text-[12px] text-[#64748B]">
                        By {photo.uploadedByRole === 'monitor' ? `Monitor (${photo.uploadedByName})` : `School (${photo.uploadedByName})`}
                      </div>
                      {photo.verificationRemarks && (
                        <div className="pt-2 border-t border-[#F0F2F5] text-[12px] text-[#334155]">
                          <strong>Monitor Note:</strong> {photo.verificationRemarks}
                          {photo.faultArea ? ` (${photo.faultArea})` : ''}
                        </div>
                      )}
                      <div className="mt-auto pt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await downloadSinglePhoto(photo, school);
                            onNotify(ok ? `Downloaded "${photo.title}"` : 'Download unavailable');
                          }}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Staff Roster */}
        {tab === 'staff' && (
          <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-3">
              <h2 className="text-[16px] font-semibold text-[#0F172A]">School Staff Roster</h2>
              <button
                type="button"
                onClick={() => onAddStaff(school.id)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Staff
              </button>
            </div>
            <div className="divide-y divide-[#EEF0F4]">
              {staff.length === 0 ? (
                <div className="p-8 text-center text-[14px] text-[#64748B]">No staff listed yet.</div>
              ) : (
                staff.map((m) => (
                  <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-medium text-[#0F172A]">{m.fullName}</div>
                      <div className="text-[12px] font-mono text-[#0F172A]">
                        CNIC: {m.cnic || 'Not recorded'} · Phone: {m.phone || '—'}
                      </div>
                      <div className="text-[12px] text-[#64748B]">
                        {m.designation} · {m.subject} · <span className="font-mono">{m.employeeCode}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <AttendanceStatusText status={m.status} />
                      <button
                        type="button"
                        onClick={() => onEditStaff(m)}
                        className="text-[13px] font-medium text-[#0F5C4E] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStaff(m.id)}
                        className="text-[13px] text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Monitor Visits History */}
        {tab === 'visits' && (
          <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E6EC]">
              <h2 className="text-[16px] font-semibold text-[#0F172A]">Monitor Visits to This School</h2>
            </div>
            {sortedVisits.length === 0 ? (
              <div className="p-10 text-center text-[14px] text-[#64748B]">
                No monitor visits have been logged yet.
              </div>
            ) : (
              <div className="divide-y divide-[#EEF0F4]">
                {sortedVisits.map((v) => (
                  <div key={v.id} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[15px] font-semibold text-[#0F172A]">
                        <span className="text-[#0F5C4E] mr-1.5">[{v.visitType}]</span>
                        {v.monitorName} · {v.purpose}
                      </div>
                      <div className="text-[13px] font-mono tabular-nums text-[#64748B]">
                        {formatDisplayDate(v.visitDate)} at {v.visitTime}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[13px]">
                      <IndicatorStatusText status="Approved" />
                      <span className="font-mono">{v.approvedCount}</span>
                      <span aria-hidden="true">·</span>
                      <IndicatorStatusText status="Maintenance Required" />
                      <span className="font-mono">{v.maintenanceCount}</span>
                      <span aria-hidden="true">·</span>
                      <IndicatorStatusText status="Rejected" />
                      <span className="font-mono">{v.rejectedCount}</span>
                    </div>
                    {v.faultAreas.length > 0 && (
                      <div className="text-[13px] text-[#B45309]">
                        Fault places: {v.faultAreas.join(', ')}
                      </div>
                    )}
                    {v.summaryNotes && (
                      <p className="text-[13px] text-[#334155] leading-relaxed">{v.summaryNotes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {/* Tab: Infrastructure Form */}
        {tab === 'infrastructure' && (
          <SchoolInfrastructureForm
            school={school}
            readOnly={false}
            onSave={onUpdateSchool}
            onNotify={onNotify}
          />
        )}

        {/* Tab: Students Data */}
        {tab === 'students' && (
          <StudentsView
            students={students}
            schools={[school]}
            lockedSchoolId={school.id}
            embedded
            isAdmin={isAdminPreview}
            canEdit={Boolean(onAddStudent && onEditStudent && onDeleteStudent)}
            onAddStudent={(sid) => onAddStudent?.(sid || school.id)}
            onEditStudent={(st) => onEditStudent?.(st)}
            onDeleteStudent={(id) => onDeleteStudent?.(id)}
            onNotify={onNotify}
          />
        )}

        {/* Tab: Ceremony & Events Form */}
        {tab === 'events' && (
          <SchoolEventsForm
            school={school}
            readOnly={false}
            onSave={onUpdateSchool}
            onNotify={onNotify}
          />
        )}
      </main>
    </div>
  );
}
