import type { InspectionAssignment, MonitorVisit, School } from '../types/mne';

export interface RealtimeIndicatorPatch {
  schoolId: string;
  indicators: School['indicators'];
  updatedAt: string;
}

export interface RealtimeSnapshot {
  version: number;
  updatedAt: string;
  assignments: InspectionAssignment[];
  deletedAssignmentIds: string[];
  visits: MonitorVisit[];
  schoolIndicators: RealtimeIndicatorPatch[];
}

export interface RealtimeHandlers {
  onSnapshot?: (snapshot: RealtimeSnapshot) => void;
  onAssignmentsUpsert?: (
    assignments: InspectionAssignment[],
    eventType: 'assignment:upsert' | 'correction:requested',
    isLocalOrigin: boolean
  ) => void;
  onAssignmentDelete?: (id: string, isLocalOrigin: boolean) => void;
  onCorrectionDecided?: (
    assignment: InspectionAssignment,
    decision: 'Accepted' | 'Rejected',
    decidedBy: string,
    note: string,
    isLocalOrigin: boolean
  ) => void;
  onVisitCreated?: (visit: MonitorVisit, isLocalOrigin: boolean) => void;
  onSchoolIndicators?: (patch: RealtimeIndicatorPatch, isLocalOrigin: boolean) => void;
}

