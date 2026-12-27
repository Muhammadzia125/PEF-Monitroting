import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  ExternalLink,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { RYK_MAPS_SOURCE_URL } from '../data/rykSchoolsData';
import { PUNJAB_MAPS_SOURCE_URL } from '../data/punjabMapSchoolsData';
import type { IndicatorTemplate, School } from '../types/mne';
import {
  compareMapSchools,
  fetchGoogleMyMapsSchools,
  mergeMapSchoolsIntoDatabase,
  saveLastMapSync,
  type ComparedMapRow,
  type LastMapSyncInfo,
  type MapVerificationStatus,
} from '../utils/mapsSyncApi';
import { getMapLink } from '../utils/storage';

interface MapVerifyModalProps {
  open: boolean;
  schools: School[];
  indicatorTemplates: IndicatorTemplate[];
  lastSync: LastMapSyncInfo | null;
  onApplySchools: (nextSchools: School[], syncInfo: LastMapSyncInfo) => void;
  onClose: () => void;
}

export function MapVerifyModal({
  open,
  schools,
  indicatorTemplates,
  lastSync,
  onApplySchools,
  onClose,
}: MapVerifyModalProps) {
  const [mapUrl, setMapUrl] = useState(lastSync?.mapUrl || PUNJAB_MAPS_SOURCE_URL);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [fetchedAt, setFetchedAt] = useState('');
  const [compared, setCompared] = useState<ComparedMapRow[] | null>(null);
  const [counts, setCounts] = useState({
    total: 0,
    verified: 0,
    added: 0,
    updated: 0,
    flagged: 0,
  });
  const [statusFilter, setStatusFilter] = useState<'all' | MapVerificationStatus>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 40;

  const filtered = useMemo(() => {
    if (!compared) return [];
    const q = search.trim().toLowerCase();
    return compared.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return `${item.row.name} ${item.row.code} ${item.row.tehsil} ${item.row.ownerName} ${item.row.phone}`
        .toLowerCase()
        .includes(q);
    });
  }, [compared, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  if (!open) return null;

  const handleFetch = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetchGoogleMyMapsSchools(mapUrl.trim());
      const diff = compareMapSchools(res.schools, schools);
      setSourceName(res.sourceName);
      setFetchedAt(res.fetchedAt);
      setCompared(diff.rows);
      setCounts(diff.counts);
      setStatusFilter('all');
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch map data.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToDatabase = () => {
    if (!compared) return;
    const merged = mergeMapSchoolsIntoDatabase(schools, compared, sourceName || 'Google My Maps', indicatorTemplates);
    const syncInfo: LastMapSyncInfo = {
      mapUrl: mapUrl.trim(),
      sourceName: sourceName || 'Google My Maps',
      totalFetched: compared.length,
      added: merged.added,
      updated: merged.updated,
      verified: merged.verified,
      flagged: merged.flagged,
      syncedAt: new Date().toISOString(),
    };
    saveLastMapSync(syncInfo);
    onApplySchools(merged.nextSchools, syncInfo);
    onClose();
  };

  const badgeStyle = (status: MapVerificationStatus) => {
    if (status === 'verified') return 'bg-[#DCFCE7] text-[#166534]';
    if (status === 'new') return 'bg-[#DBEAFE] text-[#1E40AF]';
    if (status === 'updated') return 'bg-[#FEF3C7] text-[#92400E]';
    return 'bg-[#FEE2E2] text-[#991B1B]';
  };

  const badgeLabel = (status: MapVerificationStatus) => {
    if (status === 'verified') return 'Verified';
    if (status === 'new') return 'New';
    if (status === 'updated') return 'Updated';
    return 'Flagged';
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-2 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-4xl max-h-[92vh] bg-white border border-[#E2E6EC] rounded-xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E2E6EC] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold text-[#0F172A] flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#0F5C4E] shrink-0" />
              Fetch &amp; Verify Google My Maps Data
            </h2>
            <p className="text-[12px] text-[#64748B] mt-0.5">
              Pulls live school records from your Google My Maps link, verifies against your database, and merges updates safely.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification panel"
            className="p-1.5 rounded hover:bg-[#F6F7F9] text-[#64748B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Source Link Input */}
          <div className="space-y-2">
            <label className="block text-[12px] font-semibold text-[#334155]">
              Google My Maps Link
            </label>
            <div className="flex flex-wrap gap-1.5 pb-0.5">
              <button
                type="button"
                onClick={() => setMapUrl(PUNJAB_MAPS_SOURCE_URL)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                  mapUrl.trim() === PUNJAB_MAPS_SOURCE_URL
                    ? 'bg-[#0F5C4E] text-white border-[#0F5C4E]'
                    : 'bg-white text-[#334155] border-[#CBD3DE] hover:bg-[#F6F7F9]'
                }`}
              >
                Punjab All PEF School
              </button>
              <button
                type="button"
                onClick={() => setMapUrl(RYK_MAPS_SOURCE_URL)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                  mapUrl.trim() === RYK_MAPS_SOURCE_URL
                    ? 'bg-[#0F5C4E] text-white border-[#0F5C4E]'
                    : 'bg-white text-[#334155] border-[#CBD3DE] hover:bg-[#F6F7F9]'
                }`}
              >
                District Rahim Yar Khan
              </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={mapUrl}
                onChange={(e) => setMapUrl(e.target.value)}
                placeholder="https://www.google.com/maps/d/edit?mid=..."
                className="flex-1 min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md text-[#0F172A] focus:outline-none focus:border-[#0F5C4E]"
              />
              <button
                type="button"
                disabled={loading || !mapUrl.trim()}
                onClick={handleFetch}
                className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                {loading ? 'Fetching...' : 'Fetch & Verify'}
              </button>
            </div>
            {lastSync && (
              <div className="text-[11px] text-[#64748B]">
                Last saved sync: <strong className="text-[#0F172A]">{lastSync.sourceName}</strong> ·{' '}
                {lastSync.totalFetched} schools checked ·{' '}
                {new Date(lastSync.syncedAt).toLocaleString()}
              </div>
            )}
          </div>

          {error && (
            <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B] font-medium">
              {error}
            </div>
          )}

          {!compared && !loading && (
            <div className="rounded-lg border border-dashed border-[#CBD3DE] bg-[#FAFBFD] p-6 text-center space-y-2">
              <Database className="w-8 h-8 text-[#0F5C4E] mx-auto opacity-80" />
              <div className="text-[14px] font-semibold text-[#0F172A]">
                Ready to verify live map data
              </div>
              <p className="text-[12px] text-[#64748B] max-w-md mx-auto">
                Tap <strong>Fetch &amp; Verify</strong> above to download the latest schools from your Google My Maps link and compare every School Code, Owner, Phone, Tehsil, and GPS pin against your database.
              </p>
            </div>
          )}

          {compared && (
            <>
              {/* Verification Summary Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setPage(1);
                  }}
                  className={`p-3 rounded-lg border text-left cursor-pointer ${
                    statusFilter === 'all' ? 'border-[#0F5C4E] bg-[#EAF3F1]' : 'border-[#E2E6EC] bg-white'
                  }`}
                >
                  <div className="text-[18px] font-bold font-mono tabular-nums text-[#0F172A]">
                    {counts.total}
                  </div>
                  <div className="text-[11px] font-medium text-[#4E5B6B]">Total in Map</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('verified');
                    setPage(1);
                  }}
                  className={`p-3 rounded-lg border text-left cursor-pointer ${
                    statusFilter === 'verified' ? 'border-[#15803D] bg-[#DCFCE7]/70' : 'border-[#E2E6EC] bg-white'
                  }`}
                >
                  <div className="text-[18px] font-bold font-mono tabular-nums text-[#166534]">
                    {counts.verified}
                  </div>
                  <div className="text-[11px] font-medium text-[#166534]">Verified Match</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('new');
                    setPage(1);
                  }}
                  className={`p-3 rounded-lg border text-left cursor-pointer ${
                    statusFilter === 'new' ? 'border-[#2563EB] bg-[#DBEAFE]/70' : 'border-[#E2E6EC] bg-white'
                  }`}
                >
                  <div className="text-[18px] font-bold font-mono tabular-nums text-[#1E40AF]">
                    {counts.added}
                  </div>
                  <div className="text-[11px] font-medium text-[#1E40AF]">New Schools</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('updated');
                    setPage(1);
                  }}
                  className={`p-3 rounded-lg border text-left cursor-pointer ${
                    statusFilter === 'updated' ? 'border-[#D97706] bg-[#FEF3C7]/70' : 'border-[#E2E6EC] bg-white'
                  }`}
                >
                  <div className="text-[18px] font-bold font-mono tabular-nums text-[#92400E]">
                    {counts.updated}
                  </div>
                  <div className="text-[11px] font-medium text-[#92400E]">Updated Info</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('flagged');
                    setPage(1);
                  }}
                  className={`p-3 rounded-lg border text-left cursor-pointer ${
                    statusFilter === 'flagged' ? 'border-[#DC2626] bg-[#FEE2E2]/70' : 'border-[#E2E6EC] bg-white'
                  }`}
                >
                  <div className="text-[18px] font-bold font-mono tabular-nums text-[#991B1B]">
                    {counts.flagged}
                  </div>
                  <div className="text-[11px] font-medium text-[#991B1B]">Flagged</div>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#4E5B6B]">
                <span>
                  Source: <strong className="text-[#0F172A]">{sourceName}</strong> · Fetched{' '}
                  {new Date(fetchedAt).toLocaleTimeString()}
                </span>
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Filter fetched schools..."
                    className="w-full min-h-[36px] pl-8 pr-3 py-1 text-[12px] border border-[#CBD3DE] rounded-md"
                  />
                </div>
              </div>

              {/* Verification Preview List */}
              <div className="border border-[#E2E6EC] rounded-lg divide-y divide-[#EEF0F4] overflow-hidden">
                {paged.length === 0 ? (
                  <div className="p-8 text-center text-[13px] text-[#64748B]">
                    No fetched schools match this filter.
                  </div>
                ) : (
                  paged.map((item) => {
                    const mapLink = getMapLink(item.row.latitude, item.row.longitude);
                    return (
                      <div
                        key={item.row.code}
                        className="p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FAFBFD]"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${badgeStyle(
                                item.status
                              )}`}
                            >
                              {item.status === 'verified' ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : item.status === 'new' ? (
                                <Sparkles className="w-3 h-3" />
                              ) : (
                                <AlertTriangle className="w-3 h-3" />
                              )}
                              {badgeLabel(item.status)}
                            </span>
                            <span className="font-semibold text-[13px] text-[#0F172A]">
                              {item.row.name}
                            </span>
                            <span className="text-[11px] font-mono text-[#64748B]">
                              Code {item.row.code}
                            </span>
                          </div>
                          <div className="text-[12px] text-[#4E5B6B] truncate">
                            {item.row.category} · {item.row.phase} · {item.row.tehsil},{' '}
                            {item.row.district}
                            {item.row.ownerName ? ` · ${item.row.ownerName}` : ''}
                            {item.row.phone ? ` (${item.row.phone})` : ''}
                          </div>
                          {item.changes.length > 0 && (
                            <div className="text-[11px] font-medium text-[#92400E]">
                              Diff: {item.changes.join(', ')}
                            </div>
                          )}
                        </div>
                        {mapLink && (
                          <a
                            href={mapLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F5C4E] hover:underline whitespace-nowrap shrink-0"
                          >
                            Verify Pin
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {filtered.length > PAGE_SIZE && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#4E5B6B]">
                  <span className="font-mono tabular-nums">
                    Showing {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="min-h-[34px] px-3 py-1 rounded border border-[#CBD3DE] bg-white disabled:opacity-45 cursor-pointer"
                    >
                      Previous
                    </button>
                    <span className="font-mono tabular-nums">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="min-h-[34px] px-3 py-1 rounded border border-[#CBD3DE] bg-white disabled:opacity-45 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[#E2E6EC] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-[#64748B]">
            Existing passwords, photos, visits, students &amp; staff records are preserved on matched schools.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium text-[#334155] hover:bg-[#F6F7F9] cursor-pointer"
            >
              Close
            </button>
            {compared && (
              <button
                type="button"
                onClick={handleSaveToDatabase}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                Save &amp; Verify to Database
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
