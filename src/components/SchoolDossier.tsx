import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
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
  formatCoords,
  formatDisplayDate,
  getMapLink,
  todayIso,
} from '../utils/storage';
import { SchoolEventsForm } from './SchoolEventsForm';
import { SchoolInfrastructureForm } from './SchoolInfrastructureForm';
import { StudentsView } from './StudentsView';
import {
  AttendanceStatusText,
  EvaluationStatusText,
  IndicatorStatusText,
  PhotoImage,
  VerificationStatusText,
} from './StatusText';

interface SchoolDossierProps {
  school: School;
  students?: StudentRecord[];
  staff: StaffMember[];
  photos: PhotoLog[];
  visits?: MonitorVisit[];
  reviewerName?: string;
  isAdmin?: boolean;
  onUpdateSchool?: (school: School) => void;
  onBack: () => void;
  onEditSchool: (school: School) => void;
  onAddStudent?: (schoolId: string) => void;
  onEditStudent?: (student: StudentRecord) => void;
  onDeleteStudent?: (studentId: string) => void;
  onAddStaff: (schoolId: string) => void;
  onEditStaff: (member: StaffMember) => void;
  onDeleteStaff: (staffId: string) => void;
  onAddPhoto: (schoolId: string, defaultCategory?: PhotoCategory) => void;
  onOpenPhoto: (photoId: string) => void;
  onOpenSchoolPortal?: (schoolId: string) => void;
  onNotify: (msg: string) => void;
}

const FIVE_SLOTS: { slot: number; label: string; category: PhotoCategory }[] = [
  { slot: 1, label: 'Required · Main Gate & Board', category: 'Main Gate' },
  { slot: 2, label: 'Required · Building', category: 'Building' },
  { slot: 3, label: 'Required · Boundary Wall', category: 'Boundary Wall' },
  { slot: 4, label: 'Required · Washroom', category: 'Washroom' },
  { slot: 5, label: 'Register · Teacher Attendance', category: 'Teacher Attendance Register' },
  { slot: 6, label: 'Register · PEF Visit Register', category: 'Visit Register' },
];

