import React, { useEffect, useRef, useState } from 'react';
import { aiApi, type AiChatPayload } from '../../api/ai';
import { studentApi } from '../../api/students';
import { ApiError } from '../../api/client';
import { isSessionOrAbortError } from '../../api/sessionManager';
import { Header } from '../../components/common/Header';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { IconCheck, IconCross, IconMessage, IconPaperPlane, IconTrash } from '../../components/common/Icons';
import { useLanguage } from '../../context/useLanguage';
import type { AiConversation, AiConversationSummary, AiPendingAction, StudentView } from '../../types/api';
import { groupLabel } from '../../utils/groupLabels';
import '../../styles/ai-history.css';

type GroupCode = 'GROUP_1' | 'GROUP_2';
type Message = { id: string; role: 'user' | 'assistant'; content: string };
const TEXT = {
  kk: { subtitle: 'Ұстаздарға арналған көмекші', history: 'Чаттар тарихы', openHistory: 'Чаттар тарихын ашу', closeHistory: 'Чаттар тарихын жабу', newChat: 'Жаңа чат', context: 'Шәкірт немесе топ', noContext: 'Контекстсіз', student: 'Шәкірт', group: 'Топ', emptyHistory: 'Әзірге чат жоқ', input: 'Хабарлама жазыңыз…', send: 'Жіберу', thinking: 'Жауап дайындалып жатыр…', retry: 'Қайталау', empty: 'ILM AI қалай көмектесе алады?', examples: ['Осы аптада тапсырмағандарды көрсет', 'Махамбеттің соңғы прогресін көрсет', 'Қайталау жоспарын құруға көмектес'], preview: 'Өзгерісті растау', hint: 'Бұл өзгеріс әлі сақталмады. Мәліметтерді тексеріңіз немесе түзетуіңізді жазыңыз.', confirm: 'Иә, растаймын', cancel: 'Бас тарту', error: 'Жауап алу мүмкін болмады. Қайталап көріңіз.', historyError: 'Чаттар тарихын жүктеу мүмкін болмады.', rate: 'Сұраныстар шегіне жетті. Біраздан соң қайталаңыз.', timeout: 'Жауап күту уақыты аяқталды. Қайталап көріңіз.', forbidden: 'Бұл деректерге қолжетімділік жоқ.', you: 'Сіз', expired: 'Растау мерзімі аяқталды. Жоспарды қайта сұраңыз.', config: 'Көмекші уақытша қолжетімсіз. Әкімшіге хабарласыңыз.' },
  ru: { subtitle: 'Помощник преподавателя', history: 'История чатов', openHistory: 'Открыть историю чатов', closeHistory: 'Закрыть историю чатов', newChat: 'Новый чат', context: 'Ученик или группа', noContext: 'Без контекста', student: 'Ученик', group: 'Группа', emptyHistory: 'Чатов пока нет', input: 'Напишите сообщение…', send: 'Отправить', thinking: 'Готовлю ответ…', retry: 'Повторить', empty: 'Чем поможет ILM AI?', examples: ['Покажи, кто не сдал задания на этой неделе', 'Покажи последний прогресс Махамбета', 'Помоги составить план повторения'], preview: 'Подтверждение изменения', hint: 'Изменение ещё не сохранено. Проверьте данные или напишите, что нужно исправить.', confirm: 'Да, подтверждаю', cancel: 'Отмена', error: 'Не удалось получить ответ. Попробуйте ещё раз.', historyError: 'Не удалось загрузить историю чатов.', rate: 'Достигнут лимит запросов. Повторите позже.', timeout: 'Время ожидания истекло. Попробуйте ещё раз.', forbidden: 'Нет доступа к этим данным.', you: 'Вы', expired: 'Срок подтверждения истёк. Запросите план ещё раз.', config: 'Помощник временно недоступен. Обратитесь к администратору.' },
};
const DELETE_TEXT = {
  kk: { label: 'Чатты өшіру', confirm: 'Осы чатты және оның тарихын өшіресіз бе? Бұл әрекетті қайтару мүмкін емес.', error: 'Чатты өшіру мүмкін болмады. Қайталап көріңіз.' },
  ru: { label: 'Удалить чат', confirm: 'Удалить этот чат и всю его историю? Это действие нельзя отменить.', error: 'Не удалось удалить чат. Попробуйте ещё раз.' },
};

