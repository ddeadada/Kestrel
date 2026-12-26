import { EffortPicker } from './EffortPicker';
import { effortLevels } from '../../server/effort.mjs';
import { useConnections } from '../connections';
import { Sources } from './Sources';
import { ModelPicker } from './ModelPicker';
import { revealText } from '../findText';
import type { Draft } from '../drafts';
import { Search } from 'lucide-react';
import { ChatFind } from './ChatFind';
import { BlueHour } from './BlueHour';
import { projectName } from '../projectName';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Bookmark, GitBranch, PencilLine, CornerUpLeft, FolderCode, History, ArrowUpRight, FilePenLine, ListChecks, Languages,
  SlidersHorizontal,
  ArrowUp,
  CornerDownLeft,
  ArrowDown,
  RotateCcw,
  Copy,
  Check,
  Code2,
  PanelLeftOpen,
  PanelRight,
  AlertCircle,
  Square,
  Globe,
  Terminal,
  Loader2,
  Paperclip,
  FileText,
  X,
  Mic,
  MicOff,
  SquareTerminal,
} from 'lucide-react';
import { AgentWelcome, AgentStarters } from './AgentWelcome';
import { ProjectControls } from './ProjectControls';
import { AgentTimeline, ApprovalCard } from './AgentPanel';
import { ProjectDesk } from './ProjectDesk';
import { Checkpoint } from './Checkpoint';
import { ProjectFiles } from './ProjectFiles';
import { ReviewStatus, TaskProgress } from './TaskProgress';
import type { AgentPlan, AgentApproval, AgentMode, AIModel, AgentStep, ChatAttachment, ChatMessage, Conversation, PendingEdit, SearchSource } from '../types';
import { AI_MODELS } from '../data/mockData';
import { MarkdownRenderer } from './MarkdownRenderer';
import { DiffReviewCard } from './DiffReviewCard';
import { ProviderIcon } from './ProviderIcon';

import './studio.css';

const Studio=React.lazy(()=>import('./Studio'));
function ContextList({files,open}:{files:ChatMessage['agentContext'];open?:(path:string,line:number)=>void}){
  if(!files?.length)return null;
  return <details className="studio-context">
    <summary>Контекст модели · {files.length}</summary>
    {files.map(file=><div key={file.path}>
      <button type="button" disabled={!open} title={open?'Открыть в редакторе':'Переключитесь на исходный проект'} onClick={()=>open?.(file.path,file.start)}><code>{file.path} · {file.start}–{file.end}</code></button><span>{file.reason}</span>
    </div>)}
  </details>;
}

function startChatRequest() {
  const now = new Date();
  const startedAt = performance.now();
  return {
    userId: `m-${now.getTime()}`,
    responseId: `m-${now.getTime() + 1}`,
    time: now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    elapsedSeconds: () => Number(((performance.now() - startedAt) / 1000).toFixed(2)),
  };
}

