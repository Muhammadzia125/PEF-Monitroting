import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MapPin, Search } from 'lucide-react';
import { RYK_MAPS_SOURCE_URL } from '../data/rykSchoolsData';
import type { PhotoLog, School, StaffMember } from '../types/mne';
import { formatCoords, formatDisplayDate, getMapLink } from '../utils/storage';
import { EvaluationStatusText } from './StatusText';

interface LocationsViewProps {
  schools: School[];
  staff: StaffMember[];
  photos: PhotoLog[];
  onOpenSchool: (schoolId: string) => void;
}

export function LocationsView({ schools, staff, photos, onOpenSchool }: LocationsViewProps) {
  const [districtFilter, setDistrictFilter] = useState('All');
  const [tehsilFilter, setTehsilFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(schools[0]?.id || null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  const districts = useMemo(
    () => ['All', ...Array.from(new Set(schools.map((s) => s.district))).sort()],
    [schools]
  );

  const tehsils = useMemo(() => {
    const scope =
      districtFilter === 'All' ? schools : schools.filter((s) => s.district === districtFilter);
    return ['All', ...Array.from(new Set(scope.map((s) => s.tehsil).filter(Boolean))).sort()];
  }, [schools, districtFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schools.filter((s) => {
      if (districtFilter !== 'All' && s.district !== districtFilter) return false;
      if (tehsilFilter !== 'All' && s.tehsil !== tehsilFilter) return false;
      if (!q) return true;
      return `${s.name} ${s.completeCode} ${s.emisCode} ${s.tehsil} ${s.address}`
        .toLowerCase()
        .includes(q);
    });
  }, [schools, districtFilter, tehsilFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedSchools = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const pinnedSchools = useMemo(
    () => filtered.filter((s) => s.latitude !== null && s.longitude !== null),
    [filtered]
  );

  const staffCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of staff) map.set(m.schoolId, (map.get(m.schoolId) || 0) + 1);
    return map;
  }, [staff]);

  const photoCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of photos) map.set(p.schoolId, (map.get(p.schoolId) || 0) + 1);
    return map;
  }, [photos]);

  const bounds = useMemo(() => {
    if (pinnedSchools.length === 0) {
      return { minLat: 0, maxLat: 1, minLng: 0, maxLng: 1 };
    }
    const lats = pinnedSchools.map((s) => s.latitude!);
    const lngs = pinnedSchools.map((s) => s.longitude!);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latPad = Math.max((maxLat - minLat) * 0.22, 0.01);
    const lngPad = Math.max((maxLng - minLng) * 0.22, 0.01);
    return {
      minLat: minLat - latPad,
      maxLat: maxLat + latPad,
      minLng: minLng - lngPad,
      maxLng: maxLng + lngPad,
    };
  }, [pinnedSchools]);

  const projectPoint = (lat: number, lng: number) => {
    const xPct = ((lng - bounds.minLng) / Math.max(0.0001, bounds.maxLng - bounds.minLng)) * 100;
    const yPct = (1 - (lat - bounds.minLat) / Math.max(0.0001, bounds.maxLat - bounds.minLat)) * 100;
    return { x: 8 + xPct * 0.84, y: 10 + yPct * 0.8 };
  };

  const activeSchool =
    filtered.find((s) => s.id === selectedId) || pinnedSchools[0] || filtered[0] || null;

  const handleCopy = (s: School) => {
    if (s.latitude === null || s.longitude === null) return;
    navigator.clipboard?.writeText(`${s.latitude.toFixed(6)}, ${s.longitude.toFixed(6)}`).then(() => {
      setCopiedId(s.id);
      setTimeout(() => setCopiedId(null), 1600);
    });
  };

  const statusColor = (status: School['status']) =>
    status === 'Satisfactory' ? '#15803D' : status === 'Needs Attention' ? '#B45309' : '#B91C1C';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#0F172A]">
            School Locations &amp; GPS Plot
          </h1>
          <p className="mt-1 text-[14px] text-[#4E5B6B]">
            Relative latitude/longitude plot of registered schools with direct coordinate links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={RYK_MAPS_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0F5C4E]/30 bg-[#EAF3F1] text-[#0F5C4E] text-[12px] font-semibold hover:bg-[#D8ECE7] whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5" />
            RYK Google Map Source
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by school name, code, tehsil, address..."
            className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-[13px] border border-[#CBD3DE] rounded-md focus:outline-none focus:border-[#0F5C4E]"
          />
        </div>
        <select
          value={districtFilter}
          onChange={(e) => {
            setDistrictFilter(e.target.value);
            setTehsilFilter('All');
            setPage(1);
          }}
          aria-label="Filter by district"
          className="min-h-[38px] px-2.5 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
        >
          {districts.map((dist) => (
            <option key={dist} value={dist}>
              {dist === 'All' ? 'All Districts' : dist}
            </option>
          ))}
        </select>
        <select
          value={tehsilFilter}
          onChange={(e) => {
            setTehsilFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by tehsil"
          className="min-h-[38px] px-2.5 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
        >
          {tehsils.map((t) => (
            <option key={t} value={t}>
              {t === 'All' ? 'All Tehsils' : t}
            </option>
          ))}
        </select>
      </div>

      {/* Spatial plot + selected detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-3 border-b border-[#E2E6EC] flex items-center justify-between text-[12px] text-[#4E5B6B]">
            <span className="font-medium text-[#0F172A]">
              Coordinate Grid ({pinnedSchools.length} pinned schools)
            </span>
            <div className="flex items-center gap-4">
              <span className="text-[#15803D]">Satisfactory</span>
              <span className="text-[#B45309]">Needs Attention</span>
              <span className="text-[#B91C1C]">Critical</span>
            </div>
          </div>

          <div className="relative bg-[#F4F7F6] min-h-[380px] flex-1">
            {pinnedSchools.length === 0 ? (
              <div className="h-full min-h-[380px] flex items-center justify-center text-[14px] text-[#64748B] p-6 text-center">
                No schools in this filter have GPS coordinates yet. Edit a school to capture its latitude and longitude.
              </div>
            ) : (
              <svg
                viewBox="0 0 800 420"
                className="w-full h-full block"
                role="img"
                aria-label="Relative GPS coordinate plot of schools"
              >
                {/* Coordinate gridlines */}
                {[0, 1, 2, 3, 4].map((i) => {
                  const y = 42 + i * 84;
                  const latVal = bounds.maxLat - ((bounds.maxLat - bounds.minLat) * i) / 4;
                  return (
                    <g key={`h-${i}`}>
                      <line x1={64} y1={y} x2={768} y2={y} stroke="#DCE3E2" strokeWidth="1" strokeDasharray="3 4" />
                      <text x={56} y={y + 4} textAnchor="end" fontSize="10" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                        {latVal.toFixed(3)}°
                      </text>
                    </g>
                  );
                })}
                {[0, 1, 2, 3, 4].map((i) => {
                  const x = 64 + i * 176;
                  const lngVal = bounds.minLng + ((bounds.maxLng - bounds.minLng) * i) / 4;
                  return (
                    <g key={`v-${i}`}>
                      <line x1={x} y1={42} x2={x} y2={378} stroke="#DCE3E2" strokeWidth="1" strokeDasharray="3 4" />
                      <text x={x} y={398} textAnchor="middle" fontSize="10" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                        {lngVal.toFixed(3)}°
                      </text>
                    </g>
                  );
                })}

                {/* Axis compass hint */}
                <text x={768} y={24} textAnchor="end" fontSize="11" fill="#4E5B6B" fontFamily="Public Sans, sans-serif">
                  N ↑ · E →
                </text>

                {/* School Pins */}
                {pinnedSchools.map((s) => {
                  const pt = projectPoint(s.latitude!, s.longitude!);
                  const cx = (pt.x / 100) * 800;
                  const cy = (pt.y / 100) * 420;
                  const isSelected = activeSchool?.id === s.id;
                  const color = statusColor(s.status);
                  const showLabel = isSelected || pinnedSchools.length <= 25;
                  const shortLabel = s.name.length > 22 ? `${s.name.slice(0, 21)}…` : s.name;
                  const labelRight = cx < 560;
                  return (
                    <g
                      key={s.id}
                      onClick={() => setSelectedId(s.id)}
                      className="cursor-pointer"
                    >
                      <title>{`${s.name} (${s.emisCode}) — ${s.tehsil}`}</title>
                      {isSelected && (
                        <circle cx={cx} cy={cy} r={14} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.5} />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected ? 7 : pinnedSchools.length > 100 ? 3.5 : 5.5}
                        fill={color}
                        fillOpacity={isSelected ? 1 : pinnedSchools.length > 100 ? 0.78 : 1}
                        stroke={pinnedSchools.length > 100 && !isSelected ? 'none' : '#FFFFFF'}
                        strokeWidth={isSelected ? 2 : 1.5}
                      />
                      {showLabel && (
                        <text
                          x={labelRight ? cx + 11 : cx - 11}
                          y={cy + 4}
                          textAnchor={labelRight ? 'start' : 'end'}
                          fontSize={isSelected ? 12 : 11}
                          fontWeight={isSelected ? 600 : 500}
                          fill="#0F172A"
                          fontFamily="Public Sans, sans-serif"
                        >
                          {shortLabel}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </div>

        {/* Selected school location card */}
        <div className="lg:col-span-4 bg-white border border-[#E2E6EC] rounded-lg p-6 flex flex-col justify-between">
          {activeSchool ? (
            <div className="space-y-4">
              <div>
                <div className="text-[12px] font-mono tabular-nums text-[#0F172A] font-medium">
                  {activeSchool.completeCode || activeSchool.emisCode}
                </div>
                <div className="text-[12px] text-[#64748B]">
                  <span className="font-semibold text-[#0F5C4E]">{activeSchool.category}</span> · {activeSchool.phase} · EMIS {activeSchool.emisCode} · {activeSchool.level}
                </div>
                <h2 className="mt-1 text-[19px] font-semibold text-[#0F172A] leading-snug">
                  {activeSchool.name}
                </h2>
                <div className="mt-1">
                  <EvaluationStatusText status={activeSchool.status} />
                </div>
              </div>

              <dl className="pt-4 border-t border-[#EEF0F4] space-y-3 text-[13px]">
                <div>
                  <dt className="text-[#64748B]">District / Tehsil / UC</dt>
                  <dd className="text-[#0F172A] font-medium mt-0.5">
                    {activeSchool.district} · {activeSchool.tehsil || '—'} · {activeSchool.unionCouncil || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Address</dt>
                  <dd className="text-[#0F172A] mt-0.5">{activeSchool.address || 'Not recorded'}</dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">GPS Coordinates</dt>
                  <dd className="mt-0.5 flex items-center justify-between gap-2 font-mono tabular-nums text-[#0F172A]">
                    <span>{formatCoords(activeSchool.latitude, activeSchool.longitude)}</span>
                    {activeSchool.latitude !== null && (
                      <button
                        type="button"
                        onClick={() => handleCopy(activeSchool)}
                        className="inline-flex items-center gap-1 text-[12px] font-sans text-[#4E5B6B] hover:text-[#0F172A] cursor-pointer"
                      >
                        {copiedId === activeSchool.id ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedId === activeSchool.id ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </dd>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2">
                  <div>
                    <dt className="text-[#64748B]">Students</dt>
                    <dd className="font-mono tabular-nums text-[15px] font-semibold text-[#0F172A]">
                      {activeSchool.enrollment}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Staff</dt>
                    <dd className="font-mono tabular-nums text-[15px] font-semibold text-[#0F172A]">
                      {staffCounts.get(activeSchool.id) || 0}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Photos</dt>
                    <dd className="font-mono tabular-nums text-[15px] font-semibold text-[#0F172A]">
                      {photoCounts.get(activeSchool.id) || 0}
                    </dd>
                  </div>
                </div>
              </dl>

              <div className="pt-4 border-t border-[#EEF0F4] flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onOpenSchool(activeSchool.id)}
                  className="w-full px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer"
                >
                  Open School Dossier
                </button>
                {getMapLink(activeSchool.latitude, activeSchool.longitude) && (
                  <a
                    href={getMapLink(activeSchool.latitude, activeSchool.longitude)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md border border-[#CBD3DE] text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9]"
                  >
                    Open in OpenStreetMap
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[14px] text-[#64748B]">Select a school to inspect its coordinates.</p>
          )}
        </div>
      </div>

      {/* Location Table */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                <th className="py-3 px-5">School</th>
                <th className="py-3 px-4">District / Tehsil</th>
                <th className="py-3 px-4">Address</th>
                <th className="py-3 px-4">GPS Coordinates</th>
                <th className="py-3 px-4">Last Visit</th>
                <th className="py-3 px-5">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF0F4] text-[14px]">
              {pagedSchools.map((s) => {
                const mapLink = getMapLink(s.latitude, s.longitude);
                return (
                  <tr
                    key={s.id}
                    onClick={() => setSelectedId(s.id)}
                    className={`cursor-pointer transition-colors ${
                      activeSchool?.id === s.id ? 'bg-[#EAF3F1]/60' : 'hover:bg-[#F6F7F9]'
                    }`}
                  >
                    <td className="py-3 px-5">
                      <div className="font-medium text-[#0F172A]">{s.name}</div>
                      <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                        {s.completeCode || s.emisCode} ·{' '}
                        <span className="font-sans font-semibold text-[#0F5C4E]">{s.category}</span> ·{' '}
                        <span className="font-sans">{s.phase}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[13px] text-[#0F172A]">
                      {s.district} / {s.tehsil || '—'}
                    </td>
                    <td className="py-3 px-4 text-[13px] text-[#4E5B6B] max-w-xs truncate">
                      {s.address || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[13px] text-[#0F172A] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#0F5C4E]" />
                        {formatCoords(s.latitude, s.longitude)}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[13px] text-[#4E5B6B] whitespace-nowrap">
                      {formatDisplayDate(s.lastInspectionDate)}
                    </td>
                    <td className="py-3 px-5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {mapLink ? (
                        <a
                          href={mapLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0F5C4E] hover:underline"
                        >
                          View
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <span className="text-[12px] text-[#64748B]">No GPS</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length > PAGE_SIZE && (
          <div className="px-5 py-3 border-t border-[#E2E6EC] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-3 text-[13px]">
            <span className="text-[#4E5B6B] font-mono tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} schools
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[34px] px-3 py-1 rounded border border-[#CBD3DE] bg-white text-[#334155] font-medium hover:bg-[#F6F7F9] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <span className="font-mono tabular-nums text-[#0F172A] px-1">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[34px] px-3 py-1 rounded border border-[#CBD3DE] bg-white text-[#334155] font-medium hover:bg-[#F6F7F9] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
