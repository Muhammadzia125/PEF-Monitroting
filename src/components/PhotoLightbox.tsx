import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  MapPin,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { PhotoLog, PhotoVerificationStatus, School } from '../types/mne';
import { downloadSinglePhoto, formatCoords, formatDisplayDate, getMapLink, todayIso } from '../utils/storage';
import { EvaluationStatusText, PhotoImage, VerificationStatusText } from './StatusText';

interface PhotoLightboxProps {
  photo: PhotoLog | null;
  school: School | undefined;
  isAdmin: boolean;
  verifierName?: string;
  onClose: () => void;
  onEdit: (photo: PhotoLog) => void;
  onDelete: (photoId: string) => void;
  onVerify: (
    photoId: string,
    status: PhotoVerificationStatus,
    faultArea: string,
    remarks: string,
    verifiedBy: string,
    verifiedAt: string
  ) => void;
  onOpenSchool: (schoolId: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
  onNotify: (msg: string) => void;
}

export function PhotoLightbox({
  photo,
  school,
  isAdmin,
  verifierName,
  onClose,
  onEdit,
  onDelete,
  onVerify,
  onOpenSchool,
  onPrev,
  onNext,
  onNotify,
}: PhotoLightboxProps) {
  const [statusDraft, setStatusDraft] = useState<PhotoVerificationStatus>('Pending');
  const [faultAreaDraft, setFaultAreaDraft] = useState('');
  const [remarksDraft, setRemarksDraft] = useState('');

  useEffect(() => {
    if (!photo) return;
    setStatusDraft(photo.verificationStatus || 'Pending');
    setFaultAreaDraft(photo.faultArea || '');
    setRemarksDraft(photo.verificationRemarks || '');
  }, [photo]);

  useEffect(() => {
    if (!photo) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && onPrev) onPrev();
      if (e.key === 'ArrowRight' && onNext) onNext();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [photo, onClose, onPrev, onNext]);

  if (!photo) return null;

  const mapLink = getMapLink(photo.latitude, photo.longitude);

  const handleSaveVerification = () => {
    onVerify(
      photo.id,
      statusDraft,
      faultAreaDraft.trim(),
      remarksDraft.trim(),
      verifierName || 'Monitor',
      todayIso()
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-5xl bg-white rounded-lg overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12 max-h-[94vh]"
      >
        {/* Photo Stage */}
        <div className="lg:col-span-7 bg-[#0F172A] relative flex items-center justify-center min-h-[240px] lg:min-h-[540px]">
          <PhotoImage photo={photo} className="w-full h-full max-h-[55vh] lg:max-h-[82vh] object-contain" />
          {onPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/55 text-white hover:bg-black/80 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          {onNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/55 text-white hover:bg-black/80 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Metadata & Monitor Verification Sidebar */}
        <div className="lg:col-span-5 flex flex-col max-h-[94vh] overflow-y-auto bg-white">
          <div className="px-5 py-3.5 border-b border-[#E2E6EC] flex items-center justify-between shrink-0">
            <div className="text-[12px] font-mono tabular-nums text-[#64748B]">
              {formatDisplayDate(photo.captureDate)} ·{' '}
              <span className="font-sans">
                {photo.uploadedByRole === 'monitor' ? 'Monitor Visit Photo' : 'School Submission'}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo viewer"
              className="p-1.5 rounded text-[#4E5B6B] hover:text-[#0F172A] hover:bg-[#EEF0F4] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-4 flex-1">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#64748B]">{photo.category}</span>
                <VerificationStatusText status={photo.verificationStatus || 'Pending'} />
              </div>
              <h2 className="mt-1 text-[18px] font-semibold text-[#0F172A] leading-snug">
                {photo.title}
              </h2>
              {school && (
                <div className="mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSchool(school.id);
                    }}
                    className="text-[13px] font-medium text-[#0F5C4E] hover:underline cursor-pointer text-left"
                  >
                    {school.name}
                  </button>
                  <div className="text-[12px] font-mono tabular-nums text-[#64748B]">
                    {school.completeCode || school.emisCode} ·{' '}
                    <span className="font-sans font-semibold text-[#0F5C4E]">{school.category}</span> ·{' '}
                    <span className="font-sans">{school.phase}</span> · EMIS {school.emisCode}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#EEF0F4] space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Uploaded By</span>
                <span className="text-[#0F172A] font-medium">{photo.uploadedByName || photo.inspectorName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748B]">Condition Rating</span>
                <EvaluationStatusText status={photo.evaluationRating} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#64748B]">GPS Tag</span>
                <div className="flex items-center gap-1.5 font-mono tabular-nums text-[#0F172A]">
                  <MapPin className="w-3.5 h-3.5 text-[#0F5C4E]" />
                  <span>{formatCoords(photo.latitude, photo.longitude)}</span>
                  {mapLink && (
                    <a
                      href={mapLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0F5C4E]"
                      title="Open on Google Maps"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
              {photo.description && (
                <p className="pt-2 text-[13px] text-[#334155] leading-relaxed">
                  {photo.description}
                </p>
              )}
            </div>

            {/* Monitor Verification Box */}
            {isAdmin ? (
              <div className="p-4 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-[13px] font-semibold text-[#0F172A]">
                    Monitor Verification Decision
                  </div>
                  {photo.verifiedBy && (
                    <span className="text-[11px] text-[#64748B]">
                      {photo.verifiedBy} · {formatDisplayDate(photo.verifiedAt)}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-[12px] text-[#4E5B6B] mb-1">Status</label>
                  <select
                    value={statusDraft}
                    onChange={(e) => setStatusDraft(e.target.value as PhotoVerificationStatus)}
                    className="w-full min-h-[40px] px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md font-medium"
                  >
                    <option value="Verified">Verified</option>
                    <option value="Maintenance Required">Maintenance Required</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Other">Other</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] text-[#4E5B6B] mb-1">
                    Fault Place / Area (optional)
                  </label>
                  <input
                    type="text"
                    value={faultAreaDraft}
                    onChange={(e) => setFaultAreaDraft(e.target.value)}
                    placeholder="e.g. Water Pump, Room 4 Roof, Washroom"
                    className="w-full min-h-[40px] px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-[12px] text-[#4E5B6B] mb-1">
                    Monitor Remarks
                  </label>
                  <textarea
                    rows={2}
                    value={remarksDraft}
                    onChange={(e) => setRemarksDraft(e.target.value)}
                    placeholder="Explain verification, rejection reason, or maintenance needed..."
                    className="w-full px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSaveVerification}
                  className="w-full min-h-[42px] px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer"
                >
                  Save Verification Status
                </button>
              </div>
            ) : (
              <div className="p-4 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg space-y-1.5 text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0F172A]">Monitor Decision</span>
                  <VerificationStatusText status={photo.verificationStatus || 'Pending'} />
                </div>
                {photo.verifiedBy && (
                  <div className="text-[12px] text-[#64748B]">
                    Reviewed by {photo.verifiedBy} on {formatDisplayDate(photo.verifiedAt)}
                  </div>
                )}
                {photo.faultArea && (
                  <div className="text-[12px] text-[#334155]">
                    <strong>Area:</strong> {photo.faultArea}
                  </div>
                )}
                {photo.verificationRemarks && (
                  <div className="text-[12px] text-[#334155]">
                    <strong>Remarks:</strong> {photo.verificationRemarks}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-[#E2E6EC] flex flex-wrap items-center gap-2 justify-between shrink-0">
            <button
              type="button"
              onClick={async () => {
                const ok = await downloadSinglePhoto(photo, school?.name);
                onNotify(ok ? `Downloaded "${photo.title}"` : 'Download unavailable');
              }}
              className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Download
            </button>
            <button
              type="button"
              onClick={() => onEdit(photo)}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-[#CBD3DE] text-[13px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                onDelete(photo.id);
                onClose();
              }}
              aria-label="Delete photo"
              className="min-h-[42px] inline-flex items-center justify-center p-2 rounded-md text-[#B91C1C] hover:bg-[#FEE2E2]/60 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
