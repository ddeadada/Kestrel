import { useEffect, useRef, useState } from 'react';
import type { ApiKeyItem, Conversation, PlanId, UsageLogItem } from './types';
import { INITIAL_API_KEYS, INITIAL_CONVERSATIONS, INITIAL_USAGE_LOGS } from './data/mockData';

interface Workspace {
  conversations: Conversation[];
  activeConvId: string;
  balanceUsd: number;
  currentPlanId: PlanId;
  apiKeys: ApiKeyItem[];
  usageLogs: UsageLogItem[];
}

type Phase = 'loading' | 'unavailable' | 'ready' | 'saving' | 'unsaved' | 'conflict';

function fromDisk(data: Partial<Workspace> | null, modelId: string): Workspace {
  const conversations = data?.conversations ?? [{ ...INITIAL_CONVERSATIONS[0], modelId }];
  if (data !== null && (!data || typeof data !== 'object' ||
      (data.apiKeys !== undefined && !Array.isArray(data.apiKeys)) ||
      (data.usageLogs !== undefined && !Array.isArray(data.usageLogs)) ||
      (data.balanceUsd !== undefined && !Number.isFinite(data.balanceUsd)))) throw new Error('Invalid state');
  if (!Array.isArray(conversations) || !conversations.length ||
    !conversations.every(c => c?.id && typeof c.modelId === 'string' && typeof c.title === 'string' && Array.isArray(c.messages) &&
      c.messages.every((m: { content?: string }) => typeof m?.content === 'string'))) {
    throw new Error('Invalid history');
  }
  return {
    ...data,
    conversations,
    activeConvId: conversations.find(c => c.id === data?.activeConvId)?.id ?? conversations[0].id,
    balanceUsd: data?.balanceUsd ?? 0,
    currentPlanId: data?.currentPlanId ?? 'payg',
    apiKeys: data?.apiKeys ?? INITIAL_API_KEYS,
    usageLogs: data?.usageLogs ?? INITIAL_USAGE_LOGS,
  };
}

export function useWorkspace(enabled: boolean, defaultModelId: string) {
  const [initialModel] = useState(defaultModelId);
  const [state, setState] = useState(() => fromDisk(null, initialModel));
  const [phase, setPhase] = useState<Phase>('loading');
  const [attempt, setAttempt] = useState(0);
  const saved = useRef(state);
  const tag = useRef<string | null>(null);
  const pending = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    let disposed = false;
    async function read() {
      try {
        const response = await fetch('/api/state', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error();
        const json = await response.json();
        if (!('state' in json)) throw new Error();
        const loaded = fromDisk(json.state, initialModel);
        if (disposed) return;
        saved.current = loaded;
        tag.current = response.headers.get('etag');
        setState(loaded);
        setPhase('ready');
      } catch {
        if (!disposed) setPhase('unavailable');
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void read();
    return () => { disposed = true; controller.abort(); window.clearTimeout(timeout); };
  }, [enabled, initialModel, attempt]);

  // Keep only one request in flight. Any edits during that request form the next snapshot.
  useEffect(() => {
    if (phase !== 'ready' || state === saved.current) return;
    const save = async () => {
      if (pending.current) return;
      pending.current = true;
      setPhase('saving');
      try {
        const headers = new Headers({ 'Content-Type': 'application/json' });
        if (tag.current) headers.set('If-Match', tag.current);
        const res = await fetch('/api/state', {
          method: 'PUT', headers, body: JSON.stringify(state), signal: AbortSignal.timeout(15000),
        });
        if (res.status === 412) { setPhase('conflict'); return; }
        if (!res.ok || !(await res.json()).ok) throw new Error();
        saved.current = state;
        tag.current = res.headers.get('etag');
        setPhase('ready');
      } catch {
        setPhase('unsaved');
      } finally {
        pending.current = false;
      }
    };
    const timer = window.setTimeout(save, 160);
    const flush = () => { if (document.hidden) void save(); };
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [state, phase]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (state !== saved.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state]);

  function field<K extends keyof Workspace>(key: K) {
    return (next: Workspace[K] | ((prev: Workspace[K]) => Workspace[K])) => {
      setState(prev => {
        const value = typeof next === 'function' ? next(prev[key]) : next;
        return Object.is(prev[key], value) ? prev : { ...prev, [key]: value };
      });
    };
  }

  function discardAndReload() {
    if (window.confirm('Перезагрузить историю? Несохранённые изменения в этом окне будут потеряны.')) {
      saved.current = state;
      window.location.reload();
    }
  }

  return { state, field, phase, discardAndReload, retry: () => {
    if (phase === 'unavailable') {
      setPhase('loading');
      setAttempt(n => n + 1);
    } else if (phase === 'unsaved') setPhase('ready');
  }};
}