const CLIENT_ID = `cli-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
const CHANNEL_NAME = 'monitoring-pef-realtime';

let broadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch {
  broadcastChannel = null;
}

function postLocalBroadcast(event: string, payload: Record<string, unknown>): void {
  try {
    broadcastChannel?.postMessage({ event, payload: { ...payload, clientId: CLIENT_ID } });
  } catch {
    // Ignore broadcast restriction
  }
}

export function getRealtimeClientId(): string {
  return CLIENT_ID;
}

export async function fetchRealtimeSnapshot(): Promise<RealtimeSnapshot | null> {
  try {
    const res = await fetch('/api/realtime/state', {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !Array.isArray(data.assignments)) return null;
    return {
      version: Number(data.version) || 1,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      assignments: data.assignments as InspectionAssignment[],
      deletedAssignmentIds: Array.isArray(data.deletedAssignmentIds)
        ? data.deletedAssignmentIds
        : [],
      visits: Array.isArray(data.visits) ? (data.visits as MonitorVisit[]) : [],
      schoolIndicators: Array.isArray(data.schoolIndicators)
        ? (data.schoolIndicators as RealtimeIndicatorPatch[])
        : [],
    };
  } catch {
    return null;
  }
}

export function subscribeRealtime(handlers: RealtimeHandlers): () => void {
  let disposed = false;
  let source: EventSource | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let retryDelayMs = 1500;

  const dispatchEvent = (eventName: string, rawData: unknown) => {
    if (disposed || !rawData || typeof rawData !== 'object') return;
    const data = rawData as Record<string, unknown>;
    const isLocalOrigin = data.clientId === CLIENT_ID;

    if (eventName === 'sync:snapshot') {
      handlers.onSnapshot?.({
        version: Number(data.version) || 1,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
        assignments: Array.isArray(data.assignments)
          ? (data.assignments as InspectionAssignment[])
          : [],
        deletedAssignmentIds: Array.isArray(data.deletedAssignmentIds)
          ? (data.deletedAssignmentIds as string[])
          : [],
        visits: Array.isArray(data.visits) ? (data.visits as MonitorVisit[]) : [],
        schoolIndicators: Array.isArray(data.schoolIndicators)
          ? (data.schoolIndicators as RealtimeIndicatorPatch[])
          : [],
      });
      return;
    }

    if (eventName === 'assignment:upsert') {
      const list = Array.isArray(data.assignments)
        ? (data.assignments as InspectionAssignment[])
        : [];
      if (list.length > 0) {
        const eventType =
          data.eventType === 'correction:requested' ? 'correction:requested' : 'assignment:upsert';
        handlers.onAssignmentsUpsert?.(list, eventType, isLocalOrigin);
      }
      return;
    }

    if (eventName === 'assignment:delete') {
      const id = typeof data.id === 'string' ? data.id : '';
      if (id) handlers.onAssignmentDelete?.(id, isLocalOrigin);
      return;
    }

    if (eventName === 'correction:decided') {
      const assignment = data.assignment as InspectionAssignment | undefined;
      const decision = data.decision === 'Accepted' ? 'Accepted' : data.decision === 'Rejected' ? 'Rejected' : null;
      if (assignment && decision) {
        handlers.onCorrectionDecided?.(
          assignment,
          decision,
          typeof data.decidedBy === 'string' ? data.decidedBy : 'Administrator',
          typeof data.note === 'string' ? data.note : '',
          isLocalOrigin
        );
      }
      return;
    }

    if (eventName === 'visit:created') {
      const visit = data.visit as MonitorVisit | undefined;
      if (visit && visit.id) {
        handlers.onVisitCreated?.(visit, isLocalOrigin);
      }
      return;
    }

    if (eventName === 'school:indicators') {
      const patch = data.patch as RealtimeIndicatorPatch | undefined;
      if (patch && patch.schoolId && Array.isArray(patch.indicators)) {
        handlers.onSchoolIndicators?.(patch, isLocalOrigin);
      }
    }
  };

  const parseAndDispatch = (eventName: string, ev: MessageEvent) => {
    try {
      const parsed = JSON.parse(ev.data);
      dispatchEvent(eventName, parsed);
    } catch {
      // Ignore malformed frame
    }
  };

  const connect = () => {
    if (disposed || typeof EventSource === 'undefined') return;
    try {
      source?.close();
    } catch {
      // ignore
    }
    try {
      const es = new EventSource('/api/realtime/stream');
      source = es;

      es.addEventListener('sync:snapshot', (ev) => {
        retryDelayMs = 1500;
        parseAndDispatch('sync:snapshot', ev as MessageEvent);
      });
      es.addEventListener('assignment:upsert', (ev) =>
        parseAndDispatch('assignment:upsert', ev as MessageEvent)
      );
      es.addEventListener('assignment:delete', (ev) =>
        parseAndDispatch('assignment:delete', ev as MessageEvent)
      );
      es.addEventListener('correction:decided', (ev) =>
        parseAndDispatch('correction:decided', ev as MessageEvent)
      );
      es.addEventListener('visit:created', (ev) =>
        parseAndDispatch('visit:created', ev as MessageEvent)
      );
      es.addEventListener('school:indicators', (ev) =>
        parseAndDispatch('school:indicators', ev as MessageEvent)
      );

      es.onerror = () => {
        if (disposed) return;
        try {
          es.close();
        } catch {
          // ignore
        }
        source = null;
        if (!reconnectTimer) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            retryDelayMs = Math.min(retryDelayMs * 1.5, 12000);
            connect();
          }, retryDelayMs);
        }
      };
    } catch {
      // Ignore if SSE unavailable
    }
  };

  connect();

  // Instant same-browser cross-tab sync
  const handleBroadcast = (ev: MessageEvent) => {
    const msg = ev.data as { event?: string; payload?: Record<string, unknown> } | null;
    if (!msg || !msg.event || !msg.payload) return;
    if (msg.payload.clientId === CLIENT_ID) return;
    dispatchEvent(msg.event, msg.payload);
  };
  broadcastChannel?.addEventListener('message', handleBroadcast);

  // Catch up immediately when returning from background (mobile PWA) or regaining network
  const handleCatchUp = async () => {
    if (disposed || document.visibilityState === 'hidden') return;
    const snap = await fetchRealtimeSnapshot();
    if (snap) handlers.onSnapshot?.(snap);
    if (!source || source.readyState === EventSource.CLOSED) {
      connect();
    }
  };
  const handleOnline = () => {
    void handleCatchUp();
  };
  document.addEventListener('visibilitychange', handleCatchUp);
  window.addEventListener('online', handleOnline);

  return () => {
    disposed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    try {
      source?.close();
    } catch {
      // ignore
    }
    broadcastChannel?.removeEventListener('message', handleBroadcast);
    document.removeEventListener('visibilitychange', handleCatchUp);
    window.removeEventListener('online', handleOnline);
  };
}

export async function pushAssignmentUpsert(
  items: InspectionAssignment | InspectionAssignment[]
): Promise<boolean> {
  const list = Array.isArray(items) ? items : [items];
  if (list.length === 0) return true;
  const eventType =
    list.length === 1 &&
    list[0].correctionRequested === true &&
    list[0].correctionStatus === 'Pending'
      ? 'correction:requested'
      : 'assignment:upsert';
  postLocalBroadcast('assignment:upsert', { assignments: list, eventType });
  try {
    const res = await fetch('/api/realtime/assignments/upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: CLIENT_ID,
        assignments: list,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pushAssignmentDelete(id: string): Promise<boolean> {
  postLocalBroadcast('assignment:delete', { id });
  try {
    const res = await fetch('/api/realtime/assignments/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: CLIENT_ID, id }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pushCorrectionDecision(params: {
  assignmentId: string;
  decision: 'Accepted' | 'Rejected';
  note: string;
  decidedBy: string;
  fallbackAssignment: InspectionAssignment;
}): Promise<InspectionAssignment | null> {
  const nowIso = new Date().toISOString();
  const optimistic: InspectionAssignment = {
    ...params.fallbackAssignment,
    correctionRequested: false,
    correctionStatus: params.decision,
    correctionDecidedAt: nowIso,
    correctionDecidedBy: params.decidedBy,
    correctionDecisionNote: params.note.trim(),
    status:
      params.decision === 'Accepted'
        ? 'Draft'
        : params.fallbackAssignment.status === 'Submitted'
        ? 'Submitted'
        : params.fallbackAssignment.status,
    updatedAt: nowIso,
  };
  postLocalBroadcast('correction:decided', {
    assignment: optimistic,
    decision: params.decision,
    decidedBy: params.decidedBy,
    note: params.note.trim(),
  });
  try {
    const res = await fetch('/api/realtime/correction/decide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: CLIENT_ID,
        assignmentId: params.assignmentId,
        decision: params.decision,
        note: params.note.trim(),
        decidedBy: params.decidedBy,
        fallbackAssignment: params.fallbackAssignment,
      }),
    });
    if (!res.ok) return optimistic;
    const data = await res.json();
    return (data?.assignment as InspectionAssignment) || optimistic;
  } catch {
    return optimistic;
  }
}

export async function pushVisitCreated(visit: MonitorVisit): Promise<boolean> {
  postLocalBroadcast('visit:created', { visit });
  try {
    const res = await fetch('/api/realtime/visits/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: CLIENT_ID, visit }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pushSchoolIndicators(
  schoolId: string,
  indicators: School['indicators'],
  updatedAt: string
): Promise<boolean> {
  postLocalBroadcast('school:indicators', { patch: { schoolId, indicators, updatedAt } });
  try {
    const res = await fetch('/api/realtime/school/indicators', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: CLIENT_ID, schoolId, indicators, updatedAt }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
