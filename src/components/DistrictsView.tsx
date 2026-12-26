import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { getProvincesFromDistricts } from '../data/pakistanGeo';
import type { DistrictEntry, School } from '../types/mne';
import { generateId } from '../utils/storage';

interface DistrictsViewProps {
  districts: DistrictEntry[];
  schools: School[];
  onAddDistrict: (entry: DistrictEntry) => void;
  onUpdateDistrict: (entry: DistrictEntry, previousName?: string) => void;
  onDeleteDistrict: (districtId: string) => void;
  onRemoveTehsil: (districtId: string, tehsilName: string) => void;
  onAddTehsil: (districtId: string, tehsilName: string) => void;
}

export function DistrictsView({
  districts,
  schools,
  onAddDistrict,
  onUpdateDistrict,
  onDeleteDistrict,
  onRemoveTehsil,
  onAddTehsil,
}: DistrictsViewProps) {
  const [provinceFilter, setProvinceFilter] = useState('Punjab');
  const [search, setSearch] = useState('');
  const [newProvince, setNewProvince] = useState('Punjab');
  const [newDistrictName, setNewDistrictName] = useState('');
  const [newTehsilDrafts, setNewTehsilDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const provinceOptions = useMemo(() => getProvincesFromDistricts(districts), [districts]);

  const filteredDistricts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return districts
      .filter((d) => provinceFilter === 'All' || (d.province || 'Punjab') === provinceFilter)
      .filter((d) => {
        if (!q) return true;
        return (
          d.name.toLowerCase().includes(q) ||
          (d.province || '').toLowerCase().includes(q) ||
          d.tehsils.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [districts, provinceFilter, search]);

  const schoolCountByDistrict = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of schools) {
      map.set(s.district, (map.get(s.district) || 0) + 1);
    }
    return map;
  }, [schools]);

  const totalTehsils = useMemo(
    () => districts.reduce((sum, d) => sum + d.tehsils.length, 0),
    [districts]
  );

  const handleCreateDistrict = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDistrictName.trim();
    if (!trimmed) return;
    if (
      districts.some(
        (d) =>
          (d.province || 'Punjab') === newProvince &&
          d.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setError(`District "${trimmed}" already exists in ${newProvince}.`);
      return;
    }
    setError('');
    onAddDistrict({
      id: generateId('dst'),
      province: newProvince,
      name: trimmed,
      tehsils: [],
    });
    setProvinceFilter(newProvince);
    setNewDistrictName('');
  };

  const handleAddTehsilSubmit = (e: React.FormEvent, district: DistrictEntry) => {
    e.preventDefault();
    const value = (newTehsilDrafts[district.id] || '').trim();
    if (!value) return;
    if (district.tehsils.some((t) => t.toLowerCase() === value.toLowerCase())) {
      setError(`Tehsil "${value}" already exists in ${district.name}.`);
      return;
    }
    setError('');
    onAddTehsil(district.id, value);
    setNewTehsilDrafts((prev) => ({ ...prev, [district.id]: '' }));
  };

  const handleSaveRename = (district: DistrictEntry) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    setError('');
    onUpdateDistrict({ ...district, name: trimmed }, district.name);
    setEditingId(null);
    setEditingName('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E6EC] pb-5">
        <h1 className="text-[24px] sm:text-[26px] font-semibold tracking-tight text-[#0F172A]">
          Provinces, Districts &amp; Tehsils
        </h1>
        <p className="mt-1 text-[14px] text-[#4E5B6B]">
          Pre-loaded with {provinceOptions.length} provinces/territories, {districts.length} districts (all 41 Punjab districts included), and {totalTehsils} tehsils. Add, rename, or delete anytime.
        </p>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-md bg-[#FEE2E2] text-[#991B1B] text-[13px] font-medium">
          {error}
        </div>
      )}

      {/* Add District Form */}
      <form
        onSubmit={handleCreateDistrict}
        className="bg-white border border-[#E2E6EC] rounded-lg p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-4">
          <label className="block text-[12px] font-medium text-[#475569] mb-1">Province / Territory</label>
          <select
            value={newProvince}
            onChange={(e) => setNewProvince(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
          >
            {provinceOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-5">
          <label className="block text-[12px] font-medium text-[#475569] mb-1">New District Name</label>
          <input
            type="text"
            value={newDistrictName}
            onChange={(e) => {
              setNewDistrictName(e.target.value);
              if (error) setError('');
            }}
            placeholder="Enter new district name"
            className="w-full min-h-[42px] px-3.5 py-2 text-[14px] border border-[#CBD3DE] rounded-md"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add District
          </button>
        </div>
      </form>

      {/* Filter Bars */}
      <div className="flex flex-col sm:flex-row gap-3">
        <select
          value={provinceFilter}
          onChange={(e) => setProvinceFilter(e.target.value)}
          aria-label="Filter by province"
          className="min-h-[42px] px-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md sm:w-64"
        >
          <option value="All">All Provinces ({districts.length})</option>
          {provinceOptions.map((p) => {
            const cnt = districts.filter((d) => (d.province || 'Punjab') === p).length;
            return (
              <option key={p} value={p}>
                {p} ({cnt})
              </option>
            );
          })}
        </select>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search district or tehsil name..."
            className="w-full min-h-[42px] pl-9 pr-3 py-2 text-[13px] bg-white border border-[#CBD3DE] rounded-md"
          />
        </div>
      </div>

      {/* District Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredDistricts.map((district) => {
          const isEditing = editingId === district.id;
          const isConfirming = confirmDeleteId === district.id;
          const sCount = schoolCountByDistrict.get(district.name) || 0;
          return (
            <div key={district.id} className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#0F5C4E]">
                    {district.province || 'Punjab'}
                  </div>
                  {isEditing ? (
                    <div className="flex items-center gap-1.5 mt-1">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="flex-1 min-h-[34px] px-2.5 py-1 text-[14px] border border-[#0F5C4E] rounded"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveRename(district)}
                        aria-label="Save name"
                        className="p-1.5 text-[#15803D] cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel"
                        className="p-1.5 text-[#64748B] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="text-[16px] font-semibold text-[#0F172A]">
                      {district.name}
                    </div>
                  )}
                  <div className="text-[12px] text-[#64748B] font-mono">
                    {district.tehsils.length} tehsils · {sCount} schools
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(district.id);
                        setEditingName(district.name);
                      }}
                      aria-label={`Rename ${district.name}`}
                      className="p-1.5 rounded text-[#4E5B6B] hover:bg-[#EEF0F4] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                  {isConfirming ? (
                    <div className="flex items-center gap-2 text-[12px]">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDistrict(district.id);
                          setConfirmDeleteId(null);
                        }}
                        className="font-semibold text-[#B91C1C] cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[#4E5B6B] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(district.id)}
                      aria-label={`Delete ${district.name}`}
                      className="p-1.5 rounded text-[#4E5B6B] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {district.tehsils.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F6F7F9] border border-[#E2E6EC] text-[12px] text-[#0F172A]"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => onRemoveTehsil(district.id, t)}
                      aria-label={`Remove ${t}`}
                      className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              <form onSubmit={(e) => handleAddTehsilSubmit(e, district)} className="flex gap-2">
                <input
                  type="text"
                  value={newTehsilDrafts[district.id] || ''}
                  onChange={(e) =>
                    setNewTehsilDrafts((prev) => ({ ...prev, [district.id]: e.target.value }))
                  }
                  placeholder={`Add tehsil in ${district.name}...`}
                  className="flex-1 min-h-[36px] px-2.5 py-1 text-[12px] border border-[#CBD3DE] rounded-md"
                />
                <button
                  type="submit"
                  className="min-h-[36px] px-3 py-1 rounded-md border border-[#CBD3DE] bg-[#FAFBFD] text-[12px] font-medium hover:bg-[#EEF0F4] cursor-pointer"
                >
                  Add
                </button>
              </form>
            </div>
          );
        })}
      </div>
    </div>
  );
}
