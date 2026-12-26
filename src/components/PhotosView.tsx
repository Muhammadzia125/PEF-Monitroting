import { useMemo, useState } from 'react';
import { Download, Grid, List, Search, Upload } from 'lucide-react';
import { ALL_PHOTO_CATEGORIES } from '../data/pefPolicies';
import type { EvaluationStatus, PhotoCategory, PhotoLog, PhotoVerificationStatus, School } from '../types/mne';
import { downloadSinglePhoto, exportPhotosCsv, formatCoords, formatDisplayDate } from '../utils/storage';
import { EvaluationStatusText, PhotoImage, VerificationStatusText } from './StatusText';

interface PhotosViewProps {
  photos: PhotoLog[];
  schools: School[];
  isAdmin?: boolean;
  onAddPhoto: () => void;
  onOpenPhoto: (photoId: string) => void;
  onOpenSchool: (schoolId: string) => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES: PhotoCategory[] = ALL_PHOTO_CATEGORIES;

export function PhotosView({
  photos,
  schools,
  isAdmin = false,
  onAddPhoto,
  onOpenPhoto,
  onOpenSchool,
  onNotify,
}: PhotosViewProps) {
  const [search, setSearch] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | PhotoCategory>('All');
  const [ratingFilter, setRatingFilter] = useState<'All' | EvaluationStatus>('All');
  const [verificationFilter, setVerificationFilter] = useState<'All' | PhotoVerificationStatus>('All');
  const [uploaderFilter, setUploaderFilter] = useState<'All' | 'school' | 'monitor'>('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const schoolMap = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return photos
      .filter((p) => {
        if (schoolFilter !== 'All' && p.schoolId !== schoolFilter) return false;
        if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
        if (ratingFilter !== 'All' && p.evaluationRating !== ratingFilter) return false;
        if (verificationFilter !== 'All' && (p.verificationStatus || 'Pending') !== verificationFilter) return false;
        if (uploaderFilter !== 'All' && (p.uploadedByRole || 'monitor') !== uploaderFilter) return false;
        if (dateFrom && p.captureDate < dateFrom) return false;
        if (dateTo && p.captureDate > dateTo) return false;
        if (!q) return true;
        const sch = schoolMap.get(p.schoolId);
        const schName = sch?.name.toLowerCase() || '';
        const schComplete = (sch?.completeCode || '').toLowerCase();
        const schEmis = (sch?.emisCode || '').toLowerCase();
        const schCat = (sch?.category || '').toLowerCase();
        const schPhase = (sch?.phase || '').toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.inspectorName.toLowerCase().includes(q) ||
          p.uploadedByName.toLowerCase().includes(q) ||
          (p.faultArea || '').toLowerCase().includes(q) ||
          (p.verificationRemarks || '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          schName.includes(q) ||
          schComplete.includes(q) ||
          schEmis.includes(q) ||
          schCat.includes(q) ||
          schPhase.includes(q)
        );
      })
      .sort((a, b) => b.captureDate.localeCompare(a.captureDate));
  }, [photos, schoolFilter, categoryFilter, ratingFilter, verificationFilter, uploaderFilter, dateFrom, dateTo, search, schoolMap]);

