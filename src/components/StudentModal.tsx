import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Trash2, Upload, X } from 'lucide-react';
import type { School, StudentRecord } from '../types/mne';
import {
  compressImageFile,
  deletePhotoData,
  formatBForm,
  generateId,
  getPhotoData,
  savePhotoData,
} from '../utils/storage';

const STANDARD_CLASSES = [
  'Nursery',
  'Prep / KG',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
];

interface StudentModalProps {
  open: boolean;
  schools: School[];
  existingStudents: StudentRecord[];
  initialStudent: StudentRecord | null;
  defaultSchoolId?: string;
  lockSchool?: boolean;
  onClose: () => void;
  onSave: (record: StudentRecord) => void;
}

export function StudentModal({
  open,
  schools,
  existingStudents,
  initialStudent,
  defaultSchoolId,
  lockSchool = false,
  onClose,
  onSave,
}: StudentModalProps) {
  const [schoolId, setSchoolId] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [studentName, setStudentName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [className, setClassName] = useState('Grade 1');
  const [customClass, setCustomClass] = useState('');
  const [bFormNo, setBFormNo] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [picRemoved, setPicRemoved] = useState(false);
  const [pendingUploadUrl, setPendingUploadUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedSchool = useMemo(
    () => schools.find((s) => s.id === schoolId) || null,
    [schools, schoolId]
  );

  const classOptions = useMemo(() => {
    const fromSchool = (selectedSchool?.classesData || [])
      .map((r) => r.className.trim())
      .filter(Boolean);
    return Array.from(new Set([...fromSchool, ...STANDARD_CLASSES]));
  }, [selectedSchool]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setPicRemoved(false);
    setPendingUploadUrl(null);

    if (initialStudent) {
      setSchoolId(initialStudent.schoolId);
      setRegistrationNo(initialStudent.registrationNo);
      setStudentName(initialStudent.studentName);
      setFatherName(initialStudent.fatherName);
      setBFormNo(initialStudent.bFormNo);

      const sch = schools.find((s) => s.id === initialStudent.schoolId);
      const opts = new Set([
        ...(sch?.classesData || []).map((r) => r.className.trim()),
        ...STANDARD_CLASSES,
      ]);
      if (opts.has(initialStudent.className)) {
        setClassName(initialStudent.className);
        setCustomClass('');
      } else {
        setClassName('__custom__');
        setCustomClass(initialStudent.className);
      }

      if (initialStudent.picStorageKey) {
        getPhotoData(initialStudent.picStorageKey).then((url) => {
          setPreviewDataUrl(url);
        });
      } else {
        setPreviewDataUrl(null);
      }
    } else {
      const targetSchoolId = defaultSchoolId || schools[0]?.id || '';
      setSchoolId(targetSchoolId);
      setRegistrationNo('');
      setStudentName('');
      setFatherName('');
      const targetSchool = schools.find((s) => s.id === targetSchoolId);
      setClassName(targetSchool?.classesData?.[0]?.className || 'Grade 1');
      setCustomClass('');
      setBFormNo('');
      setPreviewDataUrl(null);
    }
  }, [open, initialStudent, defaultSchoolId, schools]);

  if (!open) return null;

  const regDigits = registrationNo.replace(/\D/g, '');
  const duplicateReg =
    regDigits.length > 0 &&
    existingStudents.some(
      (st) => st.id !== initialStudent?.id && st.registrationNo === regDigits
    );

  const bFormDigits = bFormNo.replace(/\D/g, '');
  const duplicateBForm =
    bFormDigits.length === 13 &&
    existingStudents.some(
      (st) =>
        st.id !== initialStudent?.id &&
        st.bFormNo.replace(/\D/g, '') === bFormDigits
    );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be smaller than 10 MB.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const compressed = await compressImageFile(file, 480, 0.82);
      setPendingUploadUrl(compressed.dataUrl);
      setPreviewDataUrl(compressed.dataUrl);
      setPicRemoved(false);
    } catch {
      setError('Could not read the selected image.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePic = () => {
    setPreviewDataUrl(null);
    setPendingUploadUrl(null);
    setPicRemoved(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!schoolId) {
      setError('Please select a school.');
      return;
    }
    if (!regDigits) {
      setError('Registration No is required (digits only).');
      return;
    }
    if (duplicateReg) {
      setError(`Registration No "${regDigits}" is already assigned to another student.`);
      return;
    }
    if (!studentName.trim()) {
      setError('Student Name is required.');
      return;
    }
    if (!fatherName.trim()) {
      setError('Father Name is required.');
      return;
    }
    const finalClass = className === '__custom__' ? customClass.trim() : className.trim();
    if (!finalClass) {
      setError('Class is required.');
      return;
    }
    if (bFormDigits.length !== 13) {
      setError('B-Form No must be 13 digits (format: XXXXX-XXXXXXX-X).');
      return;
    }
    if (duplicateBForm) {
      setError(`B-Form No "${formatBForm(bFormDigits)}" is already registered for another student.`);
      return;
    }

    setSaving(true);
    try {
      const id = initialStudent?.id || generateId('stu');
      const now = new Date().toISOString();
      let picStorageKey = initialStudent?.picStorageKey;

      if (pendingUploadUrl) {
        const nextKey = `student_pic_${id}`;
        await savePhotoData(nextKey, pendingUploadUrl);
        picStorageKey = nextKey;
      } else if (picRemoved && picStorageKey) {
        await deletePhotoData(picStorageKey);
        picStorageKey = undefined;
      }

      const record: StudentRecord = {
        id,
        schoolId,
        registrationNo: regDigits,
        studentName: studentName.trim(),
        fatherName: fatherName.trim(),
        className: finalClass,
        bFormNo: formatBForm(bFormDigits),
        picStorageKey,
        createdAt: initialStudent?.createdAt || now,
        updatedAt: now,
      };
      onSave(record);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-[#E2E6EC] w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-2 z-10">
          <div>
            <h2 className="text-[16px] font-bold text-[#0F172A]">
              {initialStudent ? 'Edit Student Record' : 'Add Student Record'}
            </h2>
            <p className="text-[12px] text-[#64748B]">
              Unique digits-only registration no, student photo, and 13-digit B-Form.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded hover:bg-[#F6F7F9] cursor-pointer"
          >
            <X className="w-5 h-5 text-[#64748B]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-3 py-2.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[12px] text-[#991B1B] font-medium">
              {error}
            </div>
          )}

          {/* Student Photo Upload */}
          <div className="flex items-center gap-4 p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="w-20 h-20 rounded-lg border border-[#CBD3DE] bg-white overflow-hidden flex items-center justify-center shrink-0">
              {previewDataUrl ? (
                <img
                  src={previewDataUrl}
                  alt="Student preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-6 h-6 text-[#94A3B8]" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div className="text-[12px] font-semibold text-[#334155]">Student Picture</div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0F5C4E] bg-white text-[#0F5C4E] text-[12px] font-semibold hover:bg-[#EAF3F1] cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Processing...' : previewDataUrl ? 'Change Photo' : 'Upload Photo'}
                </button>
                {previewDataUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePic}
                    className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#FECACA] text-[#B91C1C] text-[12px] font-medium hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#64748B]">JPG, PNG, or WebP · automatically resized for mobile.</p>
            </div>
          </div>

          {/* School Selector */}
          <div>
            <label className="block text-[12px] font-semibold text-[#334155] mb-1">
              School *
            </label>
            <select
              value={schoolId}
              disabled={lockSchool}
              onChange={(e) => setSchoolId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white disabled:bg-[#F8FAFC] focus:outline-none focus:border-[#0F5C4E]"
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.completeCode || s.emisCode} — {s.name} ({s.district})
                </option>
              ))}
            </select>
          </div>

          {/* Registration No (Only Digits, Globally Unique) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[12px] font-semibold text-[#334155]">
                Unique Registration No (Digits Only) *
              </label>
              {regDigits && (
                <span
                  className={`text-[11px] font-semibold ${
                    duplicateReg ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                >
                  {duplicateReg ? 'Already taken' : 'Unique'}
                </span>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={registrationNo}
              onChange={(e) => setRegistrationNo(e.target.value.replace(/\D/g, ''))}
              placeholder="e.g. 10045"
              className={`w-full min-h-[42px] px-3 py-2 rounded-md border text-[14px] font-mono tabular-nums focus:outline-none ${
                duplicateReg
                  ? 'border-[#DC2626] bg-[#FEF2F2]/40'
                  : 'border-[#CBD3DE] focus:border-[#0F5C4E]'
              }`}
            />
          </div>

          {/* Student Name & Father Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Student Name *
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Full student name"
                className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0F5C4E]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Father Name *
              </label>
              <input
                type="text"
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                placeholder="Father's full name"
                className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0F5C4E]"
              />
            </div>
          </div>

          {/* Class & B-Form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Class *
              </label>
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] bg-white focus:outline-none focus:border-[#0F5C4E]"
              >
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
                <option value="__custom__">Other (Type Custom)</option>
              </select>
              {className === '__custom__' && (
                <input
                  type="text"
                  value={customClass}
                  onChange={(e) => setCustomClass(e.target.value)}
                  placeholder="Enter class name"
                  className="mt-2 w-full min-h-[40px] px-3 py-1.5 rounded-md border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0F5C4E]"
                />
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[12px] font-semibold text-[#334155]">
                  B-Form No (13 Digits) *
                </label>
                {bFormDigits.length === 13 && (
                  <span
                    className={`text-[11px] font-semibold ${
                      duplicateBForm ? 'text-[#B91C1C]' : 'text-[#15803D]'
                    }`}
                  >
                    {duplicateBForm ? 'Duplicate' : 'Unique'}
                  </span>
                )}
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={bFormNo}
                onChange={(e) => setBFormNo(formatBForm(e.target.value))}
                placeholder="XXXXX-XXXXXXX-X"
                maxLength={15}
                className={`w-full min-h-[42px] px-3 py-2 rounded-md border text-[13px] font-mono tabular-nums focus:outline-none ${
                  duplicateBForm
                    ? 'border-[#DC2626] bg-[#FEF2F2]/40'
                    : 'border-[#CBD3DE] focus:border-[#0F5C4E]'
                }`}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EEF0F4]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium text-[#334155] hover:bg-[#F6F7F9] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : initialStudent ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
