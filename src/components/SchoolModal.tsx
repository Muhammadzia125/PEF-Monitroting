import React, { useEffect, useMemo, useState } from 'react';
import { Crosshair, ExternalLink, Plus, X } from 'lucide-react';
import type {
  AdminAccount,
  DistrictEntry,
  EvaluationStatus,
  GenderType,
  School,
  SchoolCategory,
  SchoolLevel,
  SchoolShift,
  SchoolUtilities,
} from '../types/mne';
import { getDistrictsForProvince, getProvincesFromDistricts } from '../data/pakistanGeo';
import { createDefaultInfrastructure } from '../data/pefPolicies';
import { createDefaultIndicators, DEFAULT_PHASES, SCHOOL_CATEGORIES } from '../data/seedData';
import {
  checkAccountUniqueness,
  formatContactPhone,
  hashSecret,
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  validatePasswordStrength,
} from '../utils/security';
import {
  generateId,
  getMapLink,
  getOsmMapLink,
  parseLatLngInput,
  todayIso,
} from '../utils/storage';

interface SchoolModalProps {
  open: boolean;
  initialSchool: School | null;
  districts: DistrictEntry[];
  existingAdmins?: AdminAccount[];
  existingSchools?: School[];
  onQuickAddDistrict: (name: string) => void;
  onQuickAddTehsil: (districtName: string, tehsilName: string) => void;
  onClose: () => void;
  onSave: (school: School) => void;
}

const DEFAULT_UTILITIES: SchoolUtilities = {
  electricity: true,
  drinkingWater: true,
  boundaryWall: true,
  washrooms: true,
  scienceLab: false,
  library: false,
};