function renderMessage(text: string): React.ReactNode {
  return text.split('\n').map((line, index) => <React.Fragment key={index}>{index ? <br /> : null}{line.replace(/^\s*[-*]\s+/, '• ').split(/(\*\*[^*]+\*\*)/g).map((part, i) => part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part)}</React.Fragment>);
}

export const IlmAiScreen: React.FC<{ assignedGroups: GroupCode[] }> = ({ assignedGroups }) => {
  const { language } = useLanguage();
  const c = TEXT[language];
  const deleteText = DELETE_TEXT[language];
  const [history, setHistory] = useState<AiConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [students, setStudents] = useState<StudentView[]>([]);
  const [context, setContext] = useState('none');
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<AiPendingAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState<AiChatPayload | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia('(min-width: 900px)').matches);
  const sending = useRef(false);
  const mounted = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  const loadChat = (chat: AiConversation) => {
    setConversationId(chat.id);
    setMessages(chat.messages.map(m => ({ id: String(m.id), role: m.role, content: m.content })));
    setPending(chat.pendingAction);
    setFailed(null);
  };

  useEffect(() => {
    mounted.current = true;
    let active = true;
    void Promise.all([aiApi.list(), studentApi.getStudentsList()]).then(async ([chats, list]) => {
      if (!active) return;
      setHistory(chats);
      setStudents(list.filter(s => s.status === 'ACTIVE' && s.groupCode && assignedGroups.includes(s.groupCode)));
      if (chats[0]) { const chat = await aiApi.get(chats[0].id); if (active) loadChat(chat); }
    }).catch(err => { if (active && !isSessionOrAbortError(err)) setError(TEXT[language].historyError); })
      .finally(() => { if (active) setInitializing(false); });
    return () => { active = false; mounted.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }); }, [messages, busy]);

  const showError = (err: unknown) => {
    if (isSessionOrAbortError(err)) return;
    if (err instanceof ApiError) {
      if (err.status === 403) { setError(c.forbidden); return; }
      if (err.status === 429) { setError(c.rate); return; }
      if (err.code === 'AI_TIMEOUT' || err.status === 504) { setError(c.timeout); return; }
      if (err.code?.startsWith('AI_CONFIGURATION') || err.code === 'AI_AUTHENTICATION_ERROR') { setError(c.config); return; }
    }
    setError(c.error);
  };

  const openChat = async (id?: string) => {
    if (sending.current) return;
    sending.current = true; setBusy(true); setError('');
    try {
      const value = id ? await aiApi.get(id) : await aiApi.create();
      if (!mounted.current) return;
      if ('messages' in value) loadChat(value as AiConversation);
      else { setConversationId(value.id); setMessages([]); setPending(null); setFailed(null); }
      setDraft(''); setContext('none'); setHistory(await aiApi.list());
    } catch (err) { if (mounted.current) showError(err); }
    finally { sending.current = false; if (mounted.current) setBusy(false); }
  };

  const deleteChat = async (chat: AiConversationSummary) => {
    if (sending.current || deletingId) return;
    if (!window.confirm(`${deleteText.confirm}\n\n${chat.title || c.newChat}`)) return;
    sending.current = true; setBusy(true); setDeletingId(chat.id); setError('');
    try {
      await aiApi.delete(chat.id);
      if (!mounted.current) return;
      const remaining = history.filter(item => item.id !== chat.id);
      setHistory(remaining);
      if (conversationId === chat.id) {
        setConversationId(null); setMessages([]); setPending(null); setFailed(null); setDraft(''); setContext('none');
        if (remaining[0]) {
          try {
            const next = await aiApi.get(remaining[0].id);
            if (mounted.current) loadChat(next);
          } catch (err) {
            if (mounted.current && !isSessionOrAbortError(err)) showError(err);
          }
        }
      }
    } catch (err) {
      if (mounted.current && !isSessionOrAbortError(err)) setError(deleteText.error);
    } finally {
      sending.current = false;
      if (mounted.current) { setBusy(false); setDeletingId(null); }
    }
  };

  const send = async (text = draft, confirmationId?: string, retry?: AiChatPayload) => {
    if (!text.trim() || sending.current || initializing) return;
    sending.current = true; setBusy(true); setError('');
    try {
      let id = retry?.conversationId ?? conversationId;
      if (!id) { const created = await aiApi.create(); id = created.id; if (mounted.current) setHistory(current => [created, ...current]); }
      const payload: AiChatPayload = retry ?? {
        conversationId: id, message: text.trim(), confirmationId,
        studentId: context.startsWith('student:') ? Number(context.slice(8)) : undefined,
        groupCode: context.startsWith('group:') ? context.slice(6) : undefined,
      };
      if (!mounted.current) return;
      if (!retry) setMessages(current => [...current, { id: crypto.randomUUID(), role: 'user', content: text.trim() }]);
      setDraft('');
      const result = await aiApi.chat(payload);
      if (!mounted.current) return;
      const canonical = await aiApi.get(result.conversationId);
      if (!mounted.current) return;
      loadChat(canonical); setHistory(await aiApi.list());
    } catch (err) { if (mounted.current && !isSessionOrAbortError(err)) { setFailed(retry ?? null); showError(err); } }
    finally { sending.current = false; if (mounted.current) setBusy(false); }
  };

  const cancel = async () => {
    if (!conversationId || sending.current) return;
    sending.current = true; setBusy(true); setError('');
    try { await aiApi.cancel(conversationId); if (mounted.current) { setPending(null); setFailed(null); } }
    catch (err) { if (mounted.current) showError(err); }
    finally { sending.current = false; if (mounted.current) setBusy(false); }
  };
  const expired = pending ? Date.parse(pending.expiresAt) <= Date.now() : false;

  return <div className="ilm-ai-screen">
    <Header title="ILM AI" subtitle={c.subtitle} />
    <div className="ilm-ai-layout screen-body">
      {sidebarOpen ? <>
        <button className="ilm-ai-sidebar-backdrop" type="button" aria-label={c.closeHistory} onClick={() => setSidebarOpen(false)} />
        <aside className="ilm-ai-context" aria-label={c.history}>
          <div className="ilm-ai-history-heading"><strong>{c.history}</strong><button className="ilm-ai-sidebar-close" type="button" aria-label={c.closeHistory} onClick={() => setSidebarOpen(false)}>×</button></div>
          <button className="ilm-ai-new-chat" type="button" disabled={busy || initializing} onClick={() => { void openChat(); setSidebarOpen(false); }}><span aria-hidden="true">＋</span>{c.newChat}</button>
          <nav className="ilm-ai-history" aria-label={c.history}>
            {history.map(chat => <div className="ilm-ai-history-item" key={chat.id}>
              <button className="ilm-ai-history-open" type="button" disabled={busy || initializing} aria-current={chat.id === conversationId ? 'page' : undefined} onClick={() => { void openChat(chat.id); setSidebarOpen(false); }}>
                <span>{chat.title || c.newChat}</span><time dateTime={chat.updatedAt}>{new Date(chat.updatedAt).toLocaleDateString(language === 'kk' ? 'kk-KZ' : 'ru-RU')}</time>
              </button>
              <button className="ilm-ai-history-delete" type="button" disabled={busy || initializing || deletingId !== null} aria-label={`${deleteText.label}: ${chat.title || c.newChat}`} title={deleteText.label} onClick={() => void deleteChat(chat)}><IconTrash size={17} /></button>
            </div>)}
            {!initializing && !history.length ? <p>{c.emptyHistory}</p> : null}
          </nav>
          <div className="ilm-ai-context-picker">
            <label className="ilm-ai-context-title" htmlFor="ilm-ai-context">{c.context}</label>
            <select id="ilm-ai-context" className="form-input" disabled={busy || initializing} value={context} onChange={e => setContext(e.target.value)}>
              <option value="none">{c.noContext}</option><optgroup label={c.group}>{assignedGroups.map(g => <option key={g} value={`group:${g}`}>{groupLabel(g)}</option>)}</optgroup>
              <optgroup label={c.student}>{students.map(s => <option key={s.id} value={`student:${s.id}`}>{s.fullName}</option>)}</optgroup>
            </select>
          </div>
        </aside>
      </> : null}
      <section className="ilm-ai-chat" aria-label="ILM AI" aria-busy={busy || initializing}>
        <div className="ilm-ai-toolbar">
          <button className="ilm-ai-history-toggle" type="button" aria-label={sidebarOpen ? c.closeHistory : c.openHistory} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(value => !value)}><span aria-hidden="true">☰</span><span>{c.history}</span></button>
          <div className="ilm-ai-toolbar-context">{context.startsWith('student:') ? students.find(s => `student:${s.id}` === context)?.fullName : context.startsWith('group:') ? groupLabel(context.slice(6)) : ''}</div>
          <button className="ilm-ai-toolbar-new" type="button" disabled={busy || initializing} onClick={() => void openChat()}>{c.newChat}</button>
        </div>
        <div className="ilm-ai-messages" aria-live="polite">
          {!messages.length && !initializing ? <div className="ilm-ai-empty"><div className="ilm-ai-mark"><IconMessage size={24} /></div><h2>{c.empty}</h2><div className="ilm-ai-examples">{c.examples.map(x => <button key={x} type="button" disabled={busy} onClick={() => void send(x)}>{x}</button>)}</div></div>
            : messages.map(m => <article key={m.id} className={`ilm-ai-message ${m.role === 'user' ? 'teacher' : 'assistant'}`}><div className="ilm-ai-message-label">{m.role === 'user' ? c.you : 'ILM AI'}</div><p>{renderMessage(m.content)}</p></article>)}
          {(busy && !deletingId) || initializing ? <p className="ilm-ai-thinking">{c.thinking}</p> : null}<div ref={endRef} />
        </div>
        {pending ? <div className="ilm-ai-confirm card" role="region" aria-label={pending.title || c.preview}>
          <div><strong>{pending.title || c.preview}</strong><p>{renderMessage(pending.summary)}</p><p>{expired ? c.expired : c.hint}</p></div>
          <div className="ilm-ai-confirm-actions"><button className="btn btn-primary" type="button" disabled={busy || expired} onClick={() => void send(c.confirm, pending.id)}><IconCheck size={17} />{c.confirm}</button><button className="btn btn-secondary" type="button" disabled={busy} onClick={() => void cancel()}><IconCross size={17} />{c.cancel}</button></div>
        </div> : null}
        {error ? <div className="ilm-ai-error"><ErrorBanner message={error} onDismiss={() => setError('')} />{failed ? <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => void send(failed.message, failed.confirmationId, failed)}>{c.retry}</button> : null}</div> : null}
        <form className="ilm-ai-composer" onSubmit={e => { e.preventDefault(); void send(); }}>
          <textarea id="ilm-ai-input" className="form-input" aria-label={c.input} placeholder={c.input} rows={2} maxLength={4000} value={draft} disabled={busy || initializing} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
          <button className="btn btn-primary" type="submit" disabled={busy || initializing || !draft.trim()} aria-label={c.send}><IconPaperPlane size={18} /><span>{c.send}</span></button>
        </form>
      </section>
    </div>
  </div>;
};
