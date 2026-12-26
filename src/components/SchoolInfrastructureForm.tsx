import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save, ShieldAlert } from 'lucide-react';
import { computeInfrastructureScore } from '../data/pefPolicies';
import type { School, SchoolInfrastructure } from '../types/mne';
import { todayIso } from '../utils/storage';

interface SchoolInfrastructureFormProps {
  school: School;
  readOnly?: boolean;
  onSave: (updated: School) => void;
  onNotify: (msg: string) => void;
}

export function SchoolInfrastructureForm({
  school,
  readOnly = false,
  onSave,
  onNotify,
}: SchoolInfrastructureFormProps) {
  const [form, setForm] = useState<SchoolInfrastructure>(school.infrastructure);

  useEffect(() => {
    setForm(school.infrastructure);
  }, [school.id, school.infrastructure]);

  const score = computeInfrastructureScore(form);

  const setField = <K extends keyof SchoolInfrastructure>(
    key: K,
    value: SchoolInfrastructure[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const saved: SchoolInfrastructure = {
      ...form,
      lastUpdatedAt: todayIso(),
    };
    onSave({
      ...school,
      classrooms: saved.totalClassrooms,
      functionalClassrooms: saved.functionalClassrooms,
      utilities: {
        electricity: saved.electricity,
        drinkingWater: saved.drinkingWaterFunctional && saved.drinkingWaterSource !== 'None',
        boundaryWall: saved.boundaryWallStatus === 'Complete',
        washrooms: saved.functionalToilets > 0,
        scienceLab: saved.scienceLab,
        library: saved.library,
      },
      infrastructure: saved,
      updatedAt: new Date().toISOString(),
    });
    onNotify('PEF Infrastructure Form saved.');
  };

  const Checkbox = ({
    label,
    checked,
    onChange,
  }: {
    label: string;
    checked: boolean;
    onChange: (val: boolean) => void;
  }) => (
    <label className="flex items-center gap-2.5 p-2.5 rounded-md border border-[#E2E6EC] bg-[#FAFBFD] hover:bg-white cursor-pointer text-[13px] text-[#0F172A]">
      <input
        type="checkbox"
        disabled={readOnly}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-[#0F5C4E] rounded shrink-0"
      />
      <span className="leading-snug">{label}</span>
    </label>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Compliance Score Summary */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-[16px] font-semibold text-[#0F172A]">
            PEF School Infrastructure Form
          </h3>
          <p className="text-[12px] text-[#64748B]">
            Last updated: <span className="font-mono">{form.lastUpdatedAt || '—'}</span> · Aligned with Punjab Education Foundation Building &amp; WASH SOPs
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-[#64748B] font-semibold">
              Compliance Score
            </div>
            <div
              className={`text-[24px] font-bold font-mono tabular-nums leading-tight ${
                score >= 80 ? 'text-[#15803D]' : score >= 60 ? 'text-[#B45309]' : 'text-[#B91C1C]'
              }`}
            >
              {score}%
            </div>
          </div>
          {score >= 80 ? (
            <CheckCircle2 className="w-7 h-7 text-[#15803D]" />
          ) : (
            <ShieldAlert className="w-7 h-7 text-[#B45309]" />
          )}
        </div>
      </div>

      {/* Building & Classrooms */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
        <h4 className="text-[14px] font-semibold text-[#0F5C4E] border-b border-[#EEF0F4] pb-2">
          1. Building Structure, Classrooms &amp; Boundary Wall
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Building Ownership
            </label>
            <select
              disabled={readOnly}
              value={form.buildingOwnership}
              onChange={(e) =>
                setField('buildingOwnership', e.target.value as SchoolInfrastructure['buildingOwnership'])
              }
              className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
            >
              <option value="Owned">Owned</option>
              <option value="Rented">Rented</option>
              <option value="Community / Donated">Community / Donated</option>
              <option value="Government">Government</option>
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Building Condition
            </label>
            <select
              disabled={readOnly}
              value={form.buildingCondition}
              onChange={(e) =>
                setField('buildingCondition', e.target.value as SchoolInfrastructure['buildingCondition'])
              }
              className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
            >
              <option value="Good">Good (Safe)</option>
              <option value="Fair">Fair (Minor Wear)</option>
              <option value="Needs Repair">Needs Repair</option>
              <option value="Dangerous">Dangerous / Unsafe</option>
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Boundary Wall Status
            </label>
            <select
              disabled={readOnly}
              value={form.boundaryWallStatus}
              onChange={(e) =>
                setField('boundaryWallStatus', e.target.value as SchoolInfrastructure['boundaryWallStatus'])
              }
              className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
            >
              <option value="Complete">Complete</option>
              <option value="Partial">Partial</option>
              <option value="Damaged">Damaged</option>
              <option value="None">None</option>
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Boundary Wall Height (ft)
            </label>
            <input
              type="number"
              min={0}
              max={20}
              disabled={readOnly}
              value={form.boundaryWallHeightFt}
              onChange={(e) => setField('boundaryWallHeightFt', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Total Classrooms
            </label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.totalClassrooms}
              onChange={(e) => setField('totalClassrooms', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Functional Classrooms
            </label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.functionalClassrooms}
              onChange={(e) => setField('functionalClassrooms', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Dangerous Classrooms
            </label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.dangerousClassrooms}
              onChange={(e) => setField('dangerousClassrooms', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Cleanliness Status
            </label>
            <select
              disabled={readOnly}
              value={form.cleanlinessStatus}
              onChange={(e) =>
                setField('cleanlinessStatus', e.target.value as SchoolInfrastructure['cleanlinessStatus'])
              }
              className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
            >
              <option value="Good">Good</option>
              <option value="Satisfactory">Satisfactory</option>
              <option value="Poor">Poor</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Checkbox
            label="Main Gate Functional & Lockable"
            checked={form.mainGateFunctional}
            onChange={(v) => setField('mainGateFunctional', v)}
          />
          <Checkbox
            label="PEF Partnership Board Displayed at Gate"
            checked={form.pefBoardDisplayed}
            onChange={(v) => setField('pefBoardDisplayed', v)}
          />
          <Checkbox
            label="Latest QAT Result Summary Displayed"
            checked={form.qatResultDisplayed}
            onChange={(v) => setField('qatResultDisplayed', v)}
          />
        </div>
      </section>

      {/* WASH & Drinking Water */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
        <h4 className="text-[14px] font-semibold text-[#0F5C4E] border-b border-[#EEF0F4] pb-2">
          2. Washrooms, Drinking Water &amp; Hygiene (WASH)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2">
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Drinking Water Source
            </label>
            <select
              disabled={readOnly}
              value={form.drinkingWaterSource}
              onChange={(e) =>
                setField('drinkingWaterSource', e.target.value as SchoolInfrastructure['drinkingWaterSource'])
              }
              className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
            >
              <option value="Filtration Plant">Filtration Plant</option>
              <option value="Electric Cooler">Electric Cooler</option>
              <option value="Hand Pump">Hand Pump</option>
              <option value="WASA / Tap">WASA / Tap</option>
              <option value="None">None</option>
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Total Toilets
            </label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.totalToilets}
              onChange={(e) => setField('totalToilets', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">
              Functional Toilets
            </label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.functionalToilets}
              onChange={(e) => setField('functionalToilets', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Girls</label>
              <input
                type="number"
                min={0}
                disabled={readOnly}
                value={form.girlsToilets}
                onChange={(e) => setField('girlsToilets', Number(e.target.value) || 0)}
                className="w-full min-h-[42px] px-2.5 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Boys</label>
              <input
                type="number"
                min={0}
                disabled={readOnly}
                value={form.boysToilets}
                onChange={(e) => setField('boysToilets', Number(e.target.value) || 0)}
                className="w-full min-h-[42px] px-2.5 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
              />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Checkbox
            label="Drinking Water Clean & Functional"
            checked={form.drinkingWaterFunctional}
            onChange={(v) => setField('drinkingWaterFunctional', v)}
          />
          <Checkbox
            label="Water Filtration Installed"
            checked={form.waterFiltration}
            onChange={(v) => setField('waterFiltration', v)}
          />
          <Checkbox
            label="Handwashing Station with Soap"
            checked={form.handwashingStation}
            onChange={(v) => setField('handwashingStation', v)}
          />
        </div>
      </section>

      {/* Utilities, Furniture & Safety */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
        <h4 className="text-[14px] font-semibold text-[#0F5C4E] border-b border-[#EEF0F4] pb-2">
          3. Electricity, Furniture, Labs &amp; Safety Facilities
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Fans Count</label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.fansCount}
              onChange={(e) => setField('fansCount', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Lights Count</label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.lightsCount}
              onChange={(e) => setField('lightsCount', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Student Desks</label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.studentDesks}
              onChange={(e) => setField('studentDesks', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Teacher Chairs</label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.teacherChairs}
              onChange={(e) => setField('teacherChairs', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#475569] mb-1">Whiteboards</label>
            <input
              type="number"
              min={0}
              disabled={readOnly}
              value={form.whiteboards}
              onChange={(e) => setField('whiteboards', Number(e.target.value) || 0)}
              className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Checkbox
            label="Electricity Connection"
            checked={form.electricity}
            onChange={(v) => setField('electricity', v)}
          />
          <Checkbox
            label="Solar / UPS / Generator Backup"
            checked={form.solarOrBackup}
            onChange={(v) => setField('solarOrBackup', v)}
          />
          <Checkbox
            label="Science Lab Available"
            checked={form.scienceLab}
            onChange={(v) => setField('scienceLab', v)}
          />
          <Checkbox
            label="Computer Lab Available"
            checked={form.computerLab}
            onChange={(v) => setField('computerLab', v)}
          />
          <Checkbox
            label="Library Available"
            checked={form.library}
            onChange={(v) => setField('library', v)}
          />
          <Checkbox
            label="Playground / Assembly Area"
            checked={form.playground}
            onChange={(v) => setField('playground', v)}
          />
          <Checkbox
            label="Disability Access Ramp"
            checked={form.disabilityRamp}
            onChange={(v) => setField('disabilityRamp', v)}
          />
          <Checkbox
            label="First Aid Kit Ready"
            checked={form.firstAidKit}
            onChange={(v) => setField('firstAidKit', v)}
          />
          <Checkbox
            label="Fire Extinguisher"
            checked={form.fireExtinguisher}
            onChange={(v) => setField('fireExtinguisher', v)}
          />
          <Checkbox
            label="Internet Connectivity"
            checked={form.internetAvailable}
            onChange={(v) => setField('internetAvailable', v)}
          />
          <Checkbox
            label="CCTV Cameras"
            checked={form.cctvAvailable}
            onChange={(v) => setField('cctvAvailable', v)}
          />
        </div>
        <div>
          <label className="block text-[12px] font-medium text-[#475569] mb-1">
            Infrastructure Remarks / Maintenance Needs
          </label>
          <textarea
            rows={3}
            disabled={readOnly}
            value={form.remarks}
            onChange={(e) => setField('remarks', e.target.value)}
            placeholder="Describe any damaged roofs, washrooms, furniture shortage, or repair timeline..."
            className="w-full px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
          />
        </div>
      </section>

      {!readOnly && (
        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Infrastructure Form
          </button>
        </div>
      )}
    </form>
  );
}