export function SchoolModal({
  open,
  initialSchool,
  districts,
  existingAdmins = [],
  existingSchools = [],
  onQuickAddDistrict,
  onQuickAddTehsil,
  onClose,
  onSave,
}: SchoolModalProps) {
  const [name, setName] = useState('');
  const [emisCode, setEmisCode] = useState('');
  const [completeCode, setCompleteCode] = useState('');
  const [category, setCategory] = useState<SchoolCategory>('FAS');
  const [phase, setPhase] = useState('Phase-1');
  const [level, setLevel] = useState<SchoolLevel>('Primary');
  const [shift, setShift] = useState<SchoolShift>('Morning');
  const [genderType, setGenderType] = useState<GenderType>('Co-Education');
  const [province, setProvince] = useState('Punjab');
  const [district, setDistrict] = useState('');
  const [tehsil, setTehsil] = useState('');
  const [unionCouncil, setUnionCouncil] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [coordPasteInput, setCoordPasteInput] = useState('');
  const [establishedYear, setEstablishedYear] = useState('');
  const [enrollment, setEnrollment] = useState('0');
  const [classrooms, setClassrooms] = useState('0');
  const [functionalClassrooms, setFunctionalClassrooms] = useState('0');
  const [principalName, setPrincipalName] = useState('');
  const [principalPhone, setPrincipalPhone] = useState('');
  const [principalEmail, setPrincipalEmail] = useState('');
  const [portalPassword, setPortalPassword] = useState('');
  const [utilities, setUtilities] = useState<SchoolUtilities>(DEFAULT_UTILITIES);
  const [lastInspectionDate, setLastInspectionDate] = useState(todayIso());
  const [status, setStatus] = useState<EvaluationStatus>('Satisfactory');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  const [addingDistrict, setAddingDistrict] = useState(false);
  const [newDistrictText, setNewDistrictText] = useState('');
  const [addingTehsil, setAddingTehsil] = useState(false);
  const [newTehsilText, setNewTehsilText] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setGpsStatus('');
    setGpsLoading(false);
    setCoordPasteInput('');
    setAddingDistrict(false);
    setNewDistrictText('');
    setAddingTehsil(false);
    setNewTehsilText('');

    if (initialSchool) {
      setName(initialSchool.name);
      setEmisCode(initialSchool.emisCode);
      setCompleteCode(initialSchool.completeCode || initialSchool.emisCode);
      setCategory(initialSchool.category || 'FAS');
      setPhase(initialSchool.phase || 'Phase-1');
      setLevel(initialSchool.level);
      setShift(initialSchool.shift);
      setGenderType(initialSchool.genderType);
      setProvince(initialSchool.province || 'Punjab');
      setDistrict(initialSchool.district);
      setTehsil(initialSchool.tehsil);
      setUnionCouncil(initialSchool.unionCouncil);
      setAddress(initialSchool.address);
      setLatitude(initialSchool.latitude !== null ? String(initialSchool.latitude) : '');
      setLongitude(initialSchool.longitude !== null ? String(initialSchool.longitude) : '');
      setEstablishedYear(initialSchool.establishedYear !== null ? String(initialSchool.establishedYear) : '');
      setEnrollment(String(initialSchool.enrollment));
      setClassrooms(String(initialSchool.classrooms));
      setFunctionalClassrooms(String(initialSchool.functionalClassrooms));
      setPrincipalName(initialSchool.principalName);
      setPrincipalPhone(initialSchool.principalPhone);
      setPrincipalEmail(initialSchool.principalEmail);
      setPortalPassword('');
      setUtilities({ ...initialSchool.utilities });
      setLastInspectionDate(initialSchool.lastInspectionDate || todayIso());
      setStatus(initialSchool.status);
      setNotes(initialSchool.notes);
    } else {
      const punjabList = districts.filter((d) => (d.province || 'Punjab') === 'Punjab');
      const firstDist = punjabList[0]?.name || districts[0]?.name || '';
      const firstTehsil = punjabList[0]?.tehsils[0] || districts[0]?.tehsils[0] || '';
      setName('');
      setEmisCode('');
      setCompleteCode('');
      setCategory('FAS');
      setPhase('Phase-1');
      setLevel('Primary');
      setShift('Morning');
      setGenderType('Co-Education');
      setProvince('Punjab');
      setDistrict(firstDist);
      setTehsil(firstTehsil);
      setUnionCouncil('');
      setAddress('');
      setLatitude('');
      setLongitude('');
      setEstablishedYear('');
      setEnrollment('0');
      setClassrooms('0');
      setFunctionalClassrooms('0');
      setPrincipalName('');
      setPrincipalPhone('');
      setPrincipalEmail('');
      setPortalPassword('');
      setUtilities({ ...DEFAULT_UTILITIES });
      setLastInspectionDate(todayIso());
      setStatus('Satisfactory');
      setNotes('');
    }
  }, [open, initialSchool, districts]);

  const provinceOptions = useMemo(() => getProvincesFromDistricts(districts), [districts]);

  const districtOptions = useMemo(() => {
    const names = getDistrictsForProvince(districts, province).map((d) => d.name);
    if (district && !names.includes(district)) names.unshift(district);
    return names;
  }, [districts, province, district]);

  const tehsilOptions = useMemo(() => {
    const match = districts.find(
      (d) => d.name === district && (d.province || 'Punjab') === province
    ) || districts.find((d) => d.name === district);
    const list = match ? [...match.tehsils] : [];
    if (tehsil && !list.includes(tehsil)) list.unshift(tehsil);
    return list;
  }, [districts, province, district, tehsil]);

  if (!open) return null;

  const parsedLat = latitude.trim() === '' ? null : Number(latitude);
  const parsedLng = longitude.trim() === '' ? null : Number(longitude);
  const validCoords =
    parsedLat !== null &&
    parsedLng !== null &&
    !Number.isNaN(parsedLat) &&
    !Number.isNaN(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS is not supported by this browser. You can paste coordinates or a Google Maps link below.');
      return;
    }
    setGpsLoading(true);
    setGpsStatus('Detecting current GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setGpsLoading(false);
        setGpsStatus(`GPS captured automatically (±${Math.round(pos.coords.accuracy)} m accuracy).`);
      },
      (err) => {
        setGpsLoading(false);
        setGpsStatus(err.message || 'Location permission denied. Enter coordinates or paste a Google Maps link.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleApplyPastedCoords = (raw: string) => {
    setCoordPasteInput(raw);
    const parsed = parseLatLngInput(raw);
    if (parsed) {
      setLatitude(parsed.lat.toFixed(6));
      setLongitude(parsed.lng.toFixed(6));
      setGpsStatus(`Extracted coordinates: ${parsed.lat.toFixed(6)}, ${parsed.lng.toFixed(6)}`);
    }
  };

  const handleAddDistrictInline = () => {
    const trimmed = newDistrictText.trim();
    if (!trimmed) return;
    onQuickAddDistrict(trimmed);
    setDistrict(trimmed);
    setTehsil('');
    setNewDistrictText('');
    setAddingDistrict(false);
  };

  const handleAddTehsilInline = () => {
    const trimmed = newTehsilText.trim();
    if (!trimmed || !district.trim()) return;
    onQuickAddTehsil(district.trim(), trimmed);
    setTehsil(trimmed);
    setNewTehsilText('');
    setAddingTehsil(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !emisCode.trim() || !district.trim()) {
      setError('School name, EMIS code, and district are required.');
      return;
    }
    if (
      (parsedLat !== null && (Number.isNaN(parsedLat) || parsedLat < -90 || parsedLat > 90)) ||
      (parsedLng !== null && (Number.isNaN(parsedLng) || parsedLng < -180 || parsedLng > 180))
    ) {
      setError('Enter valid GPS latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }
    const now = new Date().toISOString();
    const cleanEmis = emisCode.trim();
    const cleanComplete = completeCode.trim() || cleanEmis;
    const cleanEmail = normalizeEmail(principalEmail);
    const cleanPhone = principalPhone.trim();
    const rawPass = portalPassword.trim();

    if (cleanEmail && !isValidEmail(cleanEmail)) {
      setError('Enter a valid recovery email address for the school.');
      return;
    }
    if (cleanPhone && !isValidPhone(cleanPhone)) {
      setError('Enter a valid contact phone number (10–13 digits) for OTP recovery.');
      return;
    }

    const conflicts = checkAccountUniqueness({
      admins: existingAdmins,
      schools: existingSchools,
      excludeSchoolId: initialSchool?.id,
      emisCode: cleanEmis,
      completeCode: cleanComplete,
      email: cleanEmail,
      phone: cleanPhone,
    });
    const firstConflict =
      conflicts.emisCode || conflicts.completeCode || conflicts.email || conflicts.phone;
    if (firstConflict) {
      setError(firstConflict);
      return;
    }

    if (!initialSchool && !rawPass) {
      setError('Enter an initial login password for this school (min 6 characters with letters & numbers).');
      return;
    }
    if (rawPass) {
      const check = validatePasswordStrength(rawPass, false);
      if (!check.ok) {
        setError(check.message);
        return;
      }
    }

    const nextPasswordHash = rawPass
      ? await hashSecret(rawPass)
      : initialSchool!.portalPassword;

    const record: School = {
      id: initialSchool?.id || generateId('sch'),
      emisCode: cleanEmis,
      completeCode: cleanComplete,
      category,
      phase: phase.trim() || 'Phase-1',
      portalPassword: nextPasswordHash,
      mustChangePassword: rawPass ? true : initialSchool?.mustChangePassword,
      securityQuestion: initialSchool?.securityQuestion,
      securityAnswerHash: initialSchool?.securityAnswerHash,
      recoveryCodeHash: initialSchool?.recoveryCodeHash,
      lastPasswordChange: rawPass ? todayIso() : initialSchool?.lastPasswordChange,
      name: name.trim(),
      level,
      shift,
      genderType,
      province: province.trim() || 'Punjab',
      district: district.trim(),
      tehsil: tehsil.trim(),
      unionCouncil: unionCouncil.trim(),
      address: address.trim(),
      latitude: parsedLat,
      longitude: parsedLng,
      establishedYear: establishedYear.trim() ? Number(establishedYear) : null,
      enrollment: Math.max(0, Number(enrollment) || 0),
      classrooms: Math.max(0, Number(classrooms) || 0),
      functionalClassrooms: Math.max(0, Number(functionalClassrooms) || 0),
      principalName: principalName.trim(),
      principalPhone: principalPhone.trim(),
      principalEmail: principalEmail.trim(),
      utilities,
      infrastructure: initialSchool?.infrastructure || createDefaultInfrastructure(lastInspectionDate),
      events: initialSchool?.events || [],
      teacherAttendanceRegisterDate: initialSchool?.teacherAttendanceRegisterDate || lastInspectionDate,
      visitRegisterDate: initialSchool?.visitRegisterDate || lastInspectionDate,
      classesData: initialSchool?.classesData || [],
      indicators: initialSchool?.indicators || createDefaultIndicators(lastInspectionDate),
      lastInspectionDate,
      status,
      notes: notes.trim(),
      coverPhotoId: initialSchool?.coverPhotoId,
      createdAt: initialSchool?.createdAt || now,
      updatedAt: now,
    };
    onSave(record);
    onClose();
  };

  const toggleUtility = (key: keyof SchoolUtilities) => {
    setUtilities((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const googleMapsUrl = validCoords ? getMapLink(parsedLat, parsedLng) : null;
  const osmUrl = validCoords ? getOsmMapLink(parsedLat, parsedLng) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="school-modal-title"
        className="w-full max-w-3xl bg-white rounded-lg border border-[#E2E6EC] shadow-xl max-h-[94vh] flex flex-col"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between shrink-0">
          <h2 id="school-modal-title" className="text-[18px] font-semibold text-[#0F172A]">
            {initialSchool ? 'Edit School Record' : 'Register New School'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded text-[#4E5B6B] hover:text-[#0F172A] hover:bg-[#EEF0F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-5 sm:px-6 py-5 space-y-6">
          {error && (
            <div className="px-4 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
              {error}
            </div>
          )}

          {/* Basic Information */}
          <fieldset className="space-y-4">
            <legend className="text-[14px] font-semibold text-[#0F172A] border-b border-[#EEF0F4] pb-2 w-full">
              Basic School Information
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  School Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter any school name"
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30 focus:border-[#0F5C4E]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  School Complete Code *
                </label>
                <input
                  type="text"
                  required
                  value={completeCode}
                  onChange={(e) => setCompleteCode(e.target.value)}
                  placeholder="e.g. 31201460-FAS-P1"
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30 focus:border-[#0F5C4E]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  EMIS / Short Code *
                </label>
                <input
                  type="text"
                  required
                  value={emisCode}
                  onChange={(e) => setEmisCode(e.target.value)}
                  placeholder="31201460"
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30 focus:border-[#0F5C4E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  School Category (FAS / EVS / NSP / PSRap) *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SchoolCategory)}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md font-medium focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                >
                  {SCHOOL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  Phase *
                </label>
                <input
                  type="text"
                  required
                  list="school-phase-options"
                  value={phase}
                  onChange={(e) => setPhase(e.target.value)}
                  placeholder="e.g. Phase-1"
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                />
                <datalist id="school-phase-options">
                  {DEFAULT_PHASES.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Level</label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as SchoolLevel)}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                >
                  <option value="Primary">Primary</option>
                  <option value="Middle">Middle</option>
                  <option value="High">High</option>
                  <option value="Higher Secondary">Higher Secondary</option>
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Shift</label>
                <select
                  value={shift}
                  onChange={(e) => setShift(e.target.value as SchoolShift)}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                >
                  <option value="Morning">Morning</option>
                  <option value="Afternoon">Afternoon</option>
                  <option value="Double Shift">Double Shift</option>
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Gender Type</label>
                <select
                  value={genderType}
                  onChange={(e) => setGenderType(e.target.value as GenderType)}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                >
                  <option value="Co-Education">Co-Education</option>
                  <option value="Boys">Boys</option>
                  <option value="Girls">Girls</option>
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Est. Year</label>
                <input
                  type="number"
                  min={1850}
                  max={2030}
                  value={establishedYear}
                  onChange={(e) => setEstablishedYear(e.target.value)}
                  placeholder="1992"
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono tabular-nums border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                />
              </div>
            </div>
          </fieldset>

          {/* Flexible District / Tehsil + Location & GPS */}
          <fieldset className="space-y-4">
            <legend className="text-[14px] font-semibold text-[#0F172A] border-b border-[#EEF0F4] pb-2 w-full">
              Province, District, Tehsil &amp; GPS Location
            </legend>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Province / Territory *
              </label>
              <select
                value={province}
                onChange={(e) => {
                  const nextProv = e.target.value;
                  setProvince(nextProv);
                  const provDistricts = getDistrictsForProvince(districts, nextProv);
                  const nextDist = provDistricts[0]?.name || '';
                  setDistrict(nextDist);
                  setTehsil(provDistricts[0]?.tehsils[0] || '');
                }}
                className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md"
              >
                {provinceOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* District with inline quick-add */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[13px] font-medium text-[#334155]">District *</label>
                  <button
                    type="button"
                    onClick={() => setAddingDistrict((v) => !v)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    {addingDistrict ? 'Cancel' : 'New District'}
                  </button>
                </div>
                {addingDistrict ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newDistrictText}
                      onChange={(e) => setNewDistrictText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddDistrictInline();
                        }
                      }}
                      placeholder="New district name"
                      autoFocus
                      className="flex-1 min-h-[44px] px-3 py-2 text-[14px] border border-[#0F5C4E] rounded-md focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddDistrictInline}
                      className="min-h-[44px] px-3.5 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    required
                    value={district}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDistrict(next);
                      const entry = districts.find((d) => d.name === next);
                      setTehsil(entry?.tehsils[0] || '');
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                  >
                    {districtOptions.length === 0 && <option value="">Add a district first</option>}
                    {districtOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Tehsil with inline quick-add */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[13px] font-medium text-[#334155]">Tehsil / Zone</label>
                  <button
                    type="button"
                    onClick={() => setAddingTehsil((v) => !v)}
                    disabled={!district}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    {addingTehsil ? 'Cancel' : 'New Tehsil'}
                  </button>
                </div>
                {addingTehsil ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newTehsilText}
                      onChange={(e) => setNewTehsilText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTehsilInline();
                        }
                      }}
                      placeholder={`Tehsil in ${district}`}
                      autoFocus
                      className="flex-1 min-h-[44px] px-3 py-2 text-[14px] border border-[#0F5C4E] rounded-md focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddTehsilInline}
                      className="min-h-[44px] px-3.5 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    value={tehsil}
                    onChange={(e) => setTehsil(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                  >
                    <option value="">Select tehsil</option>
                    {tehsilOptions.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Union Council / Ward</label>
                <input
                  type="text"
                  value={unionCouncil}
                  onChange={(e) => setUnionCouncil(e.target.value)}
                  placeholder="UC-04"
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Street Address / Village</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, landmark, or village name"
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                />
              </div>
            </div>

            {/* GPS Auto-Click & Google Maps Link / Coordinate Paste */}
            <div className="p-4 rounded-lg bg-[#F6F7F9] border border-[#E2E6EC] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#0F172A]">
                  GPS Coordinates &amp; Map Location
                </span>
                <button
                  type="button"
                  onClick={handleCaptureGps}
                  disabled={gpsLoading}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Crosshair className="w-4 h-4" />
                  {gpsLoading ? 'Detecting GPS...' : 'Auto-Detect GPS Location'}
                </button>
              </div>

              <div>
                <label className="block text-[12px] text-[#4E5B6B] mb-1">
                  Paste coordinates (e.g. 29.3956, 71.6836) or a Google Maps link
                </label>
                <input
                  type="text"
                  value={coordPasteInput}
                  onChange={(e) => handleApplyPastedCoords(e.target.value)}
                  placeholder="https://maps.google.com/?q=29.3956,71.6836 or 29.3956, 71.6836"
                  className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#334155] mb-1">Latitude</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="29.39560"
                    className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono tabular-nums bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#334155] mb-1">Longitude</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="71.68360"
                    className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono tabular-nums bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
                  />
                </div>
              </div>

              {gpsStatus && <p className="text-[12px] text-[#0F5C4E] font-medium">{gpsStatus}</p>}

              {validCoords && (
                <div className="flex flex-wrap items-center gap-4 text-[12px] pt-1">
                  {googleMapsUrl && (
                    <a
                      href={googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#0F5C4E] hover:underline"
                    >
                      Verify on Google Maps
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {osmUrl && (
                    <a
                      href={osmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#4E5B6B] hover:underline"
                    >
                      Verify on OpenStreetMap
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </fieldset>

          {/* Capacity & Leadership */}
          <fieldset className="space-y-4">
            <legend className="text-[14px] font-semibold text-[#0F172A] border-b border-[#EEF0F4] pb-2 w-full">
              Enrollment, Rooms &amp; Head Teacher
            </legend>
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Enrollment</label>
                <input
                  type="number"
                  min={0}
                  value={enrollment}
                  onChange={(e) => setEnrollment(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono tabular-nums border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Rooms</label>
                <input
                  type="number"
                  min={0}
                  value={classrooms}
                  onChange={(e) => setClassrooms(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono tabular-nums border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Functional</label>
                <input
                  type="number"
                  min={0}
                  value={functionalClassrooms}
                  onChange={(e) => setFunctionalClassrooms(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono tabular-nums border border-[#CBD3DE] rounded-md"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Head / Principal Name</label>
                <input
                  type="text"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Contact Phone / OTP (Unique)</label>
                <input
                  type="tel"
                  value={principalPhone}
                  onChange={(e) => setPrincipalPhone(formatContactPhone(e.target.value))}
                  placeholder="0300-1234567"
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Recovery Email (Unique)</label>
                <input
                  type="email"
                  value={principalEmail}
                  onChange={(e) => setPrincipalEmail(e.target.value)}
                  placeholder="school@pef-partner.edu.pk"
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                />
              </div>
            </div>
          </fieldset>

          {/* Utilities & Evaluation */}
          <fieldset className="space-y-4">
            <legend className="text-[14px] font-semibold text-[#0F172A] border-b border-[#EEF0F4] pb-2 w-full">
              Utilities &amp; M&amp;E Evaluation
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {(
                [
                  ['electricity', 'Electricity'],
                  ['drinkingWater', 'Drinking Water'],
                  ['boundaryWall', 'Boundary Wall'],
                  ['washrooms', 'Functional Washrooms'],
                  ['scienceLab', 'Science Lab'],
                  ['library', 'Library'],
                ] as [keyof SchoolUtilities, string][]
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 text-[13px] text-[#0F172A] px-3 py-2.5 rounded-md border border-[#E2E6EC] hover:bg-[#F6F7F9] cursor-pointer select-none min-h-[44px]"
                >
                  <input
                    type="checkbox"
                    checked={utilities[key]}
                    onChange={() => toggleUtility(key)}
                    className="rounded border-[#CBD3DE] text-[#0F5C4E] focus:ring-[#0F5C4E]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">
                  {initialSchool
                    ? 'New Login Password (leave blank to keep current)'
                    : `Initial Login Password * (for ${completeCode || emisCode || 'school code'})`}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={portalPassword}
                  onChange={(e) => setPortalPassword(e.target.value)}
                  placeholder={initialSchool ? 'Unchanged' : 'Min 6 chars, letters & numbers'}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#334155] mb-1">Last Inspection Date</label>
                <input
                  type="date"
                  value={lastInspectionDate}
                  onChange={(e) => setLastInspectionDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">Evaluation Standing</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EvaluationStatus)}
                className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md"
              >
                <option value="Satisfactory">Satisfactory</option>
                <option value="Needs Attention">Needs Attention</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">Monitoring Notes</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key findings, repair tickets, or follow-up actions..."
                className="w-full px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
              />
            </div>
          </fieldset>

          <div className="pt-4 border-t border-[#E2E6EC] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer"
            >
              {initialSchool ? 'Save Changes' : 'Save School'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
