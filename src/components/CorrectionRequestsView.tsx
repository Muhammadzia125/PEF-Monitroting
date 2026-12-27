import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { InspectionAssignment, School } from '../types/mne';

interface CorrectionRequestsViewProps {
  assignments: InspectionAssignment[];
  schools: School[];
  currentAdminName: string;
  onDecideCorrection: (
    assignment: InspectionAssignment,
    decision: 'Accepted' | 'Rejected',
    note: string
  ) => Promise<void> | void;
  onOpenSchool: (schoolId: string) => void;
}

type CorrectionTab = 'pending' | 'accepted' | 'rejected' | 'all';

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  let hh = d.getHours();
  const min = String(d.getMinutes()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  hh = hh % 12 || 12;
  return `${dd}-${mm}-${yyyy} ${hh}:${min} ${ampm}`;
}

function getEffectiveStatus(a: InspectionAssignment): 'Pending' | 'Accepted' | 'Rejected' | null {
  if (a.correctionRequested) return 'Pending';
  if (a.correctionStatus === 'Accepted') return 'Accepted';
  if (a.correctionStatus === 'Rejected') return 'Rejected';
  if (a.correctionStatus === 'Pending') return 'Pending';
  return null;
}

export function CorrectionRequestsView({
  assignments,
  schools,
  currentAdminName,
  onDecideCorrection,
  onOpenSchool,
}: CorrectionRequestsViewProps) {
  const [tab, setTab] = useState<CorrectionTab>('pending');
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [rejectErrorId, setRejectErrorId] = useState<string | null>(null);

  const schoolMap = useMemo(() => {
    const map = new Map<string, School>();
    for (const s of schools) map.set(s.id, s);
    return map;
  }, [schools]);

  const allCorrectionRows = useMemo(() => {
    return assignments
      .map((a) => ({
        assignment: a,
        school: schoolMap.get(a.schoolId) || null,
        effectiveStatus: getEffectiveStatus(a),
      }))
      .filter((row) => row.effectiveStatus !== null)
      .sort((a, b) => {
        const aTime =
          a.assignment.correctionRequestedAt ||
          a.assignment.correctionDecidedAt ||
          a.assignment.updatedAt ||
          '';
        const bTime =
          b.assignment.correctionRequestedAt ||
          b.assignment.correctionDecidedAt ||
          b.assignment.updatedAt ||
          '';
        return bTime.localeCompare(aTime);
      });
  }, [assignments, schoolMap]);

  const counts = useMemo(() => {
    let pending = 0;
    let accepted = 0;
    let rejected = 0;
    for (const row of allCorrectionRows) {
      if (row.effectiveStatus === 'Pending') pending++;
      else if (row.effectiveStatus === 'Accepted') accepted++;
      else if (row.effectiveStatus === 'Rejected') rejected++;
    }
    return { pending, accepted, rejected, all: allCorrectionRows.length };
  }, [allCorrectionRows]);

  const districts = useMemo(() => {
    const set = new Set<string>();
    for (const row of allCorrectionRows) {
      if (row.school?.district) set.add(row.school.district);
    }
    return ['All', ...Array.from(set).sort()];
  }, [allCorrectionRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCorrectionRows.filter((row) => {
      if (tab === 'pending' && row.effectiveStatus !== 'Pending') return false;
      if (tab === 'accepted' && row.effectiveStatus !== 'Accepted') return false;
      if (tab === 'rejected' && row.effectiveStatus !== 'Rejected') return false;
      if (districtFilter !== 'All' && row.school?.district !== districtFilter) return false;
      if (categoryFilter !== 'All' && row.school?.category !== categoryFilter) return false;
      if (q) {
        const hay = [
          row.school?.name || '',
          row.school?.emisCode || '',
          row.school?.completeCode || '',
          row.school?.district || '',
          row.school?.tehsil || '',
          row.assignment.monitorName || '',
          row.assignment.correctionReason || '',
          row.assignment.correctionRequestedBy || '',
          row.assignment.visitType || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allCorrectionRows, tab, districtFilter, categoryFilter, search]);

  const handleDecision = async (
    assignment: InspectionAssignment,
    decision: 'Accepted' | 'Rejected'
  ) => {
    const note = (noteById[assignment.id] || '').trim();
    if (decision === 'Rejected' && !note) {
      setRejectErrorId(assignment.id);
      return;
    }
    setRejectErrorId(null);
    setPendingActionId(assignment.id);
    try {
      await onDecideCorrection(assignment, decision, note);
      setNoteById((prev) => {
        const next = { ...prev };
        delete next[assignment.id];
        return next;
      });
    } finally {
      setPendingActionId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setTab('pending')}
          className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
            tab === 'pending'
              ? 'bg-[#FFFBEB] border-[#D97706] shadow-sm'
              : 'bg-white border-[#E2E6EC] hover:border-[#CBD3DE]'
          }`}
        >
          <div className="flex items-center justify-between">
            <Clock className="w-5 h-5 text-[#D97706]" />
            <span className="text-[24px] font-bold font-mono tabular-nums text-[#B45309]">
              {counts.pending}
            </span>
          </div>
          <div className="text-[13px] font-semibold text-[#0F172A] mt-2">Pending Review</div>
          <div className="text-[11px] text-[#64748B]">Awaiting admin action</div>
        </button>

        <button
          type="button"
          onClick={() => setTab('accepted')}
          className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
            tab === 'accepted'
              ? 'bg-[#ECFDF5] border-[#059669] shadow-sm'
              : 'bg-white border-[#E2E6EC] hover:border-[#CBD3DE]'
          }`}
        >
          <div className="flex items-center justify-between">
            <CheckCircle2 className="w-5 h-5 text-[#059669]" />
            <span className="text-[24px] font-bold font-mono tabular-nums text-[#047857]">
              {counts.accepted}
            </span>
          </div>
          <div className="text-[13px] font-semibold text-[#0F172A] mt-2">Accepted</div>
          <div className="text-[11px] text-[#64748B]">Reopened for correction</div>
        </button>

        <button
          type="button"
          onClick={() => setTab('rejected')}
          className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
            tab === 'rejected'
              ? 'bg-[#FEF2F2] border-[#DC2626] shadow-sm'
              : 'bg-white border-[#E2E6EC] hover:border-[#CBD3DE]'
          }`}
        >
          <div className="flex items-center justify-between">
            <XCircle className="w-5 h-5 text-[#DC2626]" />
            <span className="text-[24px] font-bold font-mono tabular-nums text-[#B91C1C]">
              {counts.rejected}
            </span>
          </div>
          <div className="text-[13px] font-semibold text-[#0F172A] mt-2">Rejected</div>
          <div className="text-[11px] text-[#64748B]">Kept as originally submitted</div>
        </button>

        <button
          type="button"
          onClick={() => setTab('all')}
          className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
            tab === 'all'
              ? 'bg-[#EFF6FF] border-[#0A3BA8] shadow-sm'
              : 'bg-white border-[#E2E6EC] hover:border-[#CBD3DE]'
          }`}
        >
          <div className="flex items-center justify-between">
            <AlertTriangle className="w-5 h-5 text-[#0A3BA8]" />
            <span className="text-[24px] font-bold font-mono tabular-nums text-[#0A3BA8]">
              {counts.all}
            </span>
          </div>
          <div className="text-[13px] font-semibold text-[#0F172A] mt-2">All Requests</div>
          <div className="text-[11px] text-[#64748B]">Full decision log</div>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-[#E2E6EC] p-3.5 flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by school, code, monitor, district, or reason..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-[#CBD3DE] text-[13px] focus:outline-none focus:border-[#0A3BA8]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[40px] px-3 rounded-lg border border-[#CBD3DE] bg-white text-[13px] focus:outline-none focus:border-[#0A3BA8]"
        >
          <option value="All">All Categories</option>
          <option value="FAS">FAS</option>
          <option value="EVS">EVS</option>
          <option value="NSP">NSP</option>
          <option value="PSRap">PSRap</option>
        </select>
        <select
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="min-h-[40px] px-3 rounded-lg border border-[#CBD3DE] bg-white text-[13px] focus:outline-none focus:border-[#0A3BA8]"
        >
          {districts.map((d) => (
            <option key={d} value={d}>
              {d === 'All' ? 'All Districts' : d}
            </option>
          ))}
        </select>
      </div>

      {/* Request Cards */}
      {filteredRows.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E6EC] px-6 py-12 text-center">
          <div className="w-12 h-12 rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="text-[15px] font-semibold text-[#0F172A]">
            {tab === 'pending'
              ? 'No pending correction requests'
              : 'No matching correction requests'}
          </div>
          <p className="text-[13px] text-[#64748B] mt-1 max-w-md mx-auto">
            {tab === 'pending'
              ? 'When a monitor submits a Correction Request from the mobile app, it appears here immediately for your Accept or Reject decision.'
              : 'Try adjusting your search or filter to view other correction records.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRows.map(({ assignment, school, effectiveStatus }) => {
            const isPending = effectiveStatus === 'Pending';
            const isAccepted = effectiveStatus === 'Accepted';
            const isBusy = pendingActionId === assignment.id;
            const noteValue = noteById[assignment.id] || '';
            const showRejectError = rejectErrorId === assignment.id;
            const code = school?.completeCode || school?.emisCode || assignment.schoolId;

            return (
              <div
                key={assignment.id}
                className="bg-white rounded-xl border border-[#E2E6EC] shadow-[0_1px_4px_rgba(15,23,42,0.04)] overflow-hidden"
              >
                <div className="p-4 lg:p-5 space-y-3">
                  {/* Top Meta Row */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            isPending
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : isAccepted
                              ? 'bg-[#D1FAE5] text-[#047857]'
                              : 'bg-[#FEE2E2] text-[#B91C1C]'
                          }`}
                        >
                          {isPending && <Clock className="w-3 h-3" />}
                          {isAccepted && <CheckCircle2 className="w-3 h-3" />}
                          {!isPending && !isAccepted && <XCircle className="w-3 h-3" />}
                          {effectiveStatus === 'Pending'
                            ? 'Pending Review'
                            : effectiveStatus === 'Accepted'
                            ? 'Accepted & Reopened'
                            : 'Rejected'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#0A3BA8] text-[11px] font-semibold">
                          {assignment.visitType}
                        </span>
                        {school?.category && (
                          <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#334155] text-[11px] font-semibold">
                            {school.category}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[16px] font-bold text-[#0F172A]">
                          {school?.name || 'School Record'}
                        </h3>
                        <span className="text-[12px] font-mono text-[#64748B]">{code}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#475569]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#EF4444]" />
                          {school?.tehsil ? `${school.tehsil}, ` : ''}
                          {school?.district || '—'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-[#0F5C4E]" />
                          Requested by{' '}
                          <strong className="text-[#0F172A]">
                            {assignment.correctionRequestedBy || assignment.monitorName}
                          </strong>
                        </span>
                        <span className="text-[#64748B]">
                          {formatDateTime(assignment.correctionRequestedAt)}
                        </span>
                      </div>
                    </div>

                    {school && (
                      <button
                        type="button"
                        onClick={() => onOpenSchool(school.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD3DE] text-[12px] font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open School
                      </button>
                    )}
                  </div>

                  {/* Monitor Reason Box */}
                  <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] px-4 py-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      Monitor Correction Request Reason
                    </div>
                    <p className="text-[13.5px] text-[#0F172A] mt-1 leading-relaxed break-words">
                      {assignment.correctionReason || 'No description provided.'}
                    </p>
                  </div>

                  {/* Decision Section */}
                  {isPending ? (
                    <div className="pt-1 space-y-2.5">
                      <div>
                        <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                          Admin Remarks / Decision Note{' '}
                          <span className="font-normal text-[#64748B]">
                            (optional for Accept, required for Reject)
                          </span>
                        </label>
                        <textarea
                          rows={2}
                          value={noteValue}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNoteById((prev) => ({ ...prev, [assignment.id]: val }));
                            if (showRejectError && val.trim()) setRejectErrorId(null);
                          }}
                          placeholder={`Add instructions for ${assignment.monitorName} (reviewed by ${currentAdminName})...`}
                          className={`w-full px-3 py-2 rounded-lg border text-[13px] focus:outline-none ${
                            showRejectError
                              ? 'border-[#DC2626] focus:border-[#DC2626]'
                              : 'border-[#CBD3DE] focus:border-[#0A3BA8]'
                          }`}
                        />
                        {showRejectError && (
                          <div className="text-[12px] text-[#DC2626] mt-1 font-medium">
                            Please enter a short reason before rejecting this correction request.
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(assignment, 'Rejected')}
                          className="min-h-[40px] px-4 rounded-lg border border-[#DC2626]/40 bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject Request
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(assignment, 'Accepted')}
                          className="min-h-[40px] px-5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Accept &amp; Reopen for Edit
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`rounded-lg border px-4 py-2.5 text-[13px] ${
                        isAccepted
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                          : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      }`}
                    >
                      <div className="font-semibold">
                        {isAccepted ? 'Accepted & Reopened' : 'Rejected'} by{' '}
                        {assignment.correctionDecidedBy || 'Administrator'}
                        {assignment.correctionDecidedAt
                          ? ` • ${formatDateTime(assignment.correctionDecidedAt)}`
                          : ''}
                      </div>
                      {assignment.correctionDecisionNote && (
                        <div className="mt-0.5 break-words">{assignment.correctionDecisionNote}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