interface ChatViewProps {
  bookmark:(id:string)=>void;
  fork:(msg:ChatMessage)=>void;
  parent?:string;
  backToParent:()=>void;
  recent:Conversation[];
  selectChat:(id:string)=>void;
  draft: Draft;
  visible: boolean;
  onDraftChange: (draft: Draft) => void;
  studioOpen:boolean;
  onStudio:(active:boolean)=>void;
  onBusy: (active: boolean) => void;
  jump: { messageId: string; query: string } | null;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  conversation: Conversation;
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  balanceUsd: number;
  onWaiting: (waiting: boolean) => void;
  recentProjects: string[];
  onProject: (patch: Pick<Conversation,'project'|'agentMode'|'autoCheck'|'effort'>) => void;
  defaultTemperature: number;
  defaultSystemPrompt: string;
  defaultWebSearch: boolean;
  sendOnEnter: boolean;
  onOpenTopUp: () => void;
  onOpenCommandPalette?: () => void;
  onUpdateMessages: (convId: string, messages: ChatMessage[], newTitle?: string) => void;
  onRecordUsage: (model: AIModel, tokensIn: number, tokensOut: number, costUsd: number) => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  bookmark,fork,parent,backToParent,recent,selectChat,
  draft, visible, studioOpen, onStudio, jump, onDraftChange, onBusy,
  sidebarCollapsed,
  onExpandSidebar,
  conversation,
  selectedModelId,
  onSelectModel,
  balanceUsd,
  onWaiting,
  onProject,
  recentProjects,
  defaultTemperature,
  defaultSystemPrompt,
  defaultWebSearch,
  sendOnEnter,
  onOpenTopUp,
  onOpenCommandPalette,
  onUpdateMessages,
  onRecordUsage,
}) => {
  const { text: input, attachments } = draft;
  const [findId,setFindId]=useState(0);
  const [showLatest, setShowLatest] = useState(false);
  const follow = useRef(true);
  const latestDraft = useRef(draft);
  useLayoutEffect(() => { latestDraft.current = draft; }, [draft]);
  const changeDraft = (value: Partial<Draft>) => {
    const next = { ...latestDraft.current, ...value };
    latestDraft.current = next;
    onDraftChange(next);
  };
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [paramsOpen, setParamsOpen] = useState(false);
  const [temperature, setTemperature] = useState(defaultTemperature);
  const [maxTokens, setMaxTokens] = useState(2048);
  const [systemPrompt, setSystemPrompt] = useState(defaultSystemPrompt);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [webSearch, setWebSearch] = useState(defaultWebSearch);
  const agentMode = !!conversation.agentMode;
  const workspacePath = conversation.project || '';
  const setWorkspacePath = (project:string) => {
    if(project!==workspacePath && !leaveStudio())return;
    onProject({project,autoCheck:true});
    setDeskOpen(null);
    setApiError(null);
    if (mode==='auto') setMode('review');
    setComputer(false);
    setMcp(false);
  };
  const autoCheck=conversation.autoCheck??true;
  const setAutoCheck=(value:boolean)=>onProject({autoCheck:value});
  const [deskOpen,setDeskOpen]=useState<boolean|null>(null);
  const hasDesk=agentMode && !!workspacePath;
  const studio=hasDesk && studioOpen;
  const [requestFile,setRequestFile]=useState<{path:string;line?:number}|null>(null);
  const [dirty,setDirty]=useState(false);
  const [termOpen,setTermOpen]=useState(false);
  const [focusFile,setFocusFile]=useState('');
  const focusLine=useRef(1);
  const [smart,setSmart]=useState(()=>localStorage.getItem('kestrel.smartContext')!=='off');
  const [contextFiles,setContextFiles]=useState<ChatMessage['agentContext']>();
  function leaveStudio(){
    if(!studio)return true;
    if((dirty||termOpen)&&!confirm((dirty?'Несохранённые изменения пропадут. ':'')+(termOpen?'Сеанс PowerShell завершится. ':'')+'Закрыть редактор?'))return false;
    onStudio(false);setDirty(false);setTermOpen(false);setFocusFile('');setRequestFile(null);setDeskOpen(null);
    return true;
  }
  function showStudio(path?:string,line?:number){
    if(!studio){onStudio(true);setDeskOpen(null);}
    if(path){
      setRequestFile({path,line});
      if((desk.current?.clientWidth||0)<940)setDeskOpen(false);
    }else if(!studio && window.innerWidth<940)setDeskOpen(true);
  }
  useEffect(()=>{
    if(!dirty&&!termOpen)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true;};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty,termOpen]);
  const desk=useRef<HTMLDivElement>(null);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!hasDesk||!visible)return;
    const close=(e:KeyboardEvent)=>{
      if(e.key==="Escape" && !document.querySelector("dialog[open]") && desk.current && desk.current.clientWidth<940)setDeskOpen(false);
    };
    window.addEventListener("keydown",close);
    return ()=>window.removeEventListener("keydown",close);
  },[visible,hasDesk]);
  const [filesOpen,setFilesOpen]=useState(false);
  const [reviewDraft,setReviewDraft]=useState<string|null>(null);
  const [folderOpen,setFolderOpen] = useState(()=>agentMode&&!workspacePath);
  const [mode,setMode] = useState<AgentMode>('review');
  const [computer,setComputer] = useState(false);
  const [mcp,setMcp] = useState(false);
  const [taskId,setTaskId]=useState('');
  const [sendingNote,setSendingNote]=useState(false);
  const [plan,setPlan]=useState<AgentPlan>();
  const [notes,setNotes]=useState<string[]>([]);
  const [progress,setProgress] = useState('');
  const [approval,setApproval] = useState<AgentApproval|null>(null);
  const [checkpoint,setCheckpoint] = useState<string|null>(null);
  const [changing,setChanging] = useState(false);
  const [streamingSteps, setStreamingSteps] = useState<AgentStep[]>([]);
  const [streamingEdits, setStreamingEdits] = useState<PendingEdit[]>([]);
  const [searchStage, setSearchStage] = useState('searching');
  const [streamingSources, setStreamingSources] = useState<SearchSource[]>([]);
  const [reading, setReading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [localModels, setLocalModels] = useState<AIModel[]>([]);
  const [localReady, setLocalReady] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const modelWrapRef = useRef<HTMLDivElement>(null);
  const paramsWrapRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const {models:directModels, options:connections} = useConnections();
  const allModels = [...localModels, ...directModels, ...AI_MODELS];
  const selected = allModels.find(m => m.id === selectedModelId);
  const currentModel = selected ?? AI_MODELS.find(m => m.isFree)!;
  const levels=effortLevels(selected?.id??'');
  const effort=conversation.effort && levels.includes(conversation.effort)?conversation.effort:'auto';
  const isBlockedByBalance = !connections?.providers.openrouter?.personal && balanceUsd <= 0 && !currentModel.isFree && currentModel.category !== 'pollinations' && currentModel.category !== 'direct';

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/local/models', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.models)) setLocalModels(d.models);
      })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLocalReady(true); });
    return () => controller.abort();
  }, [modelMenuOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modelWrapRef.current && !modelWrapRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
      if (paramsWrapRef.current && !paramsWrapRef.current.contains(e.target as Node)) {
        setParamsOpen(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        modelWrapRef.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]')?.focus();
        setModelMenuOpen(false);
        setParamsOpen(false);
      }
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(()=>{
    if(!visible||!conversation.messages.length)return;
    const open=(event:KeyboardEvent)=>{
      if((event.ctrlKey||event.metaKey)&&event.code==='KeyF'&&!event.shiftKey&&!event.altKey&&
        !event.defaultPrevented&&!document.querySelector('dialog[open],.cmd-overlay')&&
        !(event.target instanceof Element && event.target.closest('.studio-center'))){
        event.preventDefault();setFindId(n=>n+1);
      }
    };
    window.addEventListener('keydown',open);
    return ()=>window.removeEventListener('keydown',open);
  },[visible,conversation.messages.length]);

  const goToLatest = () => {
    const pane = scrollRef.current;
    if (pane) pane.scrollTop = pane.scrollHeight;
    follow.current = true;
    setShowLatest(false);
  };

  useLayoutEffect(() => {
    const pane = scrollRef.current;
    if (visible && pane && follow.current) pane.scrollTop = pane.scrollHeight;
  }, [visible, conversation.messages, streamingText, streamingSteps, streamingEdits, streamingSources, approval, plan, notes]);

  useLayoutEffect(() => {
    if (!jump || !visible) return;
    const element = Array.from(scrollRef.current?.querySelectorAll<HTMLElement>('[data-message]') ?? [])
      .find(node => node.dataset.message === jump.messageId);
    if (!element) return;
    const cleanup = revealText(element, jump.query);
    const timer = window.setTimeout(cleanup, 4000);
    return () => { window.clearTimeout(timer); cleanup(); };
  }, [jump, visible]);

  useLayoutEffect(() => {
    const box = textareaRef.current;
    if (!box || !visible) return;
    box.style.height = 'auto';
    box.style.height = Math.min(box.scrollHeight, 180) + 'px';
  }, [input, visible, approval]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!visible) recognitionRef.current?.stop();
  }, [visible]);

  const handleToggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setApiError('Голосовой ввод не поддерживается в этой среде.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'ru-RU';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (e) => {
        const last = e.results[e.results.length - 1];
        const transcript = last?.[0]?.transcript?.trim();
        if (transcript && recognitionRef.current === rec) {
          changeDraft({ text: [latestDraft.current.text, transcript].filter(Boolean).join(' ') });
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        setApiError('Не удалось распознать речь (проверьте доступ к микрофону).');
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setApiError('Не удалось запустить голосовой ввод.');
    }
  };

  const handleFilesSelected = async (files: FileList | File[]) => {
    if (reading) return;
    const available = 6 - latestDraft.current.attachments.length;
    const arr = Array.from(files);
    if (arr.length > available) {
      setApiError('К сообщению можно прикрепить до шести файлов.');
      return;
    }
    setReading(true);
    try {
      const added: ChatAttachment[] = [];
      for (const file of arr) {
        const id = 'att_' + crypto.getRandomValues(new Uint32Array(2)).join('-');
        const base = { id, name: file.name, sizeBytes: file.size, mimeType: file.type || 'text/plain' };
        if (file.type.startsWith('image/')) {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = reader.onabort = () => reject(new Error('Не удалось прочитать ' + file.name));
            reader.readAsDataURL(file);
          });
          added.push({ ...base, kind: 'image', dataUrl });
        } else {
          const textContent = await file.text();
          if (textContent.length > 20000) throw new Error('В файле «' + file.name + '» больше 20 000 символов. Прикрепите нужный фрагмент.');
          added.push({ ...base, kind: 'text', textContent });
        }
      }
      changeDraft({ attachments: [...latestDraft.current.attachments, ...added] });
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Не удалось прочитать файл.');
    } finally {
      setReading(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      e.preventDefault();
      handleFilesSelected(items);
    }
  };

  async function agentAction(route:string, body:object) {
    const response = await fetch('/api/agent/'+route, {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
    });
    if (!response.ok) {
      const data = await response.json().catch(()=>null);
      throw new Error(data?.error || 'Не удалось выполнить действие.');
    }
  }

  async function restoreTask(msgId:string,edits:PendingEdit[],undo:boolean) {
    if(isStreaming || changing)return;
    setChanging(true);
    onBusy(true);
    try{
      await agentAction('restore',{workspacePath:edits[0].workspace,edits,undo});
      const ids=new Set(edits.map(e=>e.id));
      onUpdateMessages(conversation.id,conversation.messages.map(m=>m.id!==msgId?m:{
        ...m,pendingEdits:m.pendingEdits?.map(e=>ids.has(e.id)?{...e,status:undo?'reverted':'accepted'}:e)
      }));
      setRevision(n=>n+1);
    }finally{setChanging(false);onBusy(false);}
  }

  async function applyEdit(msgId:string, edit:PendingEdit, undo:boolean) {
    if(isStreaming || changing) return;
    setChanging(true);
    onBusy(true);
    try {
      await agentAction('apply-edit',{edit,undo});
      setRevision(n=>n+1);
      onUpdateMessages(conversation.id, conversation.messages.map(m => m.id !== msgId ? m : {
        ...m, pendingEdits:m.pendingEdits?.map(e=> e.id!==edit.id ? e : {
          ...e, status:undo?'reverted':'accepted'
        })
      }));
    } finally {setChanging(false); onBusy(false);}
  }

  const sessionTokens = conversation.messages.reduce(
    (acc, m) => acc + (m.tokensIn || 0) + (m.tokensOut || 0),
    0
  );
  const sessionCost = conversation.messages.reduce((acc, m) => acc + (m.costUsd || 0), 0);

  const handleCopyMsg = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const canSteer = !!taskId && agentMode && isStreaming && !approval && !attachments.length;
  async function sendNote() {
    if(!canSteer || !input.trim() || sendingNote)return;
    if(input.trim().length>2000){
      setApiError('Сократите уточнение до 2 000 символов или отправьте его после завершения задачи.');
      return;
    }
    setSendingNote(true);
    try {
      await agentAction('steer',{id:taskId,text:input.trim()});
      if(latestDraft.current.text===input)changeDraft({text:''});
      setApiError(null);
    } catch(error) {
      setApiError(error instanceof Error?error.message:'Не удалось передать уточнение.');
    } finally {setSendingNote(false);}
  }

  async function handleSend() {
    if(canSteer)return sendNote();
    const text = input.trim();
    if ((!text && attachments.length === 0) || isStreaming || changing || isBlockedByBalance || reading || !selected) return;
    if (agentMode && !workspacePath.trim()) {
      setFolderOpen(true);
      return;
    }

    if (selected.textOnly && (attachments.some(a => a.kind === 'image') ||
        conversation.messages.some(m => !m.failed && m.attachments?.some(a => a.kind === 'image')))) {
      setApiError('В диалоге есть изображение. Для него выберите Nemotron 3.5 Super VL или другую модель с поддержкой изображений.');
      return;
    }
    setApiError(null);
    const request = startChatRequest();
    const currentAttachments = [...attachments];
    const userMsg: ChatMessage = {
      id: request.userId,
      role: 'user',
      content: text || (currentAttachments.length > 0 ? 'Проанализируй прикреплённые файлы.' : ''),
      createdAt: request.time,
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
    };

    const nextMessages = [...conversation.messages, userMsg];
    const isFirstMessage = conversation.messages.length === 0;
    const titleSource = text || currentAttachments[0]?.name || 'Новый диалог';
    const newTitle = isFirstMessage
      ? titleSource.slice(0, 42) + (titleSource.length > 42 ? '…' : '')
      : undefined;

    onUpdateMessages(conversation.id, nextMessages, newTitle);
    changeDraft({ text: '', attachments: [] });
    follow.current = true;
    setShowLatest(false);
    onBusy(true);
    textareaRef.current?.focus();

    setIsStreaming(true);
    setStreamingText('');
    setStreamingSteps([]);
    setStreamingEdits([]);
    setStreamingSources([]);
    setSearchStage('searching');

    const controller = new AbortController();
    abortRef.current = controller;
    let accumulated = '';
    let taskPlan:AgentPlan|undefined;
    let taskNotes:string[]=[];
    setContextFiles(undefined);
    let collectedContext: ChatMessage['agentContext'];
    let collectedSteps: AgentStep[] = [];
    let collectedEdits: PendingEdit[] = [];
    let collectedSources: SearchSource[] = [];
    let finalTokensIn = 0;
    let finalTokensOut = 0;
    let completed = false;
    let actualModel: string | undefined;
    let limited = false;
    let stepLimit = false;
    setProgress('Подключение');
    let repair=0;

    const finishResponse = (interrupted?: ChatMessage['interrupted'], interim=false) => {
      const tokensIn = finalTokensIn || Math.max(12, Math.round(text.length / 3.4) + 18);
      const tokensOut = finalTokensOut || Math.max(10, Math.round(accumulated.length / 3.6));
      const costUsd = (tokensIn * currentModel.inputPricePer1M + tokensOut * currentModel.outputPricePer1M) / 1_000_000;
      const message: ChatMessage = {
        id: request.responseId,
        role: 'assistant',
        content: accumulated || (agentMode && interrupted ? 'Работа агента прервана.' : interrupted ? '' : 'Задача выполнена.'),
        createdAt: request.time,
        modelId: currentModel.id,
        latencySec: request.elapsedSeconds(),
        actualModel, limited, stepLimit,
        estimatedTokens: !finalTokensIn || !finalTokensOut,
        interrupted,
        ...(interrupted === 'error' && !finalTokensIn ? {} : { tokensIn, tokensOut, costUsd }),
        agentPlan: taskPlan,
        agentNotes: taskNotes.length?taskNotes:undefined,
        agentProject: agentMode?workspacePath:undefined,
        agentContext: collectedContext,
        agentSteps: collectedSteps.length ? collectedSteps.map(s=>s.status==='running'?{...s,status:'stopped'}:s) : undefined,
        pendingEdits: collectedEdits.length ? collectedEdits : undefined,
        sources: collectedSources.length ? collectedSources : undefined,
      };
      onUpdateMessages(conversation.id, [...nextMessages, message]);
      if (!interim && (interrupted !== 'error' || finalTokensIn)) onRecordUsage(currentModel, tokensIn, tokensOut, costUsd);
    };

    try {
      const endpoint = agentMode ? '/api/agent' : '/api/chat';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          modelId: currentModel.id,
          messages: nextMessages.filter(m => !m.failed).flatMap(m => {
            const matching=agentMode && m.agentProject===workspacePath;
            const corrections=matching && m.agentNotes?.length
              ? [{role:'user',content:'Уточнения к задаче\n'+m.agentNotes.join('\n')}] : [];
            const facts=matching ? [
              ...m.pendingEdits?.map(e=>e.path+' — '+(e.status==='reverted'?'отменено пользователем':e.status==='accepted'?'применено':'не применено'))||[],
              ...m.agentSteps?.filter(s=>['run_command','verify_project'].includes(s.tool)).map(s=>s.tool+' '+(s.command||s.label).slice(0,200)+' — '+s.status)||[]
            ]:[];
            const suffix=facts.length?'\n[Журнал предыдущей задачи. Перед новой правкой перечитай файл.]\n'+facts.slice(-12).join('\n'):'';
            return [...corrections,{role:m.role,content:m.content+suffix,attachments:m.attachments}];
          }),
          reasoningEffort:effort,
          temperature,
          maxTokens,
          systemPrompt,
          webSearch,
          ...(agentMode ? { mode, computer, mcp, autoCheck, indexed:true,
            ...(studio&&smart?{context:{enabled:true,active:focusFile,line:focusLine.current}}:{}),workspacePath:workspacePath.trim().replace(/^"|"$/g,'') } : {}),
        }),
      });

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null);
        const reason = typeof data?.error === 'string' ? data.error : data?.error?.message;
        throw new Error(reason || 'Сервер Kestrel вернул ошибку ' + response.status);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        if (done) buffer += '\n';
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const evt = JSON.parse(jsonStr);
            if (evt.error) {
              throw new Error(evt.error);
            }
            if(evt.type==='task')setTaskId(evt.id);
            if(evt.type==='plan'){
              taskPlan=evt.plan;
              setPlan(evt.plan);
            }
            if(evt.type==='note'){
              taskNotes=[...taskNotes,evt.text];
              setNotes(taskNotes);
              follow.current=true;
            }
            if(evt.type==='terminal'){
              collectedSteps=collectedSteps.map(s=>s.id===evt.id?{...s,command:evt.command,output:evt.output}:s);
              setStreamingSteps(collectedSteps);
            }
            if(evt.type==='repair')repair=evt.attempt;
            if (evt.type === 'progress') {
              setProgress(evt.phase==='summary'?'Подвожу итог':repair?'Исправляю по результатам проверки · '+repair+' / 2':evt.turn===1?'Изучаю задачу':'Анализирую результат');
            }
            if (evt.type === 'usage') {
              finalTokensIn=evt.tokensIn;
              finalTokensOut=evt.tokensOut;
              actualModel=evt.actualModel;
            }
            if(evt.type==='context'){collectedContext=evt.files;setContextFiles(collectedContext);continue;}
            if (evt.type === 'approval') {
              follow.current=true;
              setReviewDraft(null);
              setApproval(evt.request);
              onWaiting(true);
            }
            if (evt.type === 'decision') {
              setApproval(a=>a?.id===evt.id?null:a);
              onWaiting(false);
            }
            if (evt.type === 'step' && evt.step) {
              if(evt.step.tool==='verify_project'||evt.step.tool==='run_command')repair=0;
              collectedSteps = [...collectedSteps, evt.step];
              setStreamingSteps(collectedSteps);
            }
            if (evt.type === 'step_done') {
              collectedSteps = collectedSteps.map((s) =>
                s.id === evt.id ? { ...s, status: evt.status, output: evt.output, duration: evt.duration } : s
              );
              setStreamingSteps(collectedSteps);
            }
            if (evt.type === 'pending_edit' && evt.edit) {
              collectedEdits = [...collectedEdits, evt.edit];
              setStreamingEdits(collectedEdits);
              // Make saved edits recoverable if the window closes before the next model reply.
              setCheckpoint(request.responseId);
              finishResponse('stopped',true);
            }
            if (evt.type === 'search') setSearchStage(evt.stage);
            if (evt.type === 'sources' && Array.isArray(evt.sources)) {
              collectedSources = evt.sources;
              setStreamingSources(collectedSources);
            }
            if (evt.delta) {
              accumulated += evt.delta;
              setStreamingText(accumulated);
            }
            if (evt.done) {
              completed = true;
              actualModel = evt.actualModel;
              limited = evt.finishReason === 'length';
              stepLimit = evt.finishReason === 'steps';
              finalTokensIn = evt.tokensIn || 0;
              finalTokensOut = evt.tokensOut || 0;
            }
          } catch (innerErr) {
            if (innerErr instanceof SyntaxError) throw new Error('Ошибка чтения потока Kestrel.');
            throw innerErr;
          }
        }
        if (done) break;
      }
      if (!accumulated.trim() && !collectedSteps.length && !collectedEdits.length) {
        throw new Error('Модель не вернула ответ.');
      }

      if (!completed) throw new Error('Соединение прервано до завершения ответа.');
      finishResponse();
    } catch (err) {
      const stopped = controller.signal.aborted;
      const reason = stopped ? 'stopped' : 'error';
      if (accumulated.trim() || collectedSteps.length || collectedEdits.length || taskNotes.length || taskPlan) {
        finishResponse(reason);
      } else {
        onUpdateMessages(conversation.id, [...conversation.messages, { ...userMsg, failed: reason }]);
      }
      if (!stopped) setApiError(err instanceof Error ? err.message : 'Ошибка запроса к API');
    } finally {
      setTaskId('');
      setPlan(undefined);
      setNotes([]);
      setCheckpoint(null);
      if(agentMode){ onWaiting(false);setRevision(n=>n+1); }
      setApproval(null);
      setReviewDraft(null);
      abortRef.current = null;
      setStreamingText('');
      setStreamingSteps([]);
      setStreamingEdits([]);
      setStreamingSources([]);
      setIsStreaming(false);
      onBusy(false);
    }
  }

  const handleStopStreaming = () => {
    abortRef.current?.abort();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key==='@' && agentMode && workspacePath && !isStreaming &&
        (e.currentTarget.selectionStart===0 || /\s/.test(input[e.currentTarget.selectionStart-1]))) {
      e.preventDefault();setFilesOpen(true);return;
    }
    if (sendOnEnter) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void handleSend();
      }
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    changeDraft({ text: e.target.value });
  };

  const insertPrompt=(text:string)=>{
    changeDraft({text:input.trim()?input.trimEnd()+'\n'+text:text});
    requestAnimationFrame(()=>{
      const box=textareaRef.current;
      if(box){box.focus();box.setSelectionRange(box.value.length,box.value.length);}
    });
  };
  function actions(msg:ChatMessage){
    const marked=conversation.bookmarks?.includes(msg.id);
    const user=msg.role==='user';
    const action=user?'Изменить в новой ветке':'Продолжить в новой ветке';
    return <>
      <button type="button" className="msg-action-btn" aria-pressed={!!marked}
        onClick={()=>bookmark(msg.id)} title={marked?'Убрать из закладок':'Добавить в закладки'}>
        <Bookmark size={15} fill={marked?'currentColor':'none'}/>
      </button>
      <button type="button" className="msg-action-btn" disabled={changing||isStreaming} title={action}
        onClick={()=>fork(msg)}>{user?<PencilLine size={15}/>:<GitBranch size={15}/>}</button>
    </>;
  }
  if (!visible&&!studio) return null;
  const empty = conversation.messages.length === 0 && !isStreaming;

  return (
    <div className="studio-view" hidden={!visible}>
      <header className="topbar">
        <div className="topbar-left">
          {sidebarCollapsed && (
            <button
              type="button"
              className="icon-btn"
              onClick={onExpandSidebar}
              title="Открыть панель"
            >
              <PanelLeftOpen size={16} />
            </button>
          )}

          <div className="model-select-wrap" ref={modelWrapRef}>
            <button
              type="button"
              className="model-select-btn"
              disabled={isStreaming}
              aria-expanded={modelMenuOpen}
              onClick={() => setModelMenuOpen((v) => !v)}
            >
              <span className="provider-chip">
                {selected ? <ProviderIcon provider={selected.provider} size={18} /> : <AlertCircle size={16}/>}
              </span>
              <span className="model-name">{selected?.name ?? selectedModelId.replace(/^(ollama|lmstudio):/, '')}</span>
              {!selected ? null : currentModel.category === 'direct' ? (
                <span className="model-price-hint">{currentModel.provider} · свой ключ</span>
              ) : currentModel.category === 'pollinations' ? (
                <span className="model-price-hint">Pollinations · Pollen</span>
              ) : currentModel.isFree ? (
                <span className="model-price-hint">
                  {currentModel.isLocal ? currentModel.provider : 'OpenRouter · бесплатно'}
                </span>
              ) : (
                <span className="model-price-hint">
                  ${currentModel.inputPricePer1M.toFixed(2)}/${currentModel.outputPricePer1M.toFixed(2)}
                </span>
              )}
              <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
            </button>

            {modelMenuOpen && (
              <ModelPicker models={allModels} selected={selectedModelId} onSelect={id => {
                onSelectModel(id);
                setApiError(null);
                setModelMenuOpen(false);
                textareaRef.current?.focus();
              }}/>
            )}
          </div>
        </div>

        <div className="topbar-right">
          {hasDesk && <button type="button" className="studio-toggle" aria-pressed={studio}
            onClick={()=>studio?leaveStudio():showStudio()}><Code2 size={17}/>{studio?'К чату':'Редактор'}</button>}
          {hasDesk && <button type="button" className="icon-btn desk-toggle" title="Панель проекта" aria-label="Панель проекта"
            onClick={()=>setDeskOpen(!desk.current?.querySelector("aside")?.getClientRects().length)}><PanelRight size={18}/></button>}
          {onOpenCommandPalette && (
            <button
              type="button"
              className="command-btn"
              onClick={onOpenCommandPalette}
              title="Палитра команд (Ctrl+P)"
            >
              <SquareTerminal size={17} />
              <span>Команды</span> <kbd>Ctrl P</kbd>
            </button>
          )}
          {!!conversation.messages.length && <button className="icon-btn chat-find-toggle" title="Найти в диалоге (Ctrl+F)"
            aria-expanded={!!findId} onClick={()=>setFindId(n=>n?0:1)}><Search size={16}/></button>}
          {sessionTokens > 0 && (
            <div className="telemetry-pill tabular" title="Расход в текущем диалоге">
              <span>{sessionTokens.toLocaleString('ru-RU')} tok</span>
              {sessionCost > 0 && <span className="mono">· ${sessionCost.toFixed(4)}</span>}
            </div>
          )}

          <EffortPicker name={selected?.name??selectedModelId} levels={levels} value={effort}
            disabled={isStreaming} onChange={next=>onProject({effort:next})}
            chooseModel={()=>{setParamsOpen(false);setModelMenuOpen(true);}}/>
          <div className="popover-wrap" ref={paramsWrapRef}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setParamsOpen((v) => !v)}
              aria-expanded={paramsOpen}
              title="Параметры генерации"
            >
              <SlidersHorizontal size={16} />
            </button>

            {paramsOpen && (
              <div className="popover-card">
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span className="field-label" style={{ margin: 0 }}>Температура</span>
                    <span className="mono tabular" style={{ fontSize: 12 }}>{selected?.fixedTemperature ? 'Авто' : temperature.toFixed(1)}</span>
                  </div>
                  <input
                    type="range" disabled={selected?.fixedTemperature}
                    min={0}
                    max={1}
                    step={0.1}
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--accent)' }}
                  />
                </div>

                <div>
                  <label className="field-label">Лимит токенов</label>
                  <select
                    className="text-input"
                    value={maxTokens}
                    onChange={(e) => setMaxTokens(Number(e.target.value))}
                  >
                    <option value={1024}>1 024</option>
                    <option value={2048}>2 048</option>
                    <option value={4096}>4 096</option>
                    <option value={8192}>8 192</option>
                  </select>
                </div>

                <div>
                  <label className="field-label">Системная инструкция</label>
                  <textarea
                    className="text-input"
                    style={{ height: 76, padding: '8px 10px', resize: 'none' }}
                    value={systemPrompt}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div ref={desk} className={studio?"agent-workspace studio-layout":hasDesk?"agent-workspace":"chat-shell"} data-panel={deskOpen===null?"default":deskOpen?"show":"hide"}>
      <div className={(empty ? 'chat-stage empty' : 'chat-stage') + (agentMode ? ' agent-stage':'')}>
        {visible&&!!findId&&!empty&&<ChatFind pane={scrollRef} focusId={findId} messages={conversation.messages}
          close={()=>{setFindId(0);textareaRef.current?.focus();}}/>}
        {parent && <button className="branch-link" onClick={backToParent} title="Перейти к исходному диалогу">
          <CornerUpLeft size={14}/><span>Из диалога «{parent}»</span></button>}
        {!empty && (
          <div className="chat-scroll" ref={scrollRef} onScroll={e => {
            const node = e.currentTarget;
            follow.current = node.scrollHeight - node.clientHeight - node.scrollTop < 50;
            setShowLatest(!follow.current);
          }}>
            <div className="chat-container">
              {conversation.messages.map((msg) => {
                if (msg.id === checkpoint) return null;
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} data-message={msg.id} className="msg-row">
                      <div className="msg-role-label">
                        <div className="msg-actions">{actions(msg)}</div>
                        <span>Вы</span>
                        <span className="tabular">{msg.createdAt}</span>
                      </div>
                      <div className="msg-user-text">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: msg.content ? 8 : 0 }}>
                            {msg.attachments.map((att) =>
                              att.kind === 'image' && att.dataUrl ? (
                                <img
                                  key={att.id}
                                  src={att.dataUrl}
                                  alt={att.name}
                                  style={{
                                    maxWidth: 220,
                                    maxHeight: 160,
                                    borderRadius: 'var(--radius-sm)',
                                    border: '1px solid var(--border-hairline)',
                                    objectFit: 'cover',
                                  }}
                                />
                              ) : (
                                <span key={att.id} className="badge badge-neutral" style={{ fontSize: 11 }}>
                                  <FileText size={11} />
                                  <span>{att.name}</span>
                                </span>
                              )
                            )}
                          </div>
                        )}
                        {msg.content}
                      </div>
                      {msg.failed && (
                        <div className="failed-request">
                          {msg.failed === 'stopped' ? 'Ответ остановлен' : 'Ответ не получен'}
                          <button disabled={!!input || !!attachments.length || isStreaming}
                            title={input || attachments.length ? 'Сначала освободите поле ввода' : undefined}
                            onClick={() => {
                              changeDraft({ text: msg.content, attachments: msg.attachments ?? [] });
                              setApiError(null);
                              textareaRef.current?.focus();
                            }}>
                            <RotateCcw size={13}/> Вернуть в поле ввода
                          </button>
                        </div>
                      )}
                    </div>
                  );
                }

                const msgModelObj = allModels.find(m => m.id === msg.modelId);
                const msgModel = msgModelObj?.name ?? msg.actualModel ?? msg.modelId?.replace(/^direct:[^:]+:/,'') ?? 'Kestrel';

                return (
                  <div key={msg.id} data-message={msg.id} className="msg-row">
                    <div className="msg-assistant">
                      <div className="msg-role-label" style={{ color: 'var(--text-secondary)' }}>
                        {msgModelObj && <ProviderIcon provider={msgModelObj.provider} size={16} />}
                        <span title={msg.actualModel}>{msgModel}</span>
                        {msg.stepLimit && <span className="interrupted">Достигнут лимит шагов</span>}
                        {msg.limited && <span className="interrupted">Достигнут лимит токенов</span>}

                      </div>

                      <ContextList files={msg.agentContext} open={hasDesk&&msg.agentProject===workspacePath?showStudio:undefined}/>
                      <AgentTimeline steps={msg.agentSteps} open={hasDesk&&msg.agentProject===workspacePath?showStudio:undefined}/>
                      <TaskProgress plan={msg.agentPlan} notes={msg.agentNotes} steps={msg.agentSteps} edits={msg.pendingEdits}/>
                      {msg.pendingEdits && <Checkpoint edits={msg.pendingEdits} disabled={changing||isStreaming}
                        restore={(edits,undo)=>restoreTask(msg.id,edits,undo)}/>}
                      {msg.pendingEdits?.map((edit,i,edits)=>{
                        const blocked=edit.status==='accepted'?
                          edits.slice(i+1).some(e=>e.path===edit.path && e.status==='accepted'):
                          edits.slice(0,i).some(e=>e.path===edit.path && e.status==='reverted');
                        return <DiffReviewCard key={edit.id} edit={edit} disabled={changing||isStreaming||blocked}
                          onApply={undo=>applyEdit(msg.id,edit,undo)}/>;
                      })}
                      <MarkdownRenderer content={msg.content} sources={msg.sources} />
                      <Sources items={msg.sources} />
                      <div className="msg-meta-footer">
                        {msg.inherited?<span>Из исходного диалога</span>:msg.interrupted ? (
                          <span className="interrupted">{msg.interrupted === 'error' ? 'Ответ прерван' : 'Ответ остановлен'}</span>
                        ) : (
                          <span className="tabular mono">
                            {msg.latencySec} с · {msg.estimatedTokens && '≈'}{(msg.tokensIn || 0) + (msg.tokensOut || 0)} ток.
                            {msg.modelId?.startsWith('direct:') ? ' · свой ключ' : msgModelObj?.category === 'pollinations' ? ' · Pollen' : msg.costUsd ? ' · $' + msg.costUsd.toFixed(5) : ''}
                          </span>
                        )}
                        <div className="msg-actions">
                          {actions(msg)}
                          <button
                            type="button"
                            className="msg-action-btn"
                            onClick={() => handleCopyMsg(msg.id, msg.content + (msg.sources?.length
                              ? '\n\n' + msg.sources.map((s, i) => '[' + (i + 1) + '] ' + s.url).join('\n') : ''))}
                          >
                            {copiedId === msg.id ? <Check size={12} /> : <Copy size={12} />}
                            <span>{copiedId === msg.id ? 'Скопировано' : 'Копировать'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {isStreaming && (
                <div className="msg-row">
                  <div className="msg-assistant">
                    <div className="msg-role-label" style={{ color: 'var(--text-secondary)' }}>
                      <ProviderIcon provider={currentModel.provider} size={16} />
                      <span>{currentModel.name}</span>
                      {!streamingText && !webSearch && !agentMode && <span role="status">· ждём ответ</span>}
                      {agentMode && !approval && streamingSteps.at(-1)?.status!=='running' && <span className="agent-progress" role="status">{progress}</span>}
                      {webSearch && !agentMode && !streamingText && (
                        <span className="search-status" role="status">
                          <Loader2 size={14} />
                          {streamingSources.length ? 'Готовлю ответ' : searchStage === 'reading' ? 'Читаю страницы' : 'Ищу в сети'}
                        </span>
                      )}
                    </div>

                    <ContextList files={contextFiles} open={hasDesk?showStudio:undefined}/>
                    <AgentTimeline steps={streamingSteps} waiting={!!approval} open={hasDesk?showStudio:undefined}/>
                    <TaskProgress plan={plan} notes={notes} steps={streamingSteps} live/>
                    {streamingEdits.map(edit=><DiffReviewCard key={edit.id} edit={edit} disabled/>)}
                    {approval && <ApprovalCard key={approval.id} request={approval} draft={reviewDraft} setDraft={setReviewDraft}
                      onAnswer={(allow,note)=>agentAction('decide',{id:approval.id,allow,note})}/>}
                    {streamingText && <MarkdownRenderer content={streamingText} sources={streamingSources} />}
                    <Sources items={streamingSources} />
                    {!agentMode && <div><span className="stream-cursor" /></div>}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {!empty && showLatest && <div className="latest-anchor">
          <button className="icon-btn" title="К последнему сообщению" onClick={goToLatest}><ArrowDown size={18}/></button>
        </div>}
        {approval && <ReviewStatus key={approval.id} expiresAt={approval.expiresAt} stop={handleStopStreaming}/>}
        <div className="composer-area" hidden={!!approval}>
          {empty && agentMode && !studio && <AgentWelcome/>}
          {empty && studio && <div className="studio-intro"><Terminal size={24}/><h2>Агент проекта</h2>
            <p>Попросите объяснить код, найти ошибку или подготовить правку. Укажите файл через @.</p></div>}
          {empty && !agentMode && (
            <div className="welcome welcome-new">
              <BlueHour/>
              <h1>{webSearch ? 'Что будем искать?' : 'С чего начнём?'}</h1>
            </div>
          )}
          {!selected && (
            <p className="missing-model">{localReady ? 'Модель недоступна. Выберите другую модель вверху.' : 'Проверяем доступность модели…'}</p>
          )}
          {apiError && (
            <div role="alert"
              style={{
                maxWidth: 740,
                margin: '0 auto 10px',
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--status-red-bg)',
                color: 'var(--status-red)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                fontSize: 13,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{apiError}</span>
              </span>
              <button
                type="button"
                onClick={() => setApiError(null)}
                style={{ fontSize: 12, fontWeight: 600 }}
              >
                Скрыть
              </button>
            </div>
          )}

          {isBlockedByBalance && (
            <div
              style={{
                maxWidth: 740,
                margin: '0 auto 10px',
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--status-red-bg)',
                color: 'var(--status-red)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 13,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={15} />
                Баланс исчерпан. Пополните счёт, чтобы продолжить общение и работу API.
              </span>
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '5px 10px', fontSize: 12 }}
                onClick={onOpenTopUp}
              >
                Пополнить
              </button>
            </div>
          )}

          {studio && <label className="studio-smart" title={focusFile||'Подбор по запросу и связям в проекте'}>
            <input type="checkbox" checked={smart} disabled={isStreaming} onChange={e=>{setSmart(e.target.checked);localStorage.setItem("kestrel.smartContext",e.target.checked?"on":"off");}}/>
            <span>Умный контекст<small>{smart?(dirty?'Модель увидит только сохранённый код':'Модели передаются фрагменты до 3 файлов'):'Автоподбор кода выключен'}</small></span>
          </label>}
          {agentMode && <ProjectControls mode={mode} setMode={setMode} disabled={isStreaming}
            workspace={workspacePath} setWorkspace={setWorkspacePath} recent={recentProjects}
            folderOpen={folderOpen} setFolderOpen={setFolderOpen}
            computer={computer} setComputer={setComputer} mcp={mcp} setMcp={setMcp}/>}
          <div
            className="composer-box"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                handleFilesSelected(e.dataTransfer.files);
              }
            }}
            style={{
              borderColor: isDragging ? 'var(--accent)' : undefined,
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.txt,.md,.json,.ts,.tsx,.js,.jsx,.py,.sql,.log,.csv,.css,.html"
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files?.length) {
                  handleFilesSelected(e.target.files);
                  e.target.value = '';
                }
              }}
            />

            {attachments.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingBottom: 4 }}>
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 8px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-hairline)',
                      fontSize: 12,
                    }}
                  >
                    {att.kind === 'image' && att.dataUrl ? (
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        style={{ width: 20, height: 20, borderRadius: 3, objectFit: 'cover' }}
                      />
                    ) : (
                      <FileText size={13} style={{ color: 'var(--accent)' }} />
                    )}
                    <span style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {att.name}
                    </span>
                    <button
                      type="button"
                      title="Убрать вложение"
                      onClick={() => changeDraft({ attachments: attachments.filter(a => a.id !== att.id) })}
                      style={{ color: 'var(--text-muted)', display: 'flex' }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              ref={textareaRef}
              className="composer-textarea"
              aria-label="Сообщение"
              title="Введите сообщение или перетащите файл"
              rows={1}
              placeholder={
                agentMode
                  ? canSteer ? 'Уточните задачу по ходу работы…' : isStreaming ? 'Можно подготовить следующее сообщение…' : empty ? 'Опишите задачу или прикрепите файл…' : 'Что сделать дальше?'
                  : webSearch ? 'Что найти в сети?' : 'Напишите сообщение…'
              }
              value={input}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              disabled={isBlockedByBalance}
            />

            <div className="composer-toolbar">
              <div className="composer-left">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => fileInputRef.current?.click()}
                  title="Прикрепить картинку, код или лог"
                >
                  <Paperclip size={18} />
                </button>
                {agentMode && !!workspacePath && !isStreaming && <>
                  <button type="button" className="icon-btn agent-at" title="Указать файл проекта (@)" onClick={()=>setFilesOpen(true)}>@</button>
                  {filesOpen && <ProjectFiles root={workspacePath} onClose={()=>{setFilesOpen(false);textareaRef.current?.focus();}}
                    insert={token=>{
                      const box=textareaRef.current;
                      if(!box)return;
                      const left=input.slice(0,box.selectionStart);
                      const before=left+(left && !/\s$/.test(left)?" ":"")+token;
                      changeDraft({text:before+input.slice(box.selectionEnd)});
                      requestAnimationFrame(()=>{box.focus();box.setSelectionRange(before.length,before.length);});
                    }}/>}
                </>}
                <button type="button" className="tool-toggle" disabled={isStreaming} onClick={()=>{
                    if(!leaveStudio())return;
                    onProject({agentMode:!agentMode});
                    setMode('review'); setComputer(false); setMcp(false); setApiError(null);
                  }} aria-pressed={agentMode} title="Работа с файлами проекта и командами">
                  <Terminal size={17} /> Агент
                </button>
                <button type="button" className="tool-toggle" disabled={isStreaming} onClick={() => setWebSearch(v => !v)}
                  aria-pressed={webSearch} title="Поиск в интернете">
                  <Globe size={16} /> <span>Поиск<span className="search-extra"> в сети</span></span>
                </button>
              </div>
              <div className="composer-right">
                {!currentModel.isFree && currentModel.category !== 'pollinations' && currentModel.category !== 'direct' && input && (
                  <span className="estimate mono">
                    ~${((Math.max(10, input.length / 3.5) / 1_000_000) * currentModel.inputPricePer1M).toFixed(5)} за вход
                  </span>
                )}
                <button type="button" className="icon-btn" onClick={handleToggleVoice}
                  title={isListening ? 'Остановить запись' : 'Голосовой ввод'}
                  style={{ color: isListening ? 'var(--status-red)' : undefined }}>
                  {isListening ? <MicOff size={18} /> : <Mic size={18} />}
                </button>
                {canSteer && !!input.trim() && <button type="button" className="agent-steer" onClick={sendNote} disabled={sendingNote}
                  title="Передать уточнение перед следующим действием"><CornerDownLeft size={14}/>Уточнить</button>}
                {isStreaming ? (
                  <button type="button" className="send-btn" title="Остановить" onClick={handleStopStreaming}>
                    <Square size={14} fill="currentColor" />
                  </button>
                ) : (
                  <button type="button" className="send-btn" onClick={handleSend} title={sendOnEnter ? 'Отправить (Enter)' : 'Отправить (Ctrl+Enter)'}
                    disabled={(!input.trim() && attachments.length === 0) || isBlockedByBalance || !selected || reading || changing}>
                    <ArrowUp size={21} />
                  </button>
                )}
              </div>
            </div>
          </div>
          {empty&&!agentMode&&!conversation.parent&&<>
            <div className="starter-strip" aria-label="Начать с подсказки">
              {(webSearch?[
                {Icon:Globe,title:'Обзор новостей',text:'Найди свежие новости по теме, сравни источники и укажи даты публикаций. Тема — '},
                {Icon:ListChecks,title:'Проверить факт',text:'Проверь утверждение по первоисточникам и дай ссылки. Утверждение — '},
              ]:[
                {Icon:FilePenLine,title:'Улучшить текст',text:'Отредактируй текст, сохрани мой стиль и убери повторы.\n'},
                {Icon:ListChecks,title:'Составить план',text:'Составь пошаговый план и укажи, с чего начать. Моя цель — '},
                {Icon:Languages,title:'Перевести',text:'Переведи текст, сохрани тон и форматирование.\n'},
              ]).map(({Icon,title,text})=><button key={title} onClick={()=>insertPrompt(text)}><Icon size={15}/>{title}</button>)}
            </div>
            {!!recent.length&&<div className="recent-chats"><h2>Продолжить работу</h2>
              {recent.map(row=><button key={row.id} onClick={()=>selectChat(row.id)}>
                {row.project?<FolderCode size={16}/>:<History size={16}/>}
                <span>{row.project&&!row.messages.length?projectName(row.project):row.title}</span><ArrowUpRight size={14}/>
              </button>)}
            </div>}
          </>}
          {empty && agentMode && !studio && <AgentStarters append={!!input.trim()} mode={mode} insert={text=>{
            changeDraft({text:input.trim()?input.trimEnd()+'\n'+text:text});
            textareaRef.current?.focus();
          }}/>}
        </div>
      </div>
      {studio && <React.Suspense fallback={<section className="studio-center editor-placeholder">Загрузка редактора…</section>}>
        <Studio key={workspacePath} root={workspacePath} request={requestFile} revision={revision}
          onFocus={(file,line)=>{setFocusFile(file);focusLine.current=line;}} onSaved={()=>setRevision(n=>n+1)}
          onDirty={setDirty} onTerminal={setTermOpen} attach={ref=>{
            const text=input.trimEnd();
            changeDraft({text:(text?text+' ':'')+ref+' '});
            requestAnimationFrame(()=>textareaRef.current?.focus());
          }}/>
      </React.Suspense>}
      {hasDesk && <>
        <button type="button" className="desk-shade" aria-label="Закрыть панель" onClick={()=>setDeskOpen(false)}/>
        <ProjectDesk ask={text=>{
          insertPrompt(text);
          if((desk.current?.clientWidth||0)<940)setDeskOpen(false);
        }} studio={studio} activeFile={focusFile} openFile={showStudio} key={workspacePath} root={workspacePath} refresh={revision} busy={isStreaming||changing} readOnly={mode==="read"}
          autoCheck={autoCheck} setAutoCheck={setAutoCheck} close={()=>setDeskOpen(false)}
          attach={path=>{
            const text=input.trimEnd();
            changeDraft({text:(text?text+" ":"")+'@"'+path+'" '});
            if((desk.current?.clientWidth||0)<940)setDeskOpen(false);
            requestAnimationFrame(()=>{const box=textareaRef.current;box?.focus();box?.setSelectionRange(box.value.length,box.value.length);});
          }}/>
      </>}
      </div>
    </div>
  );
};
