import { Library } from './components/Library';
import { Launch } from './components/Launch';
import { useEffect, useState, useMemo } from 'react';
import type { AIModel, ApiKeyItem, AuthUser, ChatMessage, Conversation, NavTab, PlanId, Theme, UsageLogItem, UserPreferences } from './types';
import {
  spending,
  PRICING_PLANS,
} from './data/mockData';
import { useWorkspace } from './useWorkspace';
import { emptyDraft, readDraft, writeDraft, hasDraft, type Draft } from './drafts';
import { Brand } from './components/Brand';
import { AuthView } from './components/AuthView';
import { Sidebar } from './components/Sidebar';
import { ChatView } from './components/ChatView';
import { ApiKeysView } from './components/ApiKeysView';
import { BillingView } from './components/BillingView';
import { ModelsView } from './components/ModelsView';
import { SettingsView } from './components/SettingsView';
import { Faq } from './components/Faq';
import { DocsSite } from './components/DocsSite';
import { TopUpModal } from './components/TopUpModal';
import { CommandPalette } from './components/CommandPalette';
import './refresh.css';

const DEFAULT_PREFS: UserPreferences = {
  defaultModelId: 'nemotron-35-lightning-or-free',
  defaultSystemPrompt: 'Отвечай чётко, по делу, без лишних вводных фраз.',
  defaultTemperature: 0.7,
  defaultWebSearch: false,
  sendOnEnter: true,
};

const THEME_ORDER: Theme[] = ['dark', 'midnight', 'aurora', 'sunset', 'rose', 'light'];

const LOCAL_DEFAULT_USER: AuthUser = {
  id: 'local',
  name: 'Локальный профиль',
  email: 'local@kestrel.ai',
  initials: 'ЛП',
};

