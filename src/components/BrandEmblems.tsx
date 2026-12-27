import pefLogo from '../assets/images/pef_education_emblem_1798267704668.jpg';

interface BrandEmblemsProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark' | 'print';
  showLabels?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
};

export function BrandEmblems({
  size = 'md',
  variant = 'light',
  showLabels = false,
  className = '',
}: BrandEmblemsProps) {
  const imgSize = SIZE_MAP[size];
  const frameClass =
    variant === 'dark'
      ? 'bg-white rounded-full p-0.5 ring-1 ring-white/25 shadow-sm shrink-0 object-contain'
      : 'bg-white rounded-full p-0.5 border border-[#E2E6EC] shrink-0 object-contain';

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <img
        src={pefLogo}
        alt="Punjab Education Foundation (PEF) logo"
        className={`${imgSize} ${frameClass}`}
      />
      {showLabels && (
        <div className="min-w-0 leading-tight">
          <div
            className={`text-[12px] font-bold tracking-tight truncate ${
              variant === 'dark' ? 'text-white' : 'text-[#0F172A]'
            }`}
          >
            Punjab Education Foundation
          </div>
          <div
            className={`text-[10px] font-medium truncate ${
              variant === 'dark' ? 'text-[#CBE0DC]' : 'text-[#4E5B6B]'
            }`}
          >
            Monitoring PEF · Monitoring &amp; Evaluation
          </div>
        </div>
      )}
    </div>
  );
}

export { pefLogo };
