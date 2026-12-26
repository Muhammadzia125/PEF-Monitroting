import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  ExternalLink,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  IndicatorStatus,
  IndicatorTemplate,
  School,
  SchoolCategory,
} from '../types/mne';
import { SCHOOL_CATEGORIES } from '../data/seedData';
import {
  exportIndicatorsCsv,
  formatDisplayDate,
  generateId,
  todayIso,
} from '../utils/storage';
import { IndicatorStatusText } from './StatusText';

interface IndicatorsViewProps {
  schools: School[];
  indicatorTemplates: IndicatorTemplate[];
  reviewerName: string;
  isAdmin: boolean;
  onUpdateSchool: (school: School) => void;
  onAddTemplate: (template: IndicatorTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
  onOpenSchool: (schoolId: string) => void;
  onNotify: (msg: string) => void;
}

const INDICATOR_CATEGORIES = [
  'Water & Sanitation',
  'Utilities',
  'Safety & Security',
  'Building',
  'Academics',
  'Administration',
  'Health & Hygiene',
  'Other',
];

const STATUS_OPTIONS: ('All' | IndicatorStatus)[] = [
  'All',
  'Approved',
  'Maintenance Required',
  'Rejected',
  'Pending',
];

export function IndicatorsView({
  schools,
  indicatorTemplates,
  reviewerName,
  isAdmin,
  onUpdateSchool,
  onAddTemplate,
  onDeleteTemplate,
  onOpenSchool,
  onNotify,
}: IndicatorsViewProps) {
  const [search, setSearch] = useState('');
  const [schoolFilter, setSchoolFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | SchoolCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | IndicatorStatus>('All');
  const [indicatorTypeFilter, setIndicatorTypeFilter] = useState<string>('All');
  const [templateManagerOpen, setTemplateManagerOpen] = useState(false);

  // New indicator template state
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState('Building');
  const [confirmDeleteTplId, setConfirmDeleteTplId] = useState<string | null>(null);

  const flatRows = useMemo(() => {
    const rows: {
      school: School;
      indicator: School['indicators'][number];
    }[] = [];
    for (const s of schools) {
      for (const ind of s.indicators) {
        rows.push({ school: s, indicator: ind });
      }
    }
    return rows;
  }, [schools]);

  const counts = useMemo(() => {
    let approved = 0;
    let maintenance = 0;
    let rejected = 0;
    let pending = 0;
    for (const r of flatRows) {
      if (r.indicator.status === 'Approved') approved++;
      else if (r.indicator.status === 'Maintenance Required') maintenance++;
      else if (r.indicator.status === 'Rejected') rejected++;
      else pending++;
    }
    return { total: flatRows.length, approved, maintenance, rejected, pending };
  }, [flatRows]);

  const indicatorLabels = useMemo(() => {
    const set = new Set<string>();
    for (const tpl of indicatorTemplates) set.add(tpl.label);
    for (const r of flatRows) set.add(r.indicator.label);
    return Array.from(set);
  }, [indicatorTemplates, flatRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flatRows.filter(({ school, indicator }) => {
      if (schoolFilter !== 'All' && school.id !== schoolFilter) return false;
      if (categoryFilter !== 'All' && school.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && indicator.status !== statusFilter) return false;
      if (indicatorTypeFilter !== 'All' && indicator.label !== indicatorTypeFilter) return false;
      if (!q) return true;
      return (
        school.name.toLowerCase().includes(q) ||
        (school.completeCode || '').toLowerCase().includes(q) ||
        school.emisCode.toLowerCase().includes(q) ||
        school.category.toLowerCase().includes(q) ||
        (school.phase || '').toLowerCase().includes(q) ||
        school.district.toLowerCase().includes(q) ||
        indicator.label.toLowerCase().includes(q) ||
        indicator.category.toLowerCase().includes(q) ||
        indicator.faultArea.toLowerCase().includes(q) ||
        indicator.remarks.toLowerCase().includes(q) ||
        indicator.reviewedBy.toLowerCase().includes(q)
      );
    });
  }, [flatRows, search, schoolFilter, categoryFilter, statusFilter, indicatorTypeFilter]);

  const handleUpdateIndicator = (
    school: School,
    indId: string,
    field: 'status' | 'faultArea' | 'remarks',
    value: string
  ) => {
    const nextIndicators = school.indicators.map((ind) =>
      ind.id === indId
        ? {
            ...ind,
            [field]: value,
            updatedAt: todayIso(),
            reviewedBy: reviewerName,
          }
        : ind
    );
    onUpdateSchool({
      ...school,
      indicators: nextIndicators,
      updatedAt: new Date().toISOString(),
    });
    if (field === 'status') {
      onNotify(`Marked "${school.name}" indicator as ${value}`);
    }
  };

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    const category = newCategory.trim() || 'Other';
    const tpl: IndicatorTemplate = {
      id: generateId('ind'),
      label,
      category,
    };
    onAddTemplate(tpl);
    setNewLabel('');
    setNewCategory('Building');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E6EC] pb-5">
        <div>
          <h1 className="text-[24px] sm:text-[26px] font-semibold tracking-tight text-[#0F172A]">
            Monitoring Indicators
          </h1>
          <p className="mt-1 text-[14px] text-[#4E5B6B]">
            Shared indicator checklist shown in both the Monitor and School portals. Review statuses, record exact fault places, and track approvals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTemplateManagerOpen((v) => !v)}
              className={`min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-md border text-[13px] font-medium cursor-pointer whitespace-nowrap ${
                templateManagerOpen
                  ? 'border-[#0F5C4E] bg-[#EAF3F1] text-[#0F5C4E]'
                  : 'border-[#CBD3DE] bg-white text-[#0F172A] hover:bg-[#F6F7F9]'
              }`}
            >
              <Settings2 className="w-4 h-4" />
              Manage Indicators ({indicatorTemplates.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              exportIndicatorsCsv(schools);
              onNotify('Exported monitoring indicators CSV');
            }}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#CBD3DE] bg-white text-[13px] font-medium text-[#0F172A] hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Admin-only Indicator Definitions Manager */}
      {isAdmin && templateManagerOpen && (
        <section className="bg-white border border-[#0F5C4E]/30 rounded-lg overflow-hidden">
          <div className="px-5 py-4 bg-[#EAF3F1]/60 border-b border-[#E2E6EC] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                Configure Indicators (Admin Only)
              </h2>
              <p className="text-[12px] text-[#4E5B6B] mt-0.5">
                Adding or deleting an indicator updates both the Monitor Portal and every School Principal Portal automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTemplateManagerOpen(false)}
              aria-label="Close indicator manager"
              className="p-1.5 rounded text-[#4E5B6B] hover:bg-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            onSubmit={handleCreateTemplate}
            className="p-4 sm:p-5 border-b border-[#EEF0F4] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-6">
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                New Indicator Title *
              </label>
              <input
                type="text"
                required
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="e.g. Solar Backup / Fire Extinguisher Check"
                className="w-full min-h-[42px] px-3 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[12px] font-medium text-[#334155] mb-1">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md"
              >
                {INDICATOR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-medium hover:bg-[#0B473C] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Indicator
              </button>
            </div>
          </form>

          <div className="divide-y divide-[#EEF0F4]">
            {indicatorTemplates.map((tpl) => {
              const isConfirming = confirmDeleteTplId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-[13px]"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[#0F172A]">{tpl.label}</span>
                    <span className="mx-2 text-[#CBD3DE]">·</span>
                    <span className="text-[#64748B]">{tpl.category}</span>
                  </div>
                  {isConfirming ? (
                    <div className="flex items-center gap-3 shrink-0 text-[12px]">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTemplate(tpl.id);
                          setConfirmDeleteTplId(null);
                        }}
                        className="font-medium text-[#B91C1C] hover:underline cursor-pointer"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTplId(null)}
                        className="text-[#4E5B6B] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={indicatorTemplates.length <= 1}
                      onClick={() => setConfirmDeleteTplId(tpl.id)}
                      aria-label={`Remove ${tpl.label}`}
                      className="p-1.5 rounded text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-[#E2E6EC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E6EC]">
        <div className="p-4">
          <div className="text-[12px] text-[#64748B]">Total Checks</div>
          <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#0F172A]">
            {counts.total}
          </div>
        </div>
        <div className="p-4 border-l lg:border-l-0 border-[#E2E6EC]">
          <div className="text-[12px] text-[#64748B]">Approved</div>
          <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#15803D]">
            {counts.approved}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[12px] text-[#64748B]">Maintenance Req.</div>
          <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#B45309]">
            {counts.maintenance}
          </div>
        </div>
        <div className="p-4 border-l lg:border-l-0 border-[#E2E6EC]">
          <div className="text-[12px] text-[#64748B]">Rejected</div>
          <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#B91C1C]">
            {counts.rejected}
          </div>
        </div>
        <div className="p-4 col-span-2 lg:col-span-1">
          <div className="text-[12px] text-[#64748B]">Pending Review</div>
          <div className="mt-1 text-[24px] font-semibold font-mono tabular-nums text-[#4E5B6B]">
            {counts.pending}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="relative sm:col-span-2 lg:col-span-4">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search school, code, fault place, or indicator..."
            className="w-full min-h-[42px] pl-9 pr-3 py-2 text-[14px] bg-white border border-[#CBD3DE] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F5C4E]/30 focus:border-[#0F5C4E]"
          />
        </div>
        <select
          value={schoolFilter}
          onChange={(e) => setSchoolFilter(e.target.value)}
          aria-label="Filter by school"
          className="lg:col-span-2 min-h-[42px] px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
        >
          <option value="All">All Schools</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={indicatorTypeFilter}
          onChange={(e) => setIndicatorTypeFilter(e.target.value)}
          aria-label="Filter by indicator"
          className="lg:col-span-2 min-h-[42px] px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
        >
          <option value="All">All Indicators</option>
          {indicatorLabels.map((lbl) => (
            <option key={lbl} value={lbl}>
              {lbl}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | SchoolCategory)}
          aria-label="Filter by school category"
          className="lg:col-span-2 min-h-[42px] px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
        >
          <option value="All">All Categories</option>
          {SCHOOL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | IndicatorStatus)}
          aria-label="Filter by indicator status"
          className="lg:col-span-2 min-h-[42px] px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
        >
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st === 'All' ? 'All Statuses' : st}
            </option>
          ))}
        </select>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-[12px] text-[#64748B]">
        <span>
          Showing <strong className="text-[#0F172A] font-mono">{filteredRows.length}</strong> of{' '}
          <span className="font-mono">{flatRows.length}</span> indicator entries
        </span>
        {(search ||
          schoolFilter !== 'All' ||
          categoryFilter !== 'All' ||
          statusFilter !== 'All' ||
          indicatorTypeFilter !== 'All') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSchoolFilter('All');
              setCategoryFilter('All');
              setStatusFilter('All');
              setIndicatorTypeFilter('All');
            }}
            className="text-[#0F5C4E] font-medium hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {filteredRows.length === 0 ? (
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-12 text-center">
          <CheckSquare className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
          <p className="text-[14px] text-[#4E5B6B]">No indicators match your current filters.</p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredRows.map(({ school, indicator }) => (
              <div
                key={`${school.id}-${indicator.id}`}
                className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-[14px] text-[#0F172A]">
                      {indicator.label}
                    </div>
                    <div className="text-[12px] text-[#64748B] mt-0.5">{indicator.category}</div>
                  </div>
                  <IndicatorStatusText status={indicator.status} />
                </div>

                <div className="pt-2 border-t border-[#EEF0F4] flex items-center justify-between gap-2 text-[12px]">
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-[#0F172A]">{school.name}</span>
                    <span className="mx-1.5 text-[#CBD3DE]">·</span>
                    <span className="font-mono text-[#4E5B6B]">
                      {school.completeCode || school.emisCode}
                    </span>
                    <span className="mx-1.5 text-[#CBD3DE]">·</span>
                    <span className="font-semibold text-[#0F5C4E]">{school.category}</span>
                    <span className="mx-1 text-[#CBD3DE]">/</span>
                    <span className="text-[#4E5B6B]">{school.phase}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenSchool(school.id)}
                    className="text-[#0F5C4E] font-medium shrink-0 inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    Open
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                <div className="space-y-2">
                  <select
                    value={indicator.status}
                    onChange={(e) =>
                      handleUpdateIndicator(
                        school,
                        indicator.id,
                        'status',
                        e.target.value as IndicatorStatus
                      )
                    }
                    className="w-full min-h-[40px] px-2.5 py-1.5 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Maintenance Required">Maintenance Required</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                  <input
                    type="text"
                    value={indicator.faultArea}
                    onChange={(e) =>
                      handleUpdateIndicator(school, indicator.id, 'faultArea', e.target.value)
                    }
                    placeholder="Exact fault area / place"
                    className="w-full min-h-[40px] px-3 py-1.5 text-[13px] border border-[#CBD3DE] rounded-md"
                  />
                  <input
                    type="text"
                    value={indicator.remarks}
                    onChange={(e) =>
                      handleUpdateIndicator(school, indicator.id, 'remarks', e.target.value)
                    }
                    placeholder="Remarks / inspection note"
                    className="w-full min-h-[40px] px-3 py-1.5 text-[13px] border border-[#CBD3DE] rounded-md"
                  />
                </div>

                <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                  {indicator.reviewedBy ? `Reviewed by ${indicator.reviewedBy} · ` : ''}
                  Updated {formatDisplayDate(indicator.updatedAt)}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E6EC] bg-[#FAFBFD] text-[12px] font-medium text-[#4E5B6B]">
                    <th className="py-3 px-5">School &amp; Code</th>
                    <th className="py-3 px-4">Indicator</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Fault Area / Place</th>
                    <th className="py-3 px-4">Remarks</th>
                    <th className="py-3 px-5 text-right">Last Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F4] text-[13px]">
                  {filteredRows.map(({ school, indicator }) => (
                    <tr key={`${school.id}-${indicator.id}`} className="hover:bg-[#F6F7F9]">
                      <td className="py-3 px-5 max-w-[230px]">
                        <button
                          type="button"
                          onClick={() => onOpenSchool(school.id)}
                          className="font-medium text-[#0F172A] hover:text-[#0F5C4E] hover:underline text-left cursor-pointer block truncate max-w-full"
                        >
                          {school.name}
                        </button>
                        <div className="text-[11px] text-[#64748B] mt-0.5 truncate tabular-nums">
                          <span className="font-mono text-[#0F172A]">
                            {school.completeCode || school.emisCode}
                          </span>
                          <span className="mx-1 text-[#CBD3DE]">·</span>
                          <span className="font-semibold text-[#0F5C4E]">{school.category}</span>
                          <span className="mx-1 text-[#CBD3DE]">/</span>
                          <span>{school.phase}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 min-w-[190px]">
                        <div className="font-medium text-[#0F172A]">{indicator.label}</div>
                        <div className="text-[11px] text-[#64748B]">{indicator.category}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <select
                          value={indicator.status}
                          onChange={(e) =>
                            handleUpdateIndicator(
                              school,
                              indicator.id,
                              'status',
                              e.target.value as IndicatorStatus
                            )
                          }
                          aria-label={`Status for ${school.name} - ${indicator.label}`}
                          className="min-h-[36px] px-2 py-1 text-[12px] font-medium bg-white border border-[#CBD3DE] rounded-md"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Approved">Approved</option>
                          <option value="Maintenance Required">Maintenance Required</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 min-w-[170px]">
                        <input
                          type="text"
                          value={indicator.faultArea}
                          onChange={(e) =>
                            handleUpdateIndicator(
                              school,
                              indicator.id,
                              'faultArea',
                              e.target.value
                            )
                          }
                          placeholder="Exact place..."
                          className="w-full min-h-[36px] px-2.5 py-1 text-[12px] border border-[#E2E6EC] rounded focus:border-[#0F5C4E] focus:outline-none bg-white"
                        />
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <input
                          type="text"
                          value={indicator.remarks}
                          onChange={(e) =>
                            handleUpdateIndicator(school, indicator.id, 'remarks', e.target.value)
                          }
                          placeholder="Add remarks..."
                          className="w-full min-h-[36px] px-2.5 py-1 text-[12px] border border-[#E2E6EC] rounded focus:border-[#0F5C4E] focus:outline-none bg-white"
                        />
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap text-[11px] text-[#64748B]">
                        <div className="font-mono tabular-nums text-[#0F172A]">
                          {formatDisplayDate(indicator.updatedAt)}
                        </div>
                        <div className="truncate max-w-[130px] ml-auto">
                          {indicator.reviewedBy || 'Unreviewed'}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
