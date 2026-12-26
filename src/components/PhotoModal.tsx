import React, { useEffect, useRef, useState } from 'react';
import { Camera, Crosshair, Trash2, Upload, X } from 'lucide-react';
import { ALL_PHOTO_CATEGORIES } from '../data/pefPolicies';
import type { EvaluationStatus, PhotoCategory, PhotoLog, School } from '../types/mne';
import {
  compressImageFile,
  generateId,
  parseGpsInput,
  savePhotoData,
  todayIso,
} from '../utils/storage';

interface PhotoModalProps {
  open: boolean;
  schools: School[];
  initialPhoto: PhotoLog | null;
  defaultSchoolId?: string;
  defaultCategory?: PhotoCategory;
  uploaderRole: 'school' | 'monitor';
  uploaderName: string;
  lockSchool?: boolean;
  onClose: () => void;
  onSaveBatch: (photos: PhotoLog[]) => void;
}

const MAX_BATCH = 8;

const CATEGORIES: PhotoCategory[] = ALL_PHOTO_CATEGORIES;

const SLOT_DEFAULT_CATEGORIES: PhotoCategory[] = [
  'Main Gate',
  'Building',
  'Boundary Wall',
  'Washroom',
  'Classroom',
  'Drinking Water',
  'Teacher Attendance Register',
  'Visit Register',
];

interface DraftPhotoItem {
  tempId: string;
  dataUrl: string;
  fileName: string;
  fileSizeKB: number;
  width: number;
  height: number;
  title: string;
  category: PhotoCategory;
}

