import { projectName } from '../projectName';
import { normalize } from '../findText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CirclePause, Download, Ellipsis, FilePenLine, FolderCode, GitBranch, LoaderCircle, MessageSquare, Pin, PinOff, Search, Trash2, X } from 'lucide-react';
import type { Conversation } from '../types';
import { hasDraft, type Draft } from '../drafts';
import { exportChat } from '../exportChat';

export interface HistoryProps {
  conversations: Conversation[];
  drafts: Record<string, Draft>;
  busy: string[];
  waiting: string[];
  activeConvId: string;
  onSelectConv: (id: string, messageId?: string, query?: string) => void;
  onUpdateChat: (id: string, patch: Partial<Pick<Conversation, 'title' | 'pinned' | 'customTitle'>>) => void;
  onDeleteConv: (id: string) => void;
}

type ActionsProps = Pick<HistoryProps, 'onDeleteConv' | 'onUpdateChat'> & {
  chat: Conversation; busy: boolean; close: () => void;
};

function ChatActions({ chat, busy, onDeleteConv, onUpdateChat, close }: ActionsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(chat.title);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={dialog} className="chat-actions" aria-labelledby="chat-action-title"
      onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div>
        <header className="modal-header">
          <h2 className="modal-title" id="chat-action-title">{deleting ? 'Удалить диалог?' : 'Диалог'}</h2>
          <button className="icon-btn" title="Закрыть" onClick={close}><X size={18}/></button>
        </header>
        {deleting ? (
          <>
            <p>«{chat.title}» и его черновик будут удалены без возможности восстановления.</p>
            <div className="confirm-line">
              <button className="btn-secondary" onClick={close}>Отмена</button>
              <button className="btn-primary danger" disabled={busy}
                onClick={() => { onDeleteConv(chat.id); close(); }}>Удалить</button>
            </div>
          </>
        ) : (
          <>
            <form onSubmit={e => {
              e.preventDefault();
              if (!title.trim()) return;
              onUpdateChat(chat.id, { title: title.trim(), customTitle: true });
              close();
            }}>
              <label className="field-label" htmlFor="chat-name">Название</label>
              <div>
                <input id="chat-name" className="text-input" value={title} maxLength={100}
                  onChange={e => setTitle(e.target.value)} />
                <button className="btn-primary" disabled={!title.trim() || title.trim() === chat.title}>Сохранить</button>
              </div>
            </form>
            <button className="nav-item" onClick={() => { onUpdateChat(chat.id, { pinned: !chat.pinned }); close(); }}>
              {chat.pinned ? <PinOff size={17} /> : <Pin size={17}/>}
              {chat.pinned ? 'Открепить' : 'Закрепить'}
            </button>
            <button className="nav-item" disabled={!chat.messages.length} onClick={() => { exportChat(chat); close(); }}>
              <Download size={17} /> Скачать в Markdown
            </button>
            <button className="nav-item danger" disabled={busy} onClick={() => setDeleting(true)}>
              <Trash2 size={17} /> Удалить диалог
            </button>
            {busy && <small>Удалить диалог можно после завершения ответа.</small>}
          </>
        )}
      </div>
    </dialog>
  );
}

function groupFor(chat: Conversation, today: Date) {
  if (chat.pinned) return 'Закреплённые';
  const date = new Date(chat.updatedAt);
  if (!Number.isFinite(date.getTime())) return chat.group || 'Ранее';
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (date >= start) return 'Сегодня';
  start.setDate(start.getDate() - 1);
  if (date >= start) return 'Вчера';
  start.setDate(start.getDate() - 6);
  return date >= start ? 'За 7 дней' : 'Ранее';
}

function findMatch(chat: Conversation, query: string) {
  if (!query) return {};
  for (const msg of chat.messages) {
    const pos = normalize(msg.content).indexOf(query);
    if (pos >= 0) {
      const excerpt = (pos > 12 ? '…' : '') + msg.content.slice(Math.max(0, pos - 12), pos + 60);
      return { excerpt: excerpt.replaceAll('**', ''), messageId: msg.id };
    }
  }
  return normalize(chat.title).includes(query) ? {} : null;
}

type Props = HistoryProps & { search: string; setSearch: (s: string) => void };
export function History({ conversations, search, setSearch, drafts, busy, waiting, activeConvId, onSelectConv, ...actions }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const target = conversations.find(c => c.id === editing);
  const query = normalize(search.trim());
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const next = new Date(today);
    next.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(() => setToday(new Date()), next.getTime() - Date.now());
    return () => window.clearTimeout(timer);
  }, [today]);
  const rows = useMemo(() => {
    return conversations.flatMap(chat => {
      if (!chat.project && !chat.messages.length && !chat.pinned && !chat.customTitle && !hasDraft(drafts[chat.id])) return [];
      const row = chat.project && !chat.customTitle && !chat.messages.length ? {...chat,title:projectName(chat.project)} : chat;
      const match = findMatch(row, query);
      return match ? [{ chat:row, group: groupFor(chat, today), ...match }] : [];
    });
  }, [conversations, query, today, drafts]);
  return (
    <>
      <label className="history-search" title="Поиск по сообщениям (Ctrl+Shift+F)">
        <Search size={17} />
        <input type="search" aria-label="Поиск по чатам и сообщениям" placeholder="Поиск по сообщениям"
          value={search} onChange={e => setSearch(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && rows[0]) onSelectConv(rows[0].chat.id, rows[0].messageId, query);
            if (e.key === 'Escape' && search) { setSearch(''); e.stopPropagation(); }
          }} />
      </label>
      <div className="sidebar-history">
        {(query ? ['Результаты'] : ['Закреплённые', 'Сегодня', 'Вчера', 'За 7 дней', 'На этой неделе', 'Ранее']).map(group => {
          const items = query ? rows : rows.filter(row => row.group === group);
          if (!items.length) return null;
          return (
            <section key={group}>
              <h2>{group}{query && ' · ' + items.length}</h2>
              {items.map(({ chat, excerpt, messageId }) => {
                const draft = drafts[chat.id];
                const loading = busy.includes(chat.id);
                const preview = waiting.includes(chat.id) ? 'Агент ждёт решения' : excerpt || (loading ? 'Идёт ответ…' : hasDraft(draft)
                  ? 'Черновик · ' + (draft.text || draft.attachments[0].name) : '');
                return (
                  <div key={chat.id} className={chat.id === activeConvId ? 'history-item active' : 'history-item'}>
                    <button className="history-item-title" title={chat.title} aria-current={chat.id === activeConvId}
                      onClick={() => onSelectConv(chat.id, messageId, query)}>
                      {waiting.includes(chat.id) ? <CirclePause size={15} color="var(--accent)"/> : loading ? <LoaderCircle size={15} className="busy-icon"/> :
                        chat.pinned ? <Pin size={15}/> : hasDraft(draft) ? <FilePenLine size={15}/> : chat.parent?<GitBranch size={15}/>:chat.project?<FolderCode size={15}/>:<MessageSquare size={15}/>}
                      <span>{chat.title}{preview && <small>{preview}</small>}</span>
                    </button>
                    <button className="history-more icon-btn" title="Действия с диалогом"
                      aria-label={'Действия с диалогом ' + chat.title} onClick={() => setEditing(chat.id)}>
                      <Ellipsis size={17}/>
                    </button>
                  </div>
                );
              })}
            </section>
          );
        })}
        {!rows.length && query && <p>Совпадений нет</p>}
      </div>
      {target && <ChatActions {...actions} busy={busy.includes(target.id)} chat={target} close={() => setEditing(null)} />}
    </>
  );
}
