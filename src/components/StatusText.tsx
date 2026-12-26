import { useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import type {
  AttendanceStatus,
  EvaluationStatus,
  IndicatorStatus,
  PhotoLog,
  PhotoVerificationStatus,
} from '../types/mne';
import { getPhotoData } from '../utils/storage';

export function EvaluationStatusText({ status }: { status: EvaluationStatus }) {
  const colorClass =
    status === 'Satisfactory'
      ? 'text-[#15803D]'
      : status === 'Needs Attention'
      ? 'text-[#B45309]'
      : 'text-[#B91C1C]';

  return (
    <span className={`text-[13px] font-medium whitespace-nowrap ${colorClass}`}>
      {status}
    </span>
  );
}

export function AttendanceStatusText({ status }: { status: AttendanceStatus }) {
  const colorClass =
    status === 'Present'
      ? 'text-[#15803D]'
      : status === 'On Leave'
      ? 'text-[#B45309]'
      : status === 'Transferred'
      ? 'text-[#4E5B6B]'
      : 'text-[#B91C1C]';

  return (
    <span className={`text-[13px] font-medium whitespace-nowrap ${colorClass}`}>
      {status}
    </span>
  );
}

export function VerificationStatusText({ status }: { status: PhotoVerificationStatus }) {
  const colorClass =
    status === 'Verified'
      ? 'text-[#15803D]'
      : status === 'Maintenance Required'
      ? 'text-[#B45309]'
      : status === 'Rejected'
      ? 'text-[#B91C1C]'
      : status === 'Other'
      ? 'text-[#1D4ED8]'
      : 'text-[#4E5B6B]';

  return (
    <span className={`text-[12px] sm:text-[13px] font-semibold whitespace-nowrap ${colorClass}`}>
      {status}
    </span>
  );
}

export function IndicatorStatusText({ status }: { status: IndicatorStatus }) {
  const colorClass =
    status === 'Approved'
      ? 'text-[#15803D]'
      : status === 'Maintenance Required'
      ? 'text-[#B45309]'
      : status === 'Rejected'
      ? 'text-[#B91C1C]'
      : 'text-[#64748B]';

  return (
    <span className={`text-[13px] font-semibold whitespace-nowrap ${colorClass}`}>
      {status}
    </span>
  );
}

interface PhotoImageProps {
  photo: PhotoLog;
  alt?: string;
  className?: string;
}

const resolvedUrlCache = new Map<string, string>();

export function PhotoImage({ photo, alt, className = 'w-full h-full object-cover' }: PhotoImageProps) {
  const [src, setSrc] = useState<string | null>(() => {
    if (photo.imageUrl) return photo.imageUrl;
    if (photo.storageKey && resolvedUrlCache.has(photo.storageKey)) {
      return resolvedUrlCache.get(photo.storageKey) || null;
    }
    return null;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    if (photo.imageUrl) {
      setSrc(photo.imageUrl);
      return;
    }

    if (photo.storageKey) {
      const cached = resolvedUrlCache.get(photo.storageKey);
      if (cached) {
        setSrc(cached);
        return;
      }
      getPhotoData(photo.storageKey).then((dataUrl) => {
        if (!active) return;
        if (dataUrl) {
          resolvedUrlCache.set(photo.storageKey!, dataUrl);
          setSrc(dataUrl);
        } else {
          setSrc(null);
          setFailed(true);
        }
      });
    } else {
      setSrc(null);
      setFailed(true);
    }

    return () => {
      active = false;
    };
  }, [photo.imageUrl, photo.storageKey]);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#EDF0F4] text-[#64748B] p-4 text-center">
        <Camera className="w-6 h-6 mb-2 opacity-60" strokeWidth={1.5} />
        <span className="text-xs font-medium text-[#4E5B6B] line-clamp-2">{photo.title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || photo.title}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
