import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatCnic } from '../data/pefPolicies';
import type { AttendanceStatus, School, StaffDesignation, StaffMember } from '../types/mne';
import { generateId, todayIso } from '../utils/storage';

interface StaffModalProps {
  open: boolean;
  schools: School[];
  initialStaff: StaffMember | null;
  defaultSchoolId?: string;
  onClose: () => void;
  onSave: (record: StaffMember) => void;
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

export function StaffModal({
  open,
  schools,
  initialStaff,
  defaultSchoolId,
  onClose,
  onSave,
}: StaffModalProps) {
  const [schoolId, setSchoolId] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [cnic, setCnic] = useState('');
  const [designation, setDesignation] = useState<StaffDesignation>('Primary Teacher');
  const [subject, setSubject] = useState('');
  const [qualification, setQualification] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [joiningDate, setJoiningDate] = useState(todayIso());
  const [status, setStatus] = useState<AttendanceStatus>('Present');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialStaff) {
      setSchoolId(initialStaff.schoolId);
      setEmployeeCode(initialStaff.employeeCode);
      setFullName(initialStaff.fullName);
      setCnic(initialStaff.cnic || '');
      setDesignation(initialStaff.designation);
      setSubject(initialStaff.subject);
      setQualification(initialStaff.qualification);
      setPhone(initialStaff.phone);
      setEmail(initialStaff.email);
      setJoiningDate(initialStaff.joiningDate);
      setStatus(initialStaff.status);
      setNotes(initialStaff.notes);
    } else {
      setSchoolId(defaultSchoolId || schools[0]?.id || '');
      setEmployeeCode('');
      setFullName('');
      setCnic('');
      setDesignation('Primary Teacher');
      setSubject('');
      setQualification('');
      setPhone('');
      setEmail('');
      setJoiningDate(todayIso());
      setStatus('Present');
      setNotes('');
    }
  }, [open, initialStaff, defaultSchoolId, schools]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) {
      setError('Select a school for this staff member.');
      return;
    }
    if (!fullName.trim()) {
      setError('Staff member full name is required.');
      return;
    }
    const cnicDigits = cnic.replace(/\D/g, '');
    if (cnicDigits.length !== 13) {
      setError('Enter a valid 13-digit CNIC number (XXXXX-XXXXXXX-X).');
      return;
    }
    if (!phone.trim()) {
      setError('Contact phone number is required.');
      return;
    }

    onSave({
      id: initialStaff?.id || generateId('stf'),
      schoolId,
      employeeCode: employeeCode.trim() || `PEF-${Math.floor(1000 + Math.random() * 9000)}`,
      fullName: fullName.trim(),
      cnic: formatCnic(cnicDigits),
      designation,
      subject: subject.trim(),
      qualification: qualification.trim(),
      phone: phone.trim(),
      email: email.trim(),
      joiningDate: joiningDate || todayIso(),
      status,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl bg-white rounded-lg border border-[#E2E6EC] shadow-xl overflow-hidden my-auto"
      >
        <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
          <h2 className="text-[18px] font-semibold text-[#0F172A]">
            {initialStaff ? 'Edit Staff Record' : 'Add Staff Member (CNIC & Contact)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[13px] font-medium text-[#334155] mb-1">School *</label>
            <select
              value={schoolId}
              onChange={(e) => setSchoolId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.completeCode || s.emisCode} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Nadia Shahzadi"
                className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                CNIC Number * (13 digits)
              </label>
              <input
                type="text"
                required
                inputMode="numeric"
                value={cnic}
                onChange={(e) => setCnic(formatCnic(e.target.value))}
                placeholder="XXXXX-XXXXXXX-X"
                className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Contact Phone *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="w-full min-h-[42px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Designation
              </label>
              <select
                value={designation}
                onChange={(e) => setDesignation(e.target.value as StaffDesignation)}
                className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
              >
                {DESIGNATIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Qualification
              </label>
              <input
                type="text"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                placeholder="e.g. M.A / B.Ed"
                className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Subject / Class Taught
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Mathematics"
                className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Employee Code
              </label>
              <input
                type="text"
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                placeholder="Auto-generated if empty"
                className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
                className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
              >
                <option value="Present">Present</option>
                <option value="On Leave">On Leave</option>
                <option value="Transferred">Transferred</option>
                <option value="Vacant">Vacant</option>
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Joining Date
              </label>
              <input
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Email (optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teacher@school.edu.pk"
                className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#334155] mb-1">Remarks</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional SIS or duty note"
              className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
            >
              {initialStaff ? 'Update Staff' : 'Save Staff'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