export function SchoolDossier({
  school,
  students = [],
  staff,
  photos,
  visits = [],
  reviewerName = 'Monitor',
  isAdmin = false,
  onUpdateSchool,
  onBack,
  onEditSchool,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
  onAddStaff,
  onEditStaff,
  onDeleteStaff,
  onAddPhoto,
  onOpenPhoto,
  onOpenSchoolPortal,
  onNotify,
}: SchoolDossierProps) {
  const [tab, setTab] = useState<'profile' | 'infrastructure' | 'events' | 'indicators' | 'students' | 'staff' | 'photos'>('profile');
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [zipping, setZipping] = useState(false);

  const sortedPhotos = [...photos].sort((a, b) => b.captureDate.localeCompare(a.captureDate));
  const sortedVisits = [...visits].sort((a, b) =>
    `${b.visitDate} ${b.visitTime}`.localeCompare(`${a.visitDate} ${a.visitTime}`)
  );
  const mapLink = getMapLink(school.latitude, school.longitude);
  const coverPhoto = sortedPhotos[0];

  const totalClasses = school.classesData.length;
  const classesEnrollment =
    totalClasses > 0
      ? school.classesData.reduce((sum, c) => sum + c.totalStudents, 0)
      : school.enrollment;
  const totalPresent = school.classesData.reduce((sum, c) => sum + c.presentStudents, 0);
  const attendancePct =
    classesEnrollment > 0 ? Math.round((totalPresent / classesEnrollment) * 100) : 0;

  const approvedCount = school.indicators.filter((i) => i.status === 'Approved').length;
  const maintenanceCount = school.indicators.filter((i) => i.status === 'Maintenance Required').length;
  const rejectedCount = school.indicators.filter((i) => i.status === 'Rejected').length;

  const handleIndicatorReviewChange = (
    indId: string,
    field: 'status' | 'faultArea' | 'remarks',
    value: string
  ) => {
    if (!onUpdateSchool) return;
    const next = school.indicators.map((ind) =>
      ind.id === indId
        ? {
            ...ind,
            [field]: value,
            updatedAt: todayIso(),
            reviewedBy: reviewerName,
          }
        : ind
    );
    onUpdateSchool({
      ...school,
      indicators: next,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCopyCoords = () => {
    if (school.latitude === null || school.longitude === null) return;
    navigator.clipboard?.writeText(`${school.latitude.toFixed(6)}, ${school.longitude.toFixed(6)}`).then(() => {
      setCopiedCoords(true);
      setTimeout(() => setCopiedCoords(false), 1800);
    });
  };

  const handleDownloadOne = async (photo: PhotoLog) => {
    const ok = await downloadSinglePhoto(photo, school.name);
    onNotify(ok ? `Downloaded "${photo.title}"` : 'Could not download photo');
  };

  const handleDownloadAllZip = async () => {
    if (sortedPhotos.length === 0) return;
    setZipping(true);
    try {
      const count = await downloadSchoolPhotosZip(sortedPhotos, school.name);
      onNotify(
        count > 0
          ? `Downloaded ${count} ${count === 1 ? 'photo' : 'photos'} as ZIP`
          : 'No downloadable photos found'
      );
    } finally {
      setZipping(false);
    }
  };

  const utilityRows: [string, boolean][] = [
    ['Electricity', school.utilities.electricity],
    ['Drinking Water', school.utilities.drinkingWater],
    ['Boundary Wall', school.utilities.boundaryWall],
    ['Functional Washrooms', school.utilities.washrooms],
    ['Science Laboratory', school.utilities.scienceLab],
    ['Library', school.utilities.library],
  ];

  const teacherRatio = staff.length > 0 ? Math.round(school.enrollment / staff.length) : null;

  return (
    <div className="space-y-6 print-full">
      {/* Top Action Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="no-print inline-flex items-center gap-1.5 text-[13px] font-medium text-[#4E5B6B] hover:text-[#0F172A] cursor-pointer mb-1 min-h-[36px]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Schools
          </button>
          <h1 className="text-[24px] sm:text-[26px] font-semibold tracking-tight text-[#0F172A] leading-tight">
            {school.name}
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#4E5B6B]">
            <span className="font-mono tabular-nums text-[#0F172A] font-medium">
              {school.completeCode || school.emisCode}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#0F5C4E]">{school.category}</span>
            <span aria-hidden="true">·</span>
            <span>{school.phase}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">EMIS {school.emisCode}</span>
            <span aria-hidden="true">·</span>
            <span>{school.district}</span>
            {school.tehsil && (
              <>
                <span aria-hidden="true">/</span>
                <span>{school.tehsil}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <EvaluationStatusText status={school.status} />
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {onOpenSchoolPortal && (
            <button
              type="button"
              onClick={() => onOpenSchoolPortal(school.id)}
              className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#0F5C4E]/30 bg-[#EAF3F1] text-[13px] font-medium text-[#0F5C4E] hover:bg-[#D7EBE6] cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              School Portal
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
          <button
            type="button"
            onClick={() => onEditSchool(school)}
            className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
          >
            <Pencil className="w-4 h-4" />
            Edit School
          </button>
          <button
            type="button"
            onClick={() => onAddPhoto(school.id)}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Upload Photos
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print flex items-center gap-5 sm:gap-7 border-b border-[#E2E6EC] text-[14px] overflow-x-auto">
          {(
            [
              { id: 'profile', label: 'Basic & Location' },
              { id: 'infrastructure', label: 'Infrastructure Form' },
              { id: 'events', label: `Events (${(school.events || []).length})` },
              { id: 'indicators', label: `Indicators & Classes (${approvedCount}/${school.indicators.length})` },
              { id: 'students', label: `Students (${students.length})` },
              { id: 'staff', label: `Staff CNIC (${staff.length})` },
              { id: 'photos', label: `Photos & Registers (${photos.length})` },
            ] as const
          ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`pb-3 font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer min-h-[44px] ${
              tab === item.id
                ? 'border-[#0F5C4E] text-[#0F5C4E]'
                : 'border-transparent text-[#4E5B6B] hover:text-[#0F172A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab: Infrastructure Form */}
      {tab === 'infrastructure' && (
        <SchoolInfrastructureForm
          school={school}
          readOnly={!onUpdateSchool}
          onSave={(u) => onUpdateSchool?.(u)}
          onNotify={onNotify}
        />
      )}

      {/* Tab: Events & Ceremonies */}
      {tab === 'events' && (
        <SchoolEventsForm
          school={school}
          readOnly={!onUpdateSchool}
          onSave={(u) => onUpdateSchool?.(u)}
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
          isAdmin={isAdmin}
          canEdit={Boolean(onAddStudent && onEditStudent && onDeleteStudent)}
          onAddStudent={(sid) => onAddStudent?.(sid || school.id)}
          onEditStudent={(st) => onEditStudent?.(st)}
          onDeleteStudent={(id) => onDeleteStudent?.(id)}
          onNotify={onNotify}
        />
      )}

      {/* Tab: Profile & Location */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 bg-white border border-[#E2E6EC] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#E2E6EC]">
              <div className="p-4">
                <div className="text-[12px] text-[#64748B]">Enrollment</div>
                <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#0F172A]">
                  {school.enrollment.toLocaleString()}
                </div>
              </div>
              <div className="p-4 border-l sm:border-l-0 border-[#E2E6EC]">
                <div className="text-[12px] text-[#64748B]">Staff Assigned</div>
                <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#0F172A]">
                  {staff.length}
                </div>
              </div>
              <div className="p-4">
                <div className="text-[12px] text-[#64748B]">Student / Staff</div>
                <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#0F172A]">
                  {teacherRatio !== null ? `${teacherRatio}:1` : '—'}
                </div>
              </div>
              <div className="p-4 border-l sm:border-l-0 border-[#E2E6EC]">
                <div className="text-[12px] text-[#64748B]">Classrooms</div>
                <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#0F172A]">
                  {school.functionalClassrooms}/{school.classrooms}
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold text-[#0F172A]">Location &amp; Coordinates</h2>
                {mapLink && (
                  <a
                    href={mapLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="no-print inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F5C4E] hover:underline"
                  >
                    Open Google Maps
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-[14px]">
                <div>
                  <dt className="text-[12px] text-[#64748B]">Complete Code / EMIS</dt>
                  <dd className="mt-0.5 text-[#0F172A] font-mono tabular-nums font-medium">
                    {school.completeCode || school.emisCode} · EMIS {school.emisCode}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-[#64748B]">Category / Phase</dt>
                  <dd className="mt-0.5 text-[#0F172A] font-medium">
                    <span className="text-[#0F5C4E] font-semibold">{school.category}</span> · {school.phase}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-[#64748B]">District</dt>
                  <dd className="mt-0.5 text-[#0F172A] font-medium">{school.district}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-[#64748B]">Tehsil / Zone</dt>
                  <dd className="mt-0.5 text-[#0F172A] font-medium">{school.tehsil || 'Not specified'}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-[#64748B]">Union Council / Ward</dt>
                  <dd className="mt-0.5 text-[#0F172A]">{school.unionCouncil || 'Not specified'}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-[#64748B]">Level / Gender / Shift</dt>
                  <dd className="mt-0.5 text-[#0F172A]">
                    {school.level} · {school.genderType} · {school.shift}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[12px] text-[#64748B]">Street Address</dt>
                  <dd className="mt-0.5 text-[#0F172A]">{school.address || 'Not recorded'}</dd>
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EEF0F4]">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#0F5C4E]" />
                    <span className="font-mono tabular-nums text-[14px] text-[#0F172A]">
                      {formatCoords(school.latitude, school.longitude)}
                    </span>
                  </div>
                  {school.latitude !== null && school.longitude !== null && (
                    <button
                      type="button"
                      onClick={handleCopyCoords}
                      className="no-print inline-flex items-center gap-1.5 text-[12px] font-medium text-[#4E5B6B] hover:text-[#0F172A] cursor-pointer"
                    >
                      {copiedCoords ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCoords ? 'Copied' : 'Copy Coordinates'}
                    </button>
                  )}
                </div>
              </dl>
            </div>

            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 sm:p-6 space-y-4">
              <h2 className="text-[16px] font-semibold text-[#0F172A]">Head Teacher &amp; Evaluation Notes</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[14px]">
                <div>
                  <dt className="text-[12px] text-[#64748B]">Principal / Head</dt>
                  <dd className="mt-0.5 font-medium text-[#0F172A]">{school.principalName || 'Not assigned'}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-[#64748B]">Phone</dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-[#0F172A]">
                    {school.principalPhone ? (
                      <a href={`tel:${school.principalPhone}`} className="text-[#0F5C4E] hover:underline">
                        {school.principalPhone}
                      </a>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-[#64748B]">Email</dt>
                  <dd className="mt-0.5 text-[#0F172A] break-all">{school.principalEmail || '—'}</dd>
                </div>
              </dl>
              <div className="pt-4 border-t border-[#EEF0F4] grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
                <div>
                  <span className="text-[12px] text-[#64748B] block">Complete Code</span>
                  <span className="font-mono tabular-nums font-medium text-[#0F172A] break-all">
                    {school.completeCode || school.emisCode}
                  </span>
                </div>
                <div>
                  <span className="text-[12px] text-[#64748B] block">EMIS Code</span>
                  <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                    {school.emisCode}
                  </span>
                </div>
                <div>
                  <span className="text-[12px] text-[#64748B] block">School Portal Password</span>
                  <span
                    className={`font-medium ${
                      school.mustChangePassword ? 'text-[#B45309]' : 'text-[#15803D]'
                    }`}
                  >
                    {school.mustChangePassword
                      ? 'Reset pending (change on login)'
                      : 'Protected (hashed)'}
                  </span>
                </div>
              </div>
              <div className="pt-4 border-t border-[#EEF0F4]">
                <div className="flex items-center justify-between text-[12px] text-[#64748B] mb-1.5">
                  <span>Latest Monitoring Notes</span>
                  <span className="font-mono tabular-nums">
                    Visited {formatDisplayDate(school.lastInspectionDate)}
                  </span>
                </div>
                <p className="text-[14px] text-[#334155] leading-relaxed">
                  {school.notes || 'No inspection notes recorded yet.'}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
              {coverPhoto ? (
                <button
                  type="button"
                  onClick={() => onOpenPhoto(coverPhoto.id)}
                  className="w-full text-left cursor-pointer group"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#EEF0F4]">
                    <PhotoImage
                      photo={coverPhoto}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-4">
                    <div className="text-[12px] font-mono tabular-nums text-[#64748B]">
                      {formatDisplayDate(coverPhoto.captureDate)} · {coverPhoto.category}
                    </div>
                    <div className="mt-1 text-[14px] font-medium text-[#0F172A]">{coverPhoto.title}</div>
                  </div>
                </button>
              ) : (
                <div className="p-8 text-center">
                  <p className="text-[13px] text-[#64748B]">No inspection photo uploaded yet.</p>
                  <button
                    type="button"
                    onClick={() => onAddPhoto(school.id)}
                    className="no-print mt-3 text-[13px] font-medium text-[#0F5C4E] hover:underline cursor-pointer"
                  >
                    Upload required &amp; register photos
                  </button>
                </div>
              )}
              <div className="no-print px-4 py-3 border-t border-[#EEF0F4] flex items-center justify-between text-[13px]">
                <button
                  type="button"
                  onClick={() => setTab('photos')}
                  className="font-medium text-[#0F5C4E] hover:underline cursor-pointer tabular-nums"
                >
                  Manage Photos ({photos.length})
                </button>
                {photos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadAllZip}
                    disabled={zipping}
                    className="inline-flex items-center gap-1 text-[#4E5B6B] hover:text-[#0F172A] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {zipping ? 'Preparing...' : 'Download All'}
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
              <h2 className="text-[15px] font-semibold text-[#0F172A] mb-3">Facility Utilities</h2>
              <ul className="divide-y divide-[#EEF0F4] text-[14px]">
                {utilityRows.map(([label, available]) => (
                  <li key={label} className="py-2.5 flex items-center justify-between">
                    <span className="text-[#334155]">{label}</span>
                    <span
                      className={`text-[13px] font-medium ${
                        available ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {available ? 'Available' : 'Missing'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Indicators, Class Attendance & Visit History */}
      {tab === 'indicators' && (
        <div className="space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 bg-white border border-[#E2E6EC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EC]">
            <div className="p-4">
              <div className="text-[12px] text-[#64748B]">Total Classes</div>
              <div className="mt-1 text-[22px] font-semibold font-mono tabular-nums text-[#0F172A]">
                {totalClasses}
              </div>
            </div>
            <div className="p-4 border-l sm:border-l lg:border-l-0 border-[#E2E6EC]">
              <div className="text-[12px] text-[#64748B]">Total Enrollment</div>
              <div className="mt-1 text-[22px] font-semibold font-mono tabular-nums text-[#0F172A]">
                {classesEnrollment.toLocaleString()}
              </div>
            </div>
            <div className="p-4 sm:border-l lg:border-l-0 border-[#E2E6EC]">
              <div className="text-[12px] text-[#64748B]">Present Students</div>
              <div className="mt-1 text-[22px] font-semibold font-mono tabular-nums text-[#0F5C4E]">
                {totalPresent.toLocaleString()}
                <span className="ml-1 text-[12px] font-normal text-[#64748B]">
                  {totalClasses > 0 ? `(${attendancePct}%)` : ''}
                </span>
              </div>
            </div>
            <div className="p-4 border-l sm:border-l-0 border-[#E2E6EC]">
              <div className="text-[12px] text-[#64748B]">Approved</div>
              <div className="mt-1 text-[22px] font-semibold font-mono tabular-nums text-[#15803D]">
                {approvedCount}
              </div>
            </div>
            <div className="p-4 sm:border-l lg:border-l-0 border-[#E2E6EC]">
              <div className="text-[12px] text-[#64748B]">Maintenance</div>
              <div className="mt-1 text-[22px] font-semibold font-mono tabular-nums text-[#B45309]">
                {maintenanceCount}
              </div>
            </div>
            <div className="p-4 border-l sm:border-l lg:border-l-0 border-[#E2E6EC]">
              <div className="text-[12px] text-[#64748B]">Rejected</div>
              <div className="mt-1 text-[22px] font-semibold font-mono tabular-nums text-[#B91C1C]">
                {rejectedCount}
              </div>
            </div>
          </div>

          {/* Class-wise Attendance Table */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#E2E6EC]">
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                Class-Wise Enrollment &amp; Present Students
              </h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                Submitted by the School Principal via the EMIS portal.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                    <th className="py-3 px-6">Class</th>
                    <th className="py-3 px-4 text-right">Total Students</th>
                    <th className="py-3 px-4 text-right">Present</th>
                    <th className="py-3 px-4 text-right">Attendance %</th>
                    <th className="py-3 px-6">Assigned Teacher</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F4] text-[13px]">
                  {school.classesData.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-6 text-center text-[#64748B]">
                        No class-wise attendance records submitted yet.
                      </td>
                    </tr>
                  ) : (
                    school.classesData.map((row) => {
                      const pct =
                        row.totalStudents > 0
                          ? Math.round((row.presentStudents / row.totalStudents) * 100)
                          : 0;
                      return (
                        <tr key={row.id} className="hover:bg-[#F6F7F9]">
                          <td className="py-3 px-6 font-medium text-[#0F172A]">{row.className}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F172A]">
                            {row.totalStudents}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F5C4E]">
                            {row.presentStudents}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F172A]">
                            {pct}%
                          </td>
                          <td className="py-3 px-6 text-[#4E5B6B]">
                            {row.teacherAssigned || '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {school.classesData.length > 0 && (
                  <tfoot>
                    <tr className="bg-[#FAFBFD] border-t border-[#E2E6EC] font-semibold text-[13px]">
                      <td className="py-3 px-6">{totalClasses} Classes</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {classesEnrollment}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F5C4E]">
                        {totalPresent}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F5C4E]">
                        {attendancePct}%
                      </td>
                      <td className="py-3 px-6" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Monitoring Indicators Review */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-[#0F172A]">
                  Monitoring Indicators Review
                </h2>
                <p className="text-[12px] text-[#64748B] mt-0.5">
                  Approve indicators, flag Maintenance Required or Rejected, and record exact fault places.
                </p>
              </div>
              {onUpdateSchool && (
                <button
                  type="button"
                  onClick={() => onNotify('Indicator statuses saved')}
                  className="no-print min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#EAF3F1] text-[#0F5C4E] text-[12px] font-medium cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Auto-Saved
                </button>
              )}
            </div>
            <div className="divide-y divide-[#EEF0F4]">
              {school.indicators.map((ind) => (
                <div
                  key={ind.id}
                  className="p-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start"
                >
                  <div className="lg:col-span-4">
                    <div className="text-[14px] font-medium text-[#0F172A]">{ind.label}</div>
                    <div className="text-[12px] text-[#64748B] mt-0.5">
                      {ind.category}
                      {ind.reviewedBy ? ` · Reviewed by ${ind.reviewedBy}` : ''}
                      {ind.updatedAt ? ` · ${formatDisplayDate(ind.updatedAt)}` : ''}
                    </div>
                  </div>
                  <div className="lg:col-span-2">
                    {onUpdateSchool ? (
                      <select
                        value={ind.status}
                        onChange={(e) =>
                          handleIndicatorReviewChange(
                            ind.id,
                            'status',
                            e.target.value as IndicatorStatus
                          )
                        }
                        aria-label={`Status for ${ind.label}`}
                        className="w-full min-h-[40px] px-2.5 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md font-medium"
                      >
                        <option value="Approved">Approved</option>
                        <option value="Maintenance Required">Maintenance Required</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Pending">Pending</option>
                      </select>
                    ) : (
                      <IndicatorStatusText status={ind.status} />
                    )}
                  </div>
                  <div className="lg:col-span-3">
                    {onUpdateSchool ? (
                      <input
                        type="text"
                        value={ind.faultArea}
                        onChange={(e) =>
                          handleIndicatorReviewChange(ind.id, 'faultArea', e.target.value)
                        }
                        placeholder="Exact place / fault area"
                        className="w-full min-h-[40px] px-3 py-1.5 text-[13px] border border-[#CBD3DE] rounded-md"
                      />
                    ) : (
                      <span className="text-[13px] text-[#0F172A]">{ind.faultArea || '—'}</span>
                    )}
                  </div>
                  <div className="lg:col-span-3">
                    {onUpdateSchool ? (
                      <input
                        type="text"
                        value={ind.remarks}
                        onChange={(e) =>
                          handleIndicatorReviewChange(ind.id, 'remarks', e.target.value)
                        }
                        placeholder="Remarks / findings"
                        className="w-full min-h-[40px] px-3 py-1.5 text-[13px] border border-[#CBD3DE] rounded-md"
                      />
                    ) : (
                      <span className="text-[13px] text-[#4E5B6B]">{ind.remarks || '—'}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Monitor Visit History for this School */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#E2E6EC]">
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                Monitor Visit History ({sortedVisits.length})
              </h2>
            </div>
            {sortedVisits.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[#64748B]">
                No monitor visits recorded for this school yet.
              </div>
            ) : (
              <div className="divide-y divide-[#EEF0F4]">
                {sortedVisits.map((v) => (
                  <div key={v.id} className="p-4 sm:px-6 space-y-1.5 text-[13px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#0F172A]">
                        {v.monitorName} · {v.purpose}
                      </span>
                      <span className="font-mono tabular-nums text-[12px] text-[#64748B]">
                        {formatDisplayDate(v.visitDate)} at {v.visitTime}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums text-[12px]">
                      <span className="text-[#15803D]">{v.approvedCount} approved</span>
                      <span className="text-[#CBD3DE]">·</span>
                      <span className="text-[#B45309]">{v.maintenanceCount} maintenance</span>
                      {v.rejectedCount > 0 && (
                        <>
                          <span className="text-[#CBD3DE]">·</span>
                          <span className="text-[#B91C1C]">{v.rejectedCount} rejected</span>
                        </>
                      )}
                      <span className="text-[#CBD3DE]">·</span>
                      <span className="text-[#4E5B6B]">
                        {v.presentStudentsSnapshot}/{v.totalEnrollmentSnapshot} present ({v.totalClassesSnapshot} classes)
                      </span>
                    </div>
                    {v.faultAreas.length > 0 && (
                      <div className="text-[12px] text-[#B45309]">
                        Fault places: {v.faultAreas.join(', ')}
                      </div>
                    )}
                    {v.summaryNotes && (
                      <p className="text-[#4E5B6B]">{v.summaryNotes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Staff Roster */}
      {tab === 'staff' && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">Assigned Staff Roster</h2>
              <p className="text-[13px] text-[#4E5B6B] mt-0.5">
                Teaching, administrative, and support personnel at {school.name}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAddStaff(school.id)}
              className="no-print min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Staff
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                  <th className="py-3 px-6">Name &amp; ID</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Subject / Qualification</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Joined</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="no-print py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF0F4] text-[14px]">
                {staff.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 px-6 text-center text-[#64748B]">
                      No staff members assigned to this school yet.
                    </td>
                  </tr>
                ) : (
                  staff.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F6F7F9]">
                      <td className="py-3.5 px-6">
                        <div className="font-medium text-[#0F172A]">{m.fullName}</div>
                        <div className="text-[12px] font-mono tabular-nums text-[#64748B]">
                          {m.employeeCode}
                          {m.cnic ? ` · CNIC: ${m.cnic}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[13px] text-[#0F172A]">{m.designation}</td>
                      <td className="py-3.5 px-4">
                        <div className="text-[13px] text-[#0F172A]">{m.subject || '—'}</div>
                        <div className="text-[12px] text-[#64748B]">{m.qualification || '—'}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] whitespace-nowrap">
                        {m.phone ? (
                          <a href={`tel:${m.phone}`} className="text-[#0F5C4E] hover:underline">
                            {m.phone}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-[#4E5B6B] whitespace-nowrap">
                        {formatDisplayDate(m.joiningDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <AttendanceStatusText status={m.status} />
                      </td>
                      <td className="no-print py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onEditStaff(m)}
                          aria-label={`Edit ${m.fullName}`}
                          className="p-2 rounded text-[#4E5B6B] hover:text-[#0F172A] hover:bg-[#EEF0F4] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStaff(m.id)}
                          aria-label={`Delete ${m.fullName}`}
                          className="p-2 rounded text-[#4E5B6B] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/50 cursor-pointer ml-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: 5-Slot School Photo Gallery + Downloads */}
      {tab === 'photos' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                School Photo &amp; Register Set ({sortedPhotos.length} Uploaded)
              </h2>
              <p className="text-[13px] text-[#4E5B6B] mt-0.5">
                Core photos (Main Gate, Building, Boundary Wall, Washroom), optional extra photos, and Teacher Attendance / Visit Register photos with last marked dates.
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              {sortedPhotos.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadAllZip}
                  disabled={zipping}
                  className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  {zipping ? 'Building ZIP...' : `Download All (${sortedPhotos.length})`}
                </button>
              )}
              <button
                type="button"
                onClick={() => onAddPhoto(school.id)}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4" />
                Upload Up to 5 Pics
              </button>
            </div>
          </div>

          {/* 5 Primary Photo Slots */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {FIVE_SLOTS.map((slot, index) => {
              const photo = sortedPhotos[index];
              if (photo) {
                return (
                  <div
                    key={photo.id}
                    className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenPhoto(photo.id)}
                      className="aspect-[4/3] w-full overflow-hidden bg-[#EEF0F4] cursor-pointer block"
                    >
                      <PhotoImage
                        photo={photo}
                        className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-200"
                      />
                    </button>
                    <div className="p-3 flex flex-col flex-1">
                      <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                        Slot {slot.slot} · {formatDisplayDate(photo.captureDate)}
                      </div>
                      <div className="mt-1 text-[13px] font-medium text-[#0F172A] line-clamp-1">
                        {photo.title}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                        {photo.uploadedByRole === 'monitor'
                          ? `Monitor: ${photo.uploadedByName}`
                          : `School: ${photo.uploadedByName}`}
                      </div>
                      <div className="no-print mt-auto pt-2.5 flex items-center justify-between text-[12px] border-t border-[#F0F2F5]">
                        <VerificationStatusText status={photo.verificationStatus || 'Pending'} />
                        <button
                          type="button"
                          onClick={() => handleDownloadOne(photo)}
                          aria-label={`Download ${photo.title}`}
                          className="inline-flex items-center gap-1 font-medium text-[#0F5C4E] hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }
              return (
                <button
                  key={slot.slot}
                  type="button"
                  onClick={() => onAddPhoto(school.id, slot.category)}
                  className="no-print border-2 border-dashed border-[#CBD3DE] hover:border-[#0F5C4E] bg-[#FAFBFD] hover:bg-[#EAF3F1]/40 rounded-lg p-5 flex flex-col items-center justify-center text-center min-h-[180px] transition-colors cursor-pointer"
                >
                  <Plus className="w-5 h-5 text-[#0F5C4E] mb-2" />
                  <span className="text-[13px] font-medium text-[#0F172A]">{slot.label}</span>
                  <span className="text-[11px] text-[#64748B] mt-1">Tap to add photo</span>
                </button>
              );
            })}
          </div>

          {/* Additional Photos if more than 5 */}
          {sortedPhotos.length > 5 && (
            <div className="space-y-3 pt-4 border-t border-[#E2E6EC]">
              <h3 className="text-[15px] font-semibold text-[#0F172A]">
                Additional Historical Photos ({sortedPhotos.length - 5})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {sortedPhotos.slice(5).map((photo) => (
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
                    <div className="p-4 flex flex-col flex-1">
                      <div className="text-[12px] font-mono tabular-nums text-[#64748B]">
                        {formatDisplayDate(photo.captureDate)} · {photo.category}
                      </div>
                      <h4 className="mt-1 text-[14px] font-semibold text-[#0F172A]">{photo.title}</h4>
                      <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                        {photo.uploadedByRole === 'monitor'
                          ? `Monitor: ${photo.uploadedByName}`
                          : `School: ${photo.uploadedByName}`}
                      </div>
                      <div className="no-print mt-auto pt-3 flex items-center justify-between text-[12px] border-t border-[#F0F2F5]">
                        <VerificationStatusText status={photo.verificationStatus || 'Pending'} />
                        <button
                          type="button"
                          onClick={() => handleDownloadOne(photo)}
                          className="inline-flex items-center gap-1 font-medium text-[#0F5C4E] hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