export function App() {
  const isElectron =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { kestrelDesktop?: { isDesktop?: boolean } }).kestrelDesktop?.isDesktop);
  const urlParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const [surfaceMode, setSurfaceMode] = useState<'docs' | 'app'>(
    isElectron || urlParams?.get('mode') === 'app' ? 'app' : 'docs'
  );

  const [opening, setOpening] = useState(() => {
    if (surfaceMode !== 'app' || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try { return localStorage.getItem('kestrel_intro') !== 'off'; } catch { return true; }
  });
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem('kestrel_theme') as Theme | null;
      return saved && THEME_ORDER.includes(saved) ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });

  const cycleTheme = () => {
    setTheme((prev) => {
      const idx = THEME_ORDER.indexOf(prev);
      return THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    });
  };
  const [user, setUser] = useState<AuthUser>(LOCAL_DEFAULT_USER);
  const [showAuth, setShowAuth] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => matchMedia('(max-width: 820px)').matches);

  const closeDrawer = () => {
    if (matchMedia('(max-width: 820px)').matches) setSidebarCollapsed(true);
  };

  useEffect(() => {
    const narrow = matchMedia('(max-width: 820px)');
    const onResize = () => setSidebarCollapsed(narrow.matches);
    narrow.addEventListener('change', onResize);
    return () => narrow.removeEventListener('change', onResize);
  }, []);
  const [activeTab, setActiveTab] = useState<NavTab>('chat');

  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    try {
      const saved = localStorage.getItem('kestrel_prefs');
      return saved ? { ...DEFAULT_PREFS, ...JSON.parse(saved) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  const { state, field, phase, retry, discardAndReload } = useWorkspace(surfaceMode === 'app', preferences.defaultModelId);
  const { conversations, activeConvId, balanceUsd, currentPlanId, apiKeys, usageLogs } = state;
  const setConversations = field('conversations');
  const setActiveConvId = field('activeConvId');
  const setBalanceUsd = field('balanceUsd');
  const setCurrentPlanId = field('currentPlanId');
  const setApiKeys = field('apiKeys');
  const setUsageLogs = field('usageLogs');
  const activeConversation = conversations.find(c => c.id === activeConvId) || conversations[0];
  const [waiting, setWaiting] = useState<string[]>([]);
  const [studioIds,setStudioIds] = useState<string[]>([]);
  const [busy, setBusy] = useState<string[]>([]);
  const [jump, setJump] = useState<{ chatId: string; messageId: string; query: string } | null>(null);
  const [memory, setMemory] = useState<Record<string, Draft>>({});
  const [draftError, setDraftError] = useState(false);
  const [identityReady, setIdentityReady] = useState(false);
  const onDisk = useMemo(() => Object.fromEntries(conversations.map(c =>
    [c.id, readDraft(user.id, c.id)])), [conversations, user.id]);
  const drafts = { ...onDisk, ...memory };
  const setDraft = (id: string, value: Draft) => {
    if (!writeDraft(user.id, id, value.text)) setDraftError(true);
    setMemory(prev => ({ ...prev, [id]: value }));
  };

  const updateChat = (id: string, patch: Partial<Pick<Conversation, 'pinned' | 'title' | 'modelId' | 'customTitle' | 'project' | 'agentMode' | 'autoCheck' | 'effort'>>) => {
    setConversations(prev => prev.map(c => c.id === id ? { ...c, ...patch } : c));
  };

  const setSelectedModelId = (modelId: string) => {
    if (!busy.includes(activeConvId)) {
      updateChat(activeConvId, { modelId });
      return;
    }
    const fresh = createChat(modelId);
    setConversations(prev => [fresh, ...prev]);
    setActiveConvId(fresh.id);
  };

  const handleUpdatePreferences = (next: UserPreferences) => {
    setPreferences(next);
    try {
      localStorage.setItem('kestrel_prefs', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const createChat = (modelId: string): Conversation => ({
    id: 'conv-' + crypto.getRandomValues(new Uint32Array(3)).join('-'), title: 'Новый диалог', updatedAt: 'Сейчас',
    group: 'Сегодня', modelId, messages: [],
  });

  const selectChat=(id:string,messageId?:string,query='')=>{
    closeDrawer();
    setJump(messageId?{chatId:id,messageId,query}:null);
    setActiveConvId(id);
    setActiveTab('chat');
  };
  const bookmark=(id:string,messageId:string)=>{
    setConversations(prev=>prev.map(chat=>{
      if(chat.id!==id)return chat;
      const list=chat.bookmarks||[];
      return {...chat,bookmarks:list.includes(messageId)?list.filter(mid=>mid!==messageId):[...list,messageId]};
    }));
  };
  const startProject=(path?:string)=>{
    const chat={...createChat(activeConversation.modelId),agentMode:true,project:path,autoCheck:true,updatedAt:new Date().toISOString()};
    setConversations(prev=>[chat,...prev]);
    selectChat(chat.id);
  };
  function fork(chat:Conversation,msg:ChatMessage){
    const index=chat.messages.findIndex(m=>m.id===msg.id);
    if(index<0||busy.includes(chat.id))return;
    const editing=msg.role==='user';
    // Share conversation context, never duplicate live file controls or usage charges.
    const history=chat.messages.slice(0,index+(editing?0:1)).map(m=>({
      id:crypto.randomUUID(),inherited:true,role:m.role,createdAt:m.createdAt,content:m.content,
      attachments:m.attachments,modelId:m.modelId,actualModel:m.actualModel,sources:m.sources,failed:m.failed,
    }));
    const base=chat.title.replace(/^Ветка(?: \d+)? · /,'').slice(0,51);
    let number=1;
    while(conversations.some(c=>c.title==='Ветка '+number+' · '+base))number++;
    const branch:Conversation={
      ...createChat(chat.modelId),title:'Ветка '+number+' · '+base,
      customTitle:true,messages:history,updatedAt:new Date().toISOString(),effort:chat.effort,
      agentMode:chat.agentMode,project:chat.project,autoCheck:chat.autoCheck,
      parent:{id:chat.id,message:msg.id},
    };
    if(editing)setDraft(branch.id,{text:msg.content,attachments:msg.attachments??[]});
    setConversations(prev=>[branch,...prev]);
    selectChat(branch.id);
    requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>('.studio-view:not([hidden]) .composer-textarea')?.focus());
  }

  const handleClearChats = () => {
    if (busy.length || !window.confirm((studioIds.length?'Будут закрыты редакторы и терминалы, несохранённый код пропадёт. ':'')+'Удалить все диалоги вместе с черновиками? Это действие нельзя отменить.')) return false;
    const fresh = createChat(preferences.defaultModelId);
    conversations.forEach(c => writeDraft(user.id, c.id, ''));
    setMemory({});
    setStudioIds([]);
    setConversations([fresh]);
    setActiveConvId(fresh.id);
    setJump(null);
    return true;
  };

  const [topUpOpen, setTopUpOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);


  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('kestrel_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/me', { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]) })
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (!controller.signal.aborted && data?.user) setUser(data.user); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setIdentityReady(true); });
    return () => controller.abort();
  }, []);

  const handleLogout = async () => {
    if(studioIds.length&&!confirm('Закрыть редакторы и терминалы и выйти? Несохранённые изменения пропадут.'))return;
    if (busy.length && !window.confirm('Остановить ожидание ответов и выйти?')) return;
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setMemory({});
    setBusy([]);
    setWaiting([]);
    setJump(null);
    setUser(LOCAL_DEFAULT_USER);
    setShowAuth(true);
  };

  const handleNewChat = () => {
    closeDrawer();
    setJump(null);
    setActiveTab('chat');
    const reusable = conversations.find(c =>
      !c.pinned && !c.customTitle && !c.project && !c.agentMode && !c.messages.length && !busy.includes(c.id) && !hasDraft(drafts[c.id]));
    if (reusable) {
      setActiveConvId(reusable.id);
      if (reusable.modelId !== activeConversation.modelId) updateChat(reusable.id, { modelId: activeConversation.modelId });
      return;
    }
    const fresh = createChat(activeConversation.modelId);
    setConversations(prev => [fresh, ...prev]);
    setActiveConvId(fresh.id);
  };

  useEffect(() => {
    if (opening || surfaceMode !== 'app' || showAuth || !identityReady || phase === 'loading' || phase === 'unavailable') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if(e.key==='F1'&&!cmdOpen&&!topUpOpen&&!document.querySelector('dialog[open]')){
        e.preventDefault();setActiveTab('faq');closeDrawer();return;
      }
      if(e.target instanceof Element && e.target.closest('.studio-center'))return;
      if (document.querySelector('dialog[open]') || topUpOpen) return;
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyF' && !cmdOpen) {
        e.preventDefault();
        setSidebarCollapsed(false);
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.history-search input')?.select());
        return;
      }
      if (e.key === 'Escape' && !cmdOpen && !topUpOpen) closeDrawer();
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') {
        e.preventDefault();
        setCmdOpen(false);
        handleNewChat();
      } else if ((e.metaKey || e.ctrlKey) && e.code === 'KeyP') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleDeleteConv = (id: string) => {
    if (busy.includes(id)) return;
    if(studioIds.includes(id)&&!confirm('Закрыть редактор и терминал и удалить чат? Несохранённые изменения пропадут.'))return;
    setStudioIds(ids=>ids.filter(x=>x!==id));
    const remaining = conversations.filter(c => c.id !== id);
    if (!remaining.length) remaining.push(createChat(preferences.defaultModelId));
    setConversations(remaining);
    if (id === activeConvId) setActiveConvId(remaining[0].id);
    setDraft(id, emptyDraft);
    setJump(null);
  };

  const handleUpdateMessages = (convId: string, messages: ChatMessage[], newTitle?: string) => {
    const updatedAt = new Date().toISOString();
    setConversations(prev => {
      const current = prev.find(c => c.id === convId);
      if (!current) return prev;
      const chat = { ...current, messages, updatedAt,
        title: current.customTitle ? current.title : newTitle ?? current.title };
      return [chat, ...prev.filter(c => c.id !== convId)];
    });
  };

  const handleRecordUsage = (
    model: AIModel,
    tokensIn: number,
    tokensOut: number,
    costUsd: number
  ) => {
    setBalanceUsd((prev) => Math.max(0, prev - costUsd));
    const nowLabel = new Date().toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newLog: UsageLogItem = {
      id: `log-${Date.now()}`,
      timestamp: `Сегодня, ${nowLabel}`,
      source: 'Chat UI',
      modelName: model.name,
      external: model.category==='direct' || model.category==='pollinations',
      tokensIn,
      tokensOut,
      amountUsd: -costUsd,
    };
    setUsageLogs((prev) => [newLog, ...prev]);
  };

  const handleCreateKey = (name: string, limitUsd: number | null): string => {
    const randA = Math.random().toString(16).slice(2, 6);
    const randB = Math.random().toString(16).slice(2, 6);
    const randFull = Math.random().toString(36).slice(2, 18);
    const fullSecret = `sk-kst-${randA}${randFull}${randB}`;
    const masked = `sk-kst-${randA}••••••••${randB}`;

    const item: ApiKeyItem = {
      id: `key-${Date.now()}`,
      name,
      prefix: masked,
      secret: fullSecret,
      createdAt: new Date().toLocaleDateString('ru-RU'),
      lastUsed: 'Ещё не использовался',
      spendUsd: 0,
      limitUsd,
      status: 'active',
    };
    setApiKeys((prev) => [item, ...prev]);
    return fullSecret;
  };

  const handleRevokeKey = (id: string) => {
    setApiKeys((prev) => prev.map((k) => (k.id === id ? { ...k, status: 'revoked' } : k)));
  };

  const handleTopUp = (amountUsd: number) => {
    setBalanceUsd((prev) => prev + amountUsd);
    const nowLabel = new Date().toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const log: UsageLogItem = {
      id: `log-${Date.now()}`,
      timestamp: `Сегодня, ${nowLabel}`,
      source: 'Top-up',
      modelName: 'Пополнение баланса',
      tokensIn: 0,
      tokensOut: 0,
      amountUsd,
    };
    setUsageLogs((prev) => [log, ...prev]);
  };

  const handleSelectPlan = (planId: PlanId) => {
    setCurrentPlanId(planId);
    const plan = PRICING_PLANS.find((p) => p.id === planId);
    if (!plan) return;
    if (plan.includedCreditsUsd > 0) {
      setBalanceUsd((prev) => prev + plan.includedCreditsUsd);
      const nowLabel = new Date().toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setUsageLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          timestamp: `Сегодня, ${nowLabel}`,
          source: 'Top-up',
          modelName: `Тариф ${plan.name} (включённые кредиты)`,
          tokensIn: 0,
          tokensOut: 0,
          amountUsd: plan.includedCreditsUsd,
        },
        ...prev,
      ]);
    }
  };

  if (surfaceMode === 'docs') {
    return <DocsSite onOpenApp={() => setSurfaceMode('app')} />;
  }

  if (opening) return <Launch finish={setOpening}/>;

  if (phase === 'loading' || phase === 'unavailable' || !identityReady) {
    return <main className="load-workspace">
      <Brand />
      {phase === 'unavailable' ? (
        <>
          <p role="alert">Не удалось загрузить историю. Запись приостановлена, чтобы сохранить ваши данные.</p>
          <button className="btn-primary" onClick={retry}>Загрузить ещё раз</button>
        </>
      ) : <p role="status">Открываем чаты…</p>}
    </main>;
  }

  if (showAuth) {
    return (
      <AuthView
        theme={theme}
        onToggleTheme={cycleTheme}
        onAuthenticated={(u) => {
          setUser(u);
          setShowAuth(false);
        }}
        onSkip={() => setShowAuth(false)}
      />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        collapsed={sidebarCollapsed}
        onCollapse={() => setSidebarCollapsed(true)}
        activeTab={activeTab}
        onSelectTab={(tab) => { setActiveTab(tab); closeDrawer(); }}
        conversations={conversations}
        activeConvId={activeConversation.id}
        busy={busy}
        waiting={waiting}
        drafts={drafts}
        onUpdateChat={updateChat}
        onSelectConv={selectChat}
        onNewChat={handleNewChat}
        onDeleteConv={handleDeleteConv}
        balanceUsd={balanceUsd}
        onOpenTopUp={() => setTopUpOpen(true)}
        theme={theme}
        onToggleTheme={cycleTheme}
        user={user}
        onLogout={handleLogout}
      />

      {!sidebarCollapsed && (
        <button className="drawer-shade" aria-label="Закрыть панель" onClick={() => setSidebarCollapsed(true)} />
      )}
      <main className="main-area">
        {(phase === 'conflict' || phase === 'unsaved' || draftError) && (
          <div className="save-notice" role="alert">
            {phase === 'conflict' ? (
              <>
                <span>История изменилась в другом окне. Сохраните нужные чаты в Markdown перед перезагрузкой.</span>
                <button onClick={discardAndReload}>Перезагрузить</button>
              </>
            ) : phase === 'unsaved' ? (
              <>
                <span>Не удалось сохранить изменения.</span>
                <button onClick={retry}>Повторить</button>
              </>
            ) : (
              <>
                <span>Для черновика не хватает места. Текст доступен до закрытия окна.</span>
                <button onClick={() => setDraftError(false)}>Закрыть</button>
              </>
            )}
          </div>
        )}
        {conversations.filter(c => studioIds.includes(c.id) || busy.includes(c.id) || (activeTab === 'chat' && activeConvId === c.id)).map(c => (
          <ChatView key={c.id}
            bookmark={id=>bookmark(c.id,id)} fork={msg=>fork(c,msg)}
            parent={conversations.find(p=>p.id===c.parent?.id)?.title}
            backToParent={()=>{if(c.parent)selectChat(c.parent.id,c.parent.message);}}
            recent={conversations.filter(row=>row.id!==c.id && (row.messages.length||row.project)).slice(0,3)}
            selectChat={selectChat}
            studioOpen={studioIds.includes(c.id)}
            onStudio={active=>{
              setStudioIds(ids=>active?[...new Set([...ids,c.id])]:ids.filter(id=>id!==c.id));
              if(active)setSidebarCollapsed(true);
            }}
            visible={activeTab === 'chat' && activeConvId === c.id}
            jump={jump?.chatId === c.id ? jump : null}
            draft={drafts[c.id]}
            onDraftChange={draft => setDraft(c.id, draft)}
            onBusy={active => setBusy(ids => active ? [...ids, c.id] : ids.filter(id => id !== c.id))}
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            conversation={c}
            selectedModelId={c.modelId}
            onSelectModel={setSelectedModelId}
            balanceUsd={balanceUsd}
            onWaiting={active => setWaiting(ids => active ? [...new Set([...ids,c.id])] : ids.filter(id=>id!==c.id))}
            recentProjects={[...new Set(conversations.map(chat=>chat.project?.trim()).filter((value):value is string=>!!value))]}
            onProject={patch => updateChat(c.id,patch)}
            defaultTemperature={preferences.defaultTemperature}
            defaultSystemPrompt={preferences.defaultSystemPrompt}
            defaultWebSearch={preferences.defaultWebSearch}
            sendOnEnter={preferences.sendOnEnter}
            onOpenTopUp={() => setTopUpOpen(true)}
            onOpenCommandPalette={() => setCmdOpen(true)}
            onUpdateMessages={handleUpdateMessages}
            onRecordUsage={handleRecordUsage}
          />
        ))}

        {(activeTab==='bookmarks'||activeTab==='projects')&&<Library key={activeTab} section={activeTab}
          chats={conversations} select={selectChat} start={startProject} busy={busy} waiting={waiting}
          expand={sidebarCollapsed?()=>setSidebarCollapsed(false):undefined} back={()=>setActiveTab('chat')} bookmark={bookmark}/>}
        {activeTab === 'keys' && (
          <ApiKeysView
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            apiKeys={apiKeys}
            onCreateKey={handleCreateKey}
            onRevokeKey={handleRevokeKey}
          />
        )}

        {activeTab === 'billing' && (
          <BillingView
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            balanceUsd={balanceUsd}
            dailySpend={spending(usageLogs)}
            usageLogs={usageLogs}
            onOpenTopUp={() => setTopUpOpen(true)}
          />
        )}

        {activeTab === 'models' && (
          <ModelsView
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            currentPlanId={currentPlanId}
            onSelectPlan={handleSelectPlan}
            onOpenInChat={(modelId) => {
              setSelectedModelId(modelId);
              setActiveTab('chat');
            }}
          />
        )}

        {activeTab === 'faq' && (
          <div className="page-scroll"><Faq back={()=>setActiveTab('chat')}
            expand={sidebarCollapsed?()=>setSidebarCollapsed(false):undefined}/></div>
        )}

        {activeTab === 'settings' && (
          <SettingsView
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            user={user}
            onUpdateUser={setUser}
            theme={theme}
            onToggleTheme={setTheme}
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onClearChats={handleClearChats}
            chatsBusy={busy.length > 0}
            onLogout={handleLogout}
          />
        )}
      </main>

      <TopUpModal
        open={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        onConfirm={handleTopUp}
      />

      {cmdOpen && (
        <CommandPalette
          onClose={() => setCmdOpen(false)}
          onNavigate={(tab) => { setActiveTab(tab); closeDrawer(); }}
          onNewChat={handleNewChat}
          onSelectModel={setSelectedModelId}
          onSelectTheme={setTheme}
        />
      )}
    </div>
  );
}

export default App;
