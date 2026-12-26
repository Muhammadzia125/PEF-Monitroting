import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import type {
  AdminAccount,
  DistrictEntry,
  IndicatorTemplate,
  MneBackupPayload,
  MonitorVisit,
  PhotoLog,
  School,
  StaffMember,
} from '../types/mne';
import {
  exportIndicatorsCsv,
  exportJsonBackup,
  exportPhotosCsv,
  exportSchoolsCsv,
  exportStaffCsv,
  exportVisitsCsv,
  savePhotoData,
} from '../utils/storage';

interface BackupModalProps {
  open: boolean;
  districts: DistrictEntry[];
  schools: School[];
  staff: StaffMember[];
  photos: PhotoLog[];
  visits: MonitorVisit[];
  admins: AdminAccount[];
  indicatorTemplates: IndicatorTemplate[];
  onClose: () => void;
  onRestore: (
    schools: School[],
    staff: StaffMember[],
    photos: PhotoLog[],
    districts?: DistrictEntry[],
    visits?: MonitorVisit[],
    admins?: AdminAccount[],
    indicatorTemplates?: IndicatorTemplate[]
  ) => void;
  onResetDemo: () => void;
}

export function BackupModal({
  open,
  districts,
  schools,
  staff,
  photos,
  visits,
  admins,
  indicatorTemplates,
  onClose,
  onRestore,
  onResetDemo,
}: BackupModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    setMessage(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<MneBackupPayload>;
      if (!Array.isArray(parsed.schools) || !Array.isArray(parsed.staff) || !Array.isArray(parsed.photos)) {
        setMessage({ type: 'err', text: 'Invalid backup file format.' });
        return;
      }
      if (parsed.photoDataMap && typeof parsed.photoDataMap === 'object') {
        for (const [key, dataUrl] of Object.entries(parsed.photoDataMap)) {
          if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
            await savePhotoData(key, dataUrl);
          }
        }
      }
      onRestore(
        parsed.schools,
        parsed.staff,
        parsed.photos,
        Array.isArray(parsed.districts) ? parsed.districts : undefined,
        Array.isArray(parsed.visits) ? parsed.visits : undefined,
        Array.isArray(parsed.admins) ? parsed.admins : undefined,
        Array.isArray(parsed.indicatorTemplates) ? parsed.indicatorTemplates : undefined
      );
      setMessage({
        type: 'ok',
        text: `Restored ${parsed.schools.length} schools, ${parsed.staff.length} staff, and ${parsed.photos.length} photos.`,
      });
    } catch {
      setMessage({ type: 'err', text: 'Could not parse JSON backup file.' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg bg-white rounded-lg border border-[#E2E6EC] shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between">
          <h2 className="text-[18px] font-semibold text-[#0F172A]">Export &amp; Backup Data</h2>
          <button
            type="button"
            onClick={() => {
              setConfirmReset(false);
              setMessage(null);
              onClose();
            }}
            aria-label="Close modal"
            className="p-1.5 rounded text-[#4E5B6B] hover:text-[#0F172A] hover:bg-[#EEF0F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-[13px] text-[#4E5B6B] leading-relaxed">
            Records and uploaded photos are saved locally in this browser. Export spreadsheets for reporting or download a full JSON backup to transfer your data across devices.
          </p>

          {message && (
            <div
              className={`px-4 py-2.5 rounded-md text-[13px] font-medium ${
                message.type === 'ok'
                  ? 'bg-[#DCFCE7] text-[#166534]'
                  : 'bg-[#FEE2E2] text-[#991B1B]'
              }`}
            >
              {message.text}
            </div>
          )}

          <div className="space-y-2.5">
            <div className="text-[13px] font-semibold text-[#0F172A]">Spreadsheet Exports (CSV)</div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => exportSchoolsCsv(schools)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Schools
              </button>
              <button
                type="button"
                onClick={() => exportStaffCsv(staff, schools)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Staff
              </button>
              <button
                type="button"
                onClick={() => exportPhotosCsv(photos, schools)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Photos
              </button>
              <button
                type="button"
                onClick={() => exportVisitsCsv(visits, schools)}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Visits
              </button>
              <button
                type="button"
                onClick={() => exportIndicatorsCsv(schools)}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border border-[#CBD3DE] text-[12px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Indicators
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EEF0F4] space-y-2.5">
            <div className="text-[13px] font-semibold text-[#0F172A]">Full Backup (JSON + Photos)</div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() =>
                  exportJsonBackup(
                    schools,
                    staff,
                    photos,
                    districts,
                    visits,
                    admins,
                    indicatorTemplates
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Backup
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => handleImport(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Restore Backup
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EEF0F4] flex items-center justify-between gap-4">
            <span className="text-[13px] text-[#4E5B6B]">Restore sample demonstration records</span>
            {confirmReset ? (
              <div className="flex items-center gap-2 text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    onResetDemo();
                    setConfirmReset(false);
                    setMessage({ type: 'ok', text: 'Sample dataset restored.' });
                  }}
                  className="font-medium text-[#B91C1C] hover:underline cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-[#4E5B6B] hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#4E5B6B] hover:text-[#B91C1C] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo Data
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
