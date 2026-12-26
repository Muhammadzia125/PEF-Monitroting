import React, { useState } from 'react';
import { Calendar, Plus, Trash2, Users } from 'lucide-react';
import { EVENT_TYPES } from '../data/pefPolicies';
import type { EventType, School, SchoolEvent } from '../types/mne';
import { formatDisplayDate, generateId, todayIso } from '../utils/storage';

interface SchoolEventsFormProps {
  school: School;
  readOnly?: boolean;
  onSave: (updated: School) => void;
  onNotify: (msg: string) => void;
}

export function SchoolEventsForm({
  school,
  readOnly = false,
  onSave,
  onNotify,
}: SchoolEventsFormProps) {
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<EventType>('Parent-Teacher Meeting (PTM)');
  const [eventDate, setEventDate] = useState(todayIso());
  const [participantsCount, setParticipantsCount] = useState('');
  const [chiefGuestOrOrganizer, setChiefGuestOrOrganizer] = useState(school.principalName || '');
  const [summary, setSummary] = useState('');
  const [outcome, setOutcome] = useState('');

  const events = [...(school.events || [])].sort((a, b) => b.eventDate.localeCompare(a.eventDate));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!title.trim()) return;
    const newEvent: SchoolEvent = {
      id: generateId('evt'),
      title: title.trim(),
      eventType,
      eventDate: eventDate || todayIso(),
      participantsCount: Math.max(0, Number(participantsCount) || 0),
      chiefGuestOrOrganizer: chiefGuestOrOrganizer.trim(),
      summary: summary.trim(),
      outcome: outcome.trim(),
      createdAt: new Date().toISOString(),
    };
    onSave({
      ...school,
      events: [newEvent, ...(school.events || [])],
      updatedAt: new Date().toISOString(),
    });
    setTitle('');
    setParticipantsCount('');
    setSummary('');
    setOutcome('');
    onNotify(`Logged school event "${newEvent.title}".`);
  };

  const handleDelete = (id: string) => {
    if (readOnly) return;
    onSave({
      ...school,
      events: (school.events || []).filter((ev) => ev.id !== id),
      updatedAt: new Date().toISOString(),
    });
    onNotify('Removed ceremony / event log.');
  };

  return (
    <div className="space-y-5">
      {!readOnly && (
        <form
          onSubmit={handleAdd}
          className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4"
        >
          <div>
            <h3 className="text-[16px] font-semibold text-[#0F172A]">
              School Ceremony &amp; Events Form
            </h3>
            <p className="text-[12px] text-[#64748B] mt-0.5">
              Record morning assemblies, national ceremonies, PTMs, sports days, plantation drives, and co-curricular events per PEF guidelines.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-[12px] font-medium text-[#475569] mb-1">
                Event / Ceremony Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Winter Parent-Teacher Meeting"
                className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">
                Event Category
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventType)}
                className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md bg-white"
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">
                Event Date *
              </label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">
                Participants Count
              </label>
              <input
                type="number"
                min={0}
                value={participantsCount}
                onChange={(e) => setParticipantsCount(e.target.value)}
                placeholder="Students + parents"
                className="w-full min-h-[42px] px-3 py-2 text-[13px] font-mono border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div className="lg:col-span-3">
              <label className="block text-[12px] font-medium text-[#475569] mb-1">
                Organizer / Chief Guest
              </label>
              <input
                type="text"
                value={chiefGuestOrOrganizer}
                onChange={(e) => setChiefGuestOrOrganizer(e.target.value)}
                placeholder="Name & designation of organizer or guest"
                className="w-full min-h-[42px] px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">
                Activity Summary
              </label>
              <textarea
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Key activities conducted..."
                className="w-full px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">
                Outcome / Parent Feedback
              </label>
              <textarea
                rows={2}
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                placeholder="Decisions, attendance pledges, or follow-ups..."
                className="w-full px-3 py-2 text-[13px] border border-[#CBD3DE] rounded-md"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F5C4E] text-white text-[13px] font-semibold hover:bg-[#0B473C] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Ceremony / Event
            </button>
          </div>
        </form>
      )}

      {/* Recorded Events List */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E6EC] flex items-center justify-between">
          <h4 className="text-[14px] font-semibold text-[#0F172A]">
            Recorded Ceremonies &amp; Events
          </h4>
          <span className="text-[12px] font-mono text-[#64748B]">{events.length} logged</span>
        </div>

        {events.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-[#64748B]">
            No school ceremonies or events recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-[#EEF0F4]">
            {events.map((ev) => (
              <div key={ev.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold text-[#0F172A]">{ev.title}</span>
                    <span className="text-[11px] font-semibold text-[#0F5C4E] uppercase tracking-wide">
                      · {ev.eventType}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#64748B]">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDisplayDate(ev.eventDate)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Users className="w-3.5 h-3.5" />
                      {ev.participantsCount} participants
                    </span>
                    {ev.chiefGuestOrOrganizer && (
                      <span>Organizer: {ev.chiefGuestOrOrganizer}</span>
                    )}
                  </div>
                  {ev.summary && (
                    <p className="text-[13px] text-[#334155] leading-relaxed">{ev.summary}</p>
                  )}
                  {ev.outcome && (
                    <p className="text-[12px] text-[#4E5B6B]">
                      <strong>Outcome:</strong> {ev.outcome}
                    </p>
                  )}
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => handleDelete(ev.id)}
                    aria-label="Delete event"
                    className="p-2 rounded text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/40 cursor-pointer shrink-0 self-start"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