export function PhotoModal({
  open,
  schools,
  initialPhoto,
  defaultSchoolId,
  defaultCategory,
  uploaderRole,
  uploaderName,
  lockSchool,
  onClose,
  onSaveBatch,
}: PhotoModalProps) {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [schoolId, setSchoolId] = useState('');
  const [captureDate, setCaptureDate] = useState(todayIso());
  const [inspectorName, setInspectorName] = useState('');
  const [evaluationRating, setEvaluationRating] = useState<EvaluationStatus>('Satisfactory');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [coordPaste, setCoordPaste] = useState('');
  const [faultArea, setFaultArea] = useState('');
  const [registerDate, setRegisterDate] = useState(todayIso());

  // Edit single photo fields
  const [singleTitle, setSingleTitle] = useState('');
  const [singleCategory, setSingleCategory] = useState<PhotoCategory>('Main Gate');
  const [singlePreview, setSinglePreview] = useState<string | null>(null);
  const [singleMeta, setSingleMeta] = useState<{ fileName: string; fileSizeKB: number; width?: number; height?: number }>({
    fileName: '',
    fileSizeKB: 0,
  });

  // Batch up to 5 photos
  const [drafts, setDrafts] = useState<DraftPhotoItem[]>([]);

  const [processing, setProcessing] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setGpsStatus('');
    setGpsLoading(false);
    setProcessing(false);
    setDragOver(false);
    setCoordPaste('');
    setDrafts([]);

    if (initialPhoto) {
      setSchoolId(initialPhoto.schoolId);
      setSingleTitle(initialPhoto.title);
      setSingleCategory(initialPhoto.category);
      setCaptureDate(initialPhoto.captureDate || todayIso());
      setInspectorName(initialPhoto.inspectorName);
      setEvaluationRating(initialPhoto.evaluationRating);
      setDescription(initialPhoto.description);
      setLatitude(initialPhoto.latitude !== null ? String(initialPhoto.latitude) : '');
      setLongitude(initialPhoto.longitude !== null ? String(initialPhoto.longitude) : '');
      setFaultArea(initialPhoto.faultArea || '');
      setRegisterDate(initialPhoto.registerDate || initialPhoto.captureDate || todayIso());
      setSinglePreview(initialPhoto.imageUrl || null);
      setSingleMeta({
        fileName: initialPhoto.fileName,
        fileSizeKB: initialPhoto.fileSizeKB,
        width: initialPhoto.width,
        height: initialPhoto.height,
      });
    } else {
      const targetSchoolId = defaultSchoolId || schools[0]?.id || '';
      const targetSchool = schools.find((s) => s.id === targetSchoolId);
      setSchoolId(targetSchoolId);
      setCaptureDate(todayIso());
      setInspectorName(uploaderName || '');
      setEvaluationRating('Satisfactory');
      setDescription('');
      setFaultArea('');
      setLatitude(
        targetSchool?.latitude !== null && targetSchool?.latitude !== undefined
          ? String(targetSchool.latitude)
          : ''
      );
      setLongitude(
        targetSchool?.longitude !== null && targetSchool?.longitude !== undefined
          ? String(targetSchool.longitude)
          : ''
      );
      setSingleTitle('');
      setSingleCategory(defaultCategory || 'Main Gate');
      setRegisterDate(todayIso());
      setSinglePreview(null);
      setSingleMeta({ fileName: '', fileSizeKB: 0 });
    }
  }, [open, initialPhoto, defaultSchoolId, defaultCategory, schools, uploaderName]);

  if (!open) return null;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setError('Please select valid image files (JPG, PNG, or WebP).');
      return;
    }

    setError('');
    setProcessing(true);
    try {
      if (initialPhoto) {
        const result = await compressImageFile(files[0], 1280, 0.82);
        setSinglePreview(result.dataUrl);
        setSingleMeta({
          fileName: files[0].name,
          fileSizeKB: result.fileSizeKB,
          width: result.width,
          height: result.height,
        });
      } else {
        const remaining = MAX_BATCH - drafts.length;
        if (remaining <= 0) {
          setError(`You can upload up to ${MAX_BATCH} photos at once for a school.`);
          return;
        }
        const slice = files.slice(0, remaining);
        const newDrafts: DraftPhotoItem[] = [];
        for (let i = 0; i < slice.length; i++) {
          const f = slice[i];
          const result = await compressImageFile(f, 1280, 0.82);
          const idx = drafts.length + i;
          const cat =
            idx === 0 && defaultCategory
              ? defaultCategory
              : SLOT_DEFAULT_CATEGORIES[idx % SLOT_DEFAULT_CATEGORIES.length];
          const cleanedName = f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
          newDrafts.push({
            tempId: generateId('drf'),
            dataUrl: result.dataUrl,
            fileName: f.name,
            fileSizeKB: result.fileSizeKB,
            width: result.width,
            height: result.height,
            title: cleanedName ? cleanedName.slice(0, 60) : `${cat} Photo ${idx + 1}`,
            category: cat,
          });
        }
        setDrafts((prev) => [...prev, ...newDrafts]);
        if (files.length > remaining) {
          setError(`Added first ${remaining} photos (limit is ${MAX_BATCH} photos per upload).`);
        }
      }
    } catch {
      setError('Unable to read one or more selected images.');
    } finally {
      setProcessing(false);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS is not supported in this browser.');
      return;
    }
    setGpsLoading(true);
    setGpsStatus('Reading device GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setGpsLoading(false);
        setGpsStatus(`GPS captured (±${Math.round(pos.coords.accuracy)} m).`);
      },
      (err) => {
        setGpsLoading(false);
        setGpsStatus(err.message || 'Could not read GPS location.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleCoordPaste = (raw: string) => {
    setCoordPaste(raw);
    const parsed = parseGpsInput(raw);
    if (parsed) {
      setLatitude(parsed.lat.toFixed(6));
      setLongitude(parsed.lng.toFixed(6));
      setGpsStatus(`Extracted: ${parsed.lat.toFixed(6)}, ${parsed.lng.toFixed(6)}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !captureDate) {
      setError('School and photo date are required.');
      return;
    }

    const lat = latitude.trim() === '' ? null : Number(latitude);
    const lng = longitude.trim() === '' ? null : Number(longitude);
    if (
      (lat !== null && (Number.isNaN(lat) || lat < -90 || lat > 90)) ||
      (lng !== null && (Number.isNaN(lng) || lng < -180 || lng > 180))
    ) {
      setError('Enter valid GPS latitude and longitude values.');
      return;
    }

    if (initialPhoto) {
      if (!singleTitle.trim()) {
        setError('Photo title is required.');
        return;
      }
      let storageKey = initialPhoto.storageKey;
      let imageUrl = initialPhoto.imageUrl;
      if (singlePreview && singlePreview.startsWith('data:image/')) {
        storageKey = storageKey || `media-${initialPhoto.id}`;
        await savePhotoData(storageKey, singlePreview);
        imageUrl = undefined;
      }
      onSaveBatch([
        {
          ...initialPhoto,
          schoolId,
          title: singleTitle.trim(),
          category: singleCategory,
          captureDate,
          registerDate:
            singleCategory === 'Teacher Attendance Register' || singleCategory === 'Visit Register'
              ? registerDate
              : undefined,
          inspectorName: inspectorName.trim() || uploaderName || 'Field Inspector',
          evaluationRating,
          faultArea: faultArea.trim(),
          description: description.trim(),
          latitude: lat,
          longitude: lng,
          imageUrl,
          storageKey,
          fileName: singleMeta.fileName || initialPhoto.fileName,
          fileSizeKB: singleMeta.fileSizeKB || initialPhoto.fileSizeKB,
          width: singleMeta.width,
          height: singleMeta.height,
        },
      ]);
      onClose();
      return;
    }

    if (drafts.length === 0) {
      setError('Please upload or capture at least 1 photo (up to 5).');
      return;
    }

    const savedRecords: PhotoLog[] = [];
    for (const draft of drafts) {
      const id = generateId('pho');
      const storageKey = `media-${id}`;
      await savePhotoData(storageKey, draft.dataUrl);
      savedRecords.push({
        id,
        schoolId,
        title: draft.title.trim() || `${draft.category} Inspection`,
        category: draft.category,
        captureDate,
        registerDate:
          draft.category === 'Teacher Attendance Register' || draft.category === 'Visit Register'
            ? registerDate
            : undefined,
        inspectorName: inspectorName.trim() || uploaderName || 'Field Inspector',
        uploadedByRole: uploaderRole,
        uploadedByName: uploaderName || inspectorName.trim() || 'User',
        evaluationRating,
        verificationStatus: uploaderRole === 'monitor' ? 'Verified' : 'Pending',
        verificationRemarks: uploaderRole === 'monitor' ? 'Captured during monitor visit.' : '',
        verifiedBy: uploaderRole === 'monitor' ? uploaderName : '',
        verifiedAt: uploaderRole === 'monitor' ? captureDate : '',
        faultArea: faultArea.trim(),
        description: description.trim(),
        latitude: lat,
        longitude: lng,
        storageKey,
        fileName: draft.fileName,
        fileSizeKB: draft.fileSizeKB,
        width: draft.width,
        height: draft.height,
        createdAt: new Date().toISOString(),
      });
    }

    onSaveBatch(savedRecords);
    onClose();
  };

  const handleSchoolChange = (nextSchoolId: string) => {
    setSchoolId(nextSchoolId);
    const sch = schools.find((s) => s.id === nextSchoolId);
    if (sch && !initialPhoto) {
      setLatitude(sch.latitude !== null ? String(sch.latitude) : '');
      setLongitude(sch.longitude !== null ? String(sch.longitude) : '');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="photo-modal-title"
        className="w-full max-w-3xl bg-white rounded-lg border border-[#E2E6EC] shadow-xl max-h-[94vh] flex flex-col"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between shrink-0">
          <div>
            <h2 id="photo-modal-title" className="text-[18px] font-semibold text-[#0F172A]">
              {initialPhoto ? 'Edit Inspection Photo' : 'Upload School & Register Photos (Up to 8)'}
            </h2>
            {!initialPhoto && (
              <p className="text-[12px] text-[#64748B] mt-0.5 tabular-nums">
                {drafts.length} of {MAX_BATCH} photos selected
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded text-[#4E5B6B] hover:text-[#0F172A] hover:bg-[#EEF0F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-5 sm:px-6 py-5 space-y-5">
          {error && (
            <div className="px-4 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
              {error}
            </div>
          )}

          {/* Hidden Inputs: multi-gallery + mobile camera */}
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple={!initialPhoto}
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />

          {/* Photo Picker Area */}
          {initialPhoto ? (
            <div className="space-y-3">
              <div
                onClick={() => galleryInputRef.current?.click()}
                className="border border-[#CBD3DE] rounded-lg overflow-hidden cursor-pointer bg-[#FAFBFD]"
              >
                {singlePreview ? (
                  <img src={singlePreview} alt="Inspection preview" className="w-full max-h-60 object-cover" />
                ) : (
                  <div className="py-8 text-center text-[13px] text-[#4E5B6B]">
                    Tap to replace this inspection photo
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-medium text-[#334155] mb-1">Photo Title *</label>
                  <input
                    type="text"
                    required
                    value={singleTitle}
                    onChange={(e) => setSingleTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#334155] mb-1">Category</label>
                  <select
                    value={singleCategory}
                    onChange={(e) => setSingleCategory(e.target.value as PhotoCategory)}
                    className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFiles(e.dataTransfer.files);
                }}
                className={`border-2 border-dashed rounded-lg p-5 text-center transition-colors ${
                  dragOver ? 'border-[#0F5C4E] bg-[#EAF3F1]' : 'border-[#CBD3DE] bg-[#FAFBFD]'
                }`}
              >
                <p className="text-[14px] font-medium text-[#0F172A]">
                  {processing
                    ? 'Optimizing photos...'
                    : `Select up to ${MAX_BATCH} photos for this school`}
                </p>
                <p className="text-[12px] text-[#64748B] mt-1">
                  Stored locally in this browser · ready to download anytime
                </p>
                <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={processing || drafts.length >= MAX_BATCH}
                    onClick={() => galleryInputRef.current?.click()}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Choose Photos ({MAX_BATCH - drafts.length} left)
                  </button>
                  <button
                    type="button"
                    disabled={processing || drafts.length >= MAX_BATCH}
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9] disabled:opacity-50 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#0F5C4E]" />
                    Take Photo (Camera)
                  </button>
                </div>
              </div>

              {/* Draft 5-slot previews */}
              {drafts.length > 0 && (
                <div className="space-y-2.5">
                  {drafts.map((item, idx) => (
                    <div
                      key={item.tempId}
                      className="flex flex-col sm:flex-row gap-3 p-3 bg-white border border-[#E2E6EC] rounded-lg items-start sm:items-center"
                    >
                      <div className="flex items-center gap-3 w-full sm:w-auto">
                        <span className="text-[12px] font-mono tabular-nums text-[#64748B] w-5 shrink-0">
                          {idx + 1}.
                        </span>
                        <img
                          src={item.dataUrl}
                          alt={item.title}
                          className="w-20 h-15 object-cover rounded border border-[#E2E6EC] shrink-0"
                        />
                        <div className="sm:hidden flex-1 min-w-0 text-[12px] text-[#64748B] font-mono">
                          {item.fileSizeKB} KB
                        </div>
                        <button
                          type="button"
                          onClick={() => setDrafts((prev) => prev.filter((d) => d.tempId !== item.tempId))}
                          aria-label="Remove photo"
                          className="sm:hidden p-2 text-[#64748B] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d) =>
                                d.tempId === item.tempId ? { ...d, title: e.target.value } : d
                              )
                            )
                          }
                          placeholder="Photo caption"
                          className="w-full min-h-[40px] px-2.5 py-1.5 text-[13px] border border-[#CBD3DE] rounded-md"
                        />
                        <select
                          value={item.category}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d) =>
                                d.tempId === item.tempId
                                  ? { ...d, category: e.target.value as PhotoCategory }
                                  : d
                              )
                            )
                          }
                          className="w-full min-h-[40px] px-2.5 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrafts((prev) => prev.filter((d) => d.tempId !== item.tempId))}
                        aria-label="Remove photo"
                        className="hidden sm:inline-flex p-2 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Shared metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">School *</label>
              <select
                required
                disabled={lockSchool}
                value={schoolId}
                onChange={(e) => handleSchoolChange(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md disabled:bg-[#F6F7F9]"
              >
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.emisCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">Photo Date *</label>
              <input
                type="date"
                required
                value={captureDate}
                onChange={(e) => setCaptureDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-[14px] font-mono border border-[#CBD3DE] rounded-md"
              />
            </div>
          </div>

          {(singleCategory === 'Teacher Attendance Register' ||
            singleCategory === 'Visit Register' ||
            drafts.some(
              (d) => d.category === 'Teacher Attendance Register' || d.category === 'Visit Register'
            )) && (
            <div className="p-3.5 rounded-md bg-[#EAF3F1] border border-[#0F5C4E]/25">
              <label className="block text-[13px] font-semibold text-[#0F5C4E] mb-1">
                Last Marked Date on Attendance / Visit Register *
              </label>
              <input
                type="date"
                required
                value={registerDate}
                onChange={(e) => setRegisterDate(e.target.value)}
                className="w-full sm:w-64 min-h-[42px] px-3 py-2 text-[14px] font-mono bg-white border border-[#0F5C4E]/30 rounded-md"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">Evaluation Rating</label>
              <select
                value={evaluationRating}
                onChange={(e) => setEvaluationRating(e.target.value as EvaluationStatus)}
                className="w-full min-h-[44px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md"
              >
                <option value="Satisfactory">Satisfactory</option>
                <option value="Needs Attention">Needs Attention</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">Inspector Name</label>
              <input
                type="text"
                value={inspectorName}
                onChange={(e) => setInspectorName(e.target.value)}
                placeholder="e.g. Faisal Nadeem"
                className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Specific Place / Fault Area
              </label>
              <input
                type="text"
                value={faultArea}
                onChange={(e) => setFaultArea(e.target.value)}
                placeholder="e.g. Room 4 Roof, Main Water Pump, East Washroom"
                className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#334155] mb-1">
                Observation Details &amp; Findings
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Condition notes or follow-up needed..."
                className="w-full min-h-[44px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
              />
            </div>
          </div>

          {/* GPS section */}
          <div className="p-3.5 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
              <span className="text-[12px] font-semibold text-[#0F172A]">GPS Location Tag</span>
              <button
                type="button"
                onClick={handleCaptureGps}
                disabled={gpsLoading}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium text-[#0F172A] hover:bg-[#EEF0F4] cursor-pointer"
              >
                <Crosshair className="w-4 h-4 text-[#0F5C4E]" />
                {gpsLoading ? 'Detecting...' : 'Auto-Detect GPS'}
              </button>
            </div>
            <input
              type="text"
              value={coordPaste}
              onChange={(e) => handleCoordPaste(e.target.value)}
              placeholder="Or paste coordinates / Google Maps URL"
              className="w-full min-h-[38px] px-3 py-1.5 text-[12px] font-mono bg-white border border-[#CBD3DE] rounded-md"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                inputMode="decimal"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="Latitude"
                className="w-full min-h-[40px] px-3 py-1.5 text-[13px] font-mono tabular-nums bg-white border border-[#CBD3DE] rounded-md"
              />
              <input
                type="text"
                inputMode="decimal"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="Longitude"
                className="w-full min-h-[40px] px-3 py-1.5 text-[13px] font-mono tabular-nums bg-white border border-[#CBD3DE] rounded-md"
              />
            </div>
            {gpsStatus && <p className="text-[12px] text-[#0F5C4E] font-medium">{gpsStatus}</p>}
          </div>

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
              disabled={processing}
              className="min-h-[44px] px-5 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer"
            >
              {initialPhoto
                ? 'Save Changes'
                : drafts.length > 1
                ? `Save ${drafts.length} Photos`
                : 'Save Photo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