  const hasActiveFilters =
    search !== '' ||
    schoolFilter !== 'All' ||
    categoryFilter !== 'All' ||
    ratingFilter !== 'All' ||
    verificationFilter !== 'All' ||
    uploaderFilter !== 'All' ||
    dateFrom !== '' ||
    dateTo !== '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[#0F172A]">
            Inspection Photos &amp; Date Log
          </h1>
          <p className="mt-1 text-[14px] text-[#4E5B6B]">
            Timestamped site photographs with captions, categories, GPS tags, and inspector notes.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => exportPhotosCsv(filtered, schools)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#CBD3DE] bg-white text-[#0F172A] text-[13px] font-medium hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} />
              Export CSV (Admin)
            </button>
          )}
          <button
            type="button"
            onClick={onAddPhoto}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" strokeWidth={1.75} />
            Log Photo
          </button>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search captions, observation notes, inspector, or school..."
              className="w-full pl-9 pr-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#EEF0F4] rounded-md self-start">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Gallery view"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium rounded cursor-pointer ${
                viewMode === 'grid' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#4E5B6B]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              Gallery
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium rounded cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#4E5B6B]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Log Sheet
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={schoolFilter}
            onChange={(e) => setSchoolFilter(e.target.value)}
            aria-label="Filter by school"
            className="px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md max-w-[220px]"
          >
            <option value="All">All Schools</option>
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | PhotoCategory)}
            aria-label="Filter by category"
            className="px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={verificationFilter}
            onChange={(e) => setVerificationFilter(e.target.value as 'All' | PhotoVerificationStatus)}
            aria-label="Filter by verification status"
            className="px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All Verification Status</option>
            <option value="Pending">Pending Review</option>
            <option value="Verified">Verified</option>
            <option value="Maintenance Required">Maintenance Required</option>
            <option value="Rejected">Rejected</option>
            <option value="Other">Other</option>
          </select>
          <select
            value={uploaderFilter}
            onChange={(e) => setUploaderFilter(e.target.value as 'All' | 'school' | 'monitor')}
            aria-label="Filter by uploader"
            className="px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">School &amp; Monitor</option>
            <option value="school">School Submissions</option>
            <option value="monitor">Monitor Visit Photos</option>
          </select>
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value as 'All' | EvaluationStatus)}
            aria-label="Filter by rating"
            className="px-3 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          >
            <option value="All">All Ratings</option>
            <option value="Satisfactory">Satisfactory</option>
            <option value="Needs Attention">Needs Attention</option>
            <option value="Critical">Critical</option>
          </select>
          <div className="flex items-center gap-2 text-[13px] text-[#4E5B6B]">
            <label htmlFor="photo-date-from">From</label>
            <input
              id="photo-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md text-[#0F172A]"
            />
            <label htmlFor="photo-date-to">To</label>
            <input
              id="photo-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#CBD3DE] rounded-md text-[#0F172A]"
            />
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSchoolFilter('All');
                setCategoryFilter('All');
                setRatingFilter('All');
                setVerificationFilter('All');
                setUploaderFilter('All');
                setDateFrom('');
                setDateTo('');
              }}
              className="text-[13px] font-medium text-[#0F5C4E] hover:underline ml-auto cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      <div className="text-[13px] text-[#4E5B6B] tabular-nums">
        Showing {filtered.length} of {photos.length} dated photos
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-12 text-center">
          <p className="text-[14px] text-[#4E5B6B]">No inspection photos match your current filters.</p>
          <button
            type="button"
            onClick={onAddPhoto}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Upload Photo
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((photo) => {
            const sch = schoolMap.get(photo.schoolId);
            return (
              <div
                key={photo.id}
                className="group bg-white border border-[#E2E6EC] rounded-lg overflow-hidden hover:border-[#94A3B8] transition-colors flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onOpenPhoto(photo.id)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#EEF0F4] cursor-pointer block"
                >
                  <PhotoImage
                    photo={photo}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </button>
                <div className="p-4 flex flex-col flex-1">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="text-[#64748B] font-mono tabular-nums">
                      {formatDisplayDate(photo.captureDate)}
                    </span>
                    <VerificationStatusText status={photo.verificationStatus || 'Pending'} />
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPhoto(photo.id)}
                    className="mt-1.5 text-[15px] font-semibold text-[#0F172A] text-left hover:text-[#0F5C4E] cursor-pointer"
                  >
                    {photo.title}
                  </button>
                  <div className="mt-0.5 text-[13px] font-medium text-[#0F5C4E]">
                    {sch?.name || 'Unknown School'}
                  </div>
                  {sch && (
                    <div className="text-[11px] font-mono tabular-nums text-[#4E5B6B]">
                      {sch.completeCode || sch.emisCode} ·{' '}
                      <span className="font-sans font-semibold text-[#0F5C4E]">{sch.category}</span> ·{' '}
                      <span className="font-sans">{sch.phase}</span>
                    </div>
                  )}
                  <div className="mt-1 text-[12px] text-[#64748B]">
                    {photo.uploadedByRole === 'monitor' ? 'Monitor' : 'School'}: {photo.uploadedByName}
                    {photo.faultArea ? ` · ${photo.faultArea}` : ''}
                  </div>
                  <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-[12px] border-t border-[#F0F2F5]">
                    <EvaluationStatusText status={photo.evaluationRating} />
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await downloadSinglePhoto(photo, sch?.name);
                        onNotify(ok ? `Downloaded "${photo.title}"` : 'Download unavailable');
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[12px] font-medium text-[#0F5C4E] hover:bg-[#EAF3F1] cursor-pointer min-h-[32px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                  <th className="py-3 px-5">Photo &amp; Caption</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">School</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Inspector</th>
                  <th className="py-3 px-4">Coordinates</th>
                  <th className="py-3 px-4">Rating</th>
                  <th className="py-3 px-5 text-right">Save</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF0F4] text-[14px]">
                {filtered.map((photo) => {
                  const sch = schoolMap.get(photo.schoolId);
                  return (
                    <tr
                      key={photo.id}
                      onClick={() => onOpenPhoto(photo.id)}
                      className="hover:bg-[#F6F7F9] cursor-pointer"
                    >
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-14 h-10 rounded overflow-hidden bg-[#EEF0F4] shrink-0">
                            <PhotoImage photo={photo} className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-[#0F172A] truncate max-w-[240px]">
                              {photo.title}
                            </div>
                            <div className="text-[12px] text-[#64748B] truncate max-w-[240px]">
                              {photo.fileName} · {photo.fileSizeKB} KB
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[13px] text-[#0F172A] whitespace-nowrap">
                        {formatDisplayDate(photo.captureDate)}
                      </td>
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        {sch ? (
                          <div>
                            <button
                              type="button"
                              onClick={() => onOpenSchool(sch.id)}
                              className="text-[13px] font-medium text-[#0F5C4E] hover:underline cursor-pointer text-left"
                            >
                              {sch.name}
                            </button>
                            <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                              {sch.completeCode || sch.emisCode} · {sch.category} · {sch.phase}
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4 text-[13px] text-[#0F172A] whitespace-nowrap">
                        {photo.category}
                      </td>
                      <td className="py-3 px-4 text-[13px] text-[#4E5B6B] whitespace-nowrap">
                        {photo.inspectorName}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[12px] text-[#64748B] whitespace-nowrap">
                        {formatCoords(photo.latitude, photo.longitude)}
                      </td>
                      <td className="py-3 px-4">
                        <EvaluationStatusText status={photo.evaluationRating} />
                      </td>
                      <td className="py-3 px-5 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await downloadSinglePhoto(photo, sch?.name);
                            onNotify(ok ? `Downloaded "${photo.title}"` : 'Download unavailable');
                          }}
                          aria-label={`Download ${photo.title}`}
                          className="p-2 rounded text-[#0F5C4E] hover:bg-[#EAF3F1] cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
