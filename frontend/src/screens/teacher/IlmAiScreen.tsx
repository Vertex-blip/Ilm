import React, { useEffect, useRef, useState } from 'react';
import { aiApi } from '../../api/ai';
import { studentApi } from '../../api/students';
import { ApiError } from '../../api/client';
import { isSessionOrAbortError } from '../../api/sessionManager';
import { Header } from '../../components/common/Header';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { IconCheck, IconCross, IconEdit, IconMessage, IconPaperPlane } from '../../components/common/Icons';
import { useLanguage } from '../../context/LanguageContext';
import type { StudentView } from '../../types/api';

type GroupCode = 'GROUP_1' | 'GROUP_2';
type ContextChoice = { type: 'none' } | { type: 'student'; student: StudentView } | { type: 'group'; code: GroupCode };
type ChatMessage = { id: string; role: 'teacher' | 'assistant'; text: string; isPreview?: boolean; actions?: string[] };
type PendingAction = { original: string; enriched: string; preview: string };

function renderMessage(text: string): React.ReactNode {
  const renderInline = (line: string) => line.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : <React.Fragment key={index}>{part}</React.Fragment>
  );

  return text.split('\n').map((line, index) => (
    <React.Fragment key={index}>
      {index > 0 ? <br /> : null}
      {renderInline(line.replace(/^\s*[-*]\s+/, '• '))}
    </React.Fragment>
  ));
}

const MUTATION_WORDS = /(?:жоспар(?:ын|ды)?\s*(?:жаса|құр|өзгерт|жеңілдет|қайта)|тағайында|тапсырма\s*бер|ауыстыр|қайта\s*есепте|перенес|перерасч|назнач|созда[йт]|измени|облегчи|распредели)/i;

const COPY = {
  kk: {
    subtitle: 'Ұстаздарға арналған ішкі көмекші', context: 'Контекст', noContext: 'Барлық қолжетімді дерек', student: 'Шәкірт', group: 'Топ',
    placeholder: 'Сұрағыңызды қазақша немесе орысша жазыңыз…', send: 'Жіберу', thinking: 'ILM AI сұрауды өңдеп жатыр…',
    emptyTitle: 'ILM AI-дан не сұрауға болады?', examples: ['1-топта осы аптада тапсырмағандарды көрсет', 'Махамбеттің соңғы прогресін көрсет', '10 параны 1 жылға қайталау жоспарын жаса', 'Сен не істей аласың?'],
    previewTitle: 'Әрекетті растау', previewHint: 'Төмендегі өзгеріс әлі орындалған жоқ. Мәліметтерді тексеріп, содан кейін растаңыз.',
    confirm: 'Растау / Тағайындау', change: 'Өзгерту', cancel: 'Бас тарту', cancelled: 'Әрекеттен бас тартылды.',
    done: 'Әрекет орындалды', safeError: 'ILM AI қазір жауап бере алмады. Кейінірек қайталап көріңіз.', studentsError: 'Шәкірттер тізімі жүктелмеді.',
  },
  ru: {
    subtitle: 'Внутренний помощник для преподавателей', context: 'Контекст', noContext: 'Все доступные данные', student: 'Ученик', group: 'Группа',
    placeholder: 'Напишите вопрос на казахском или русском…', send: 'Отправить', thinking: 'ILM AI обрабатывает запрос…',
    emptyTitle: 'О чём можно спросить ILM AI?', examples: ['Покажи, кто в 1-й группе не сдал задания на этой неделе', 'Покажи последний прогресс Махамбета', 'Составь план повторения 10 пара на один год', 'Сен не істей аласың?'],
    previewTitle: 'Подтверждение действия', previewHint: 'Изменение ниже ещё не выполнено. Проверьте данные и затем подтвердите.',
    confirm: 'Растау / Тағайындау', change: 'Изменить', cancel: 'Отмена', cancelled: 'Действие отменено.',
    done: 'Действие выполнено', safeError: 'ILM AI сейчас не смог ответить. Попробуйте позже.', studentsError: 'Не удалось загрузить список учеников.',
  },
};

function contextPrefix(choice: ContextChoice): string {
  if (choice.type === 'student') return `Контекст запроса: ученик ${choice.student.fullName}, точный studentId=${choice.student.id}. `;
  if (choice.type === 'group') return `Контекст запроса: группа ${choice.code}. `;
  return '';
}

function safeError(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.status === 503) return fallback;
  if (error instanceof ApiError && error.status === 403) return 'Бұл бөлім тек белсенді ұстаздарға қолжетімді / Раздел доступен только активным преподавателям.';
  return fallback;
}

export const IlmAiScreen: React.FC<{ assignedGroups: GroupCode[] }> = ({ assignedGroups }) => {
  const { language } = useLanguage();
  const copy = COPY[language];
  const [students, setStudents] = useState<StudentView[]>([]);
  const [choice, setChoice] = useState<ContextChoice>({ type: 'none' });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [clarification, setClarification] = useState<PendingAction | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    studentApi.getStudentsList().then((data) => {
      if (active) setStudents(data.filter((student) => student.status === 'ACTIVE' && student.groupCode && assignedGroups.includes(student.groupCode)));
    }).catch((err) => {
      if (active && !isSessionOrAbortError(err)) setError(copy.studentsError);
    });
    return () => { active = false; };
  }, [assignedGroups, copy.studentsError]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [messages, loading, pending]);

  const addMessage = (message: Omit<ChatMessage, 'id'>) => {
    setMessages((current) => [...current, { ...message, id: crypto.randomUUID() }]);
  };

  const ask = async (visibleText: string, serverText: string, previewOnly: boolean, action?: PendingAction) => {
    setLoading(true); setError(null);
    addMessage({ role: 'teacher', text: visibleText });
    try {
      const response = await aiApi.chat(serverText, previewOnly);
      addMessage({ role: 'assistant', text: response.answer, isPreview: response.readyToConfirm, actions: response.actions });
      if (previewOnly && response.readyToConfirm) {
        setPending(action ?? { original: visibleText, enriched: contextPrefix(choice) + visibleText, preview: response.answer });
        setClarification(null);
      } else if (previewOnly) {
        setClarification(action ?? { original: visibleText, enriched: contextPrefix(choice) + visibleText, preview: response.answer });
      }
    } catch (err) {
      setError(safeError(err, copy.safeError));
    } finally { setLoading(false); }
  };

  const submit = async (text = draft) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setDraft(''); setPending(null);
    const previewInstruction = language === 'kk'
      ? 'Бұл тек алдын ала қарау. Ешбір өзгертетін tool қолданба және деректерді өзгертпе. Кімге, қандай мерзімге, не өзгеретінін және қанша тапсырма болатынын қысқа әрі нақты түсіндір. Нақты дерек жетпесе, тек қажетті сұрақты қой. '
      : 'Это только предварительный просмотр. Не вызывай изменяющие tools и не изменяй данные. Кратко и точно укажи, что изменится, для кого, на какой срок и сколько заданий получится. Если данных недостаточно, задай только необходимый вопрос. ';
    if (clarification) {
      const continued = {
        original: clarification.original + '\n' + trimmed,
        enriched: clarification.enriched + '\n' +
          (language === 'kk' ? 'Ұстаздың қосымша жауабы: ' : 'Дополнительный ответ преподавателя: ') + trimmed,
        preview: '',
      };
      setClarification(null);
      await ask(trimmed, previewInstruction + continued.enriched, true, continued);
      return;
    }
    const enriched = contextPrefix(choice) + trimmed;
    if (MUTATION_WORDS.test(trimmed)) {
      await ask(trimmed, previewInstruction + enriched, true);
    } else {
      await ask(trimmed, enriched, false);
    }
  };

  const confirm = async () => {
    if (!pending || loading) return;
    const action = pending;
    setPending(null);
    const instruction = language === 'kk' ? 'Ұстаз preview-ды растады. Келесі әрекетті қазір орында: ' : 'Преподаватель подтвердил preview. Выполни следующее действие сейчас: ';
    await ask(copy.confirm, instruction + action.enriched, false);
  };

  const change = () => {
    if (!pending) return;
    setDraft(pending.original); setPending(null);
    requestAnimationFrame(() => document.getElementById('ilm-ai-input')?.focus());
  };

  const cancel = () => { setPending(null); setClarification(null); addMessage({ role: 'assistant', text: copy.cancelled }); };

  return (
    <div className="ilm-ai-screen">
      <Header title="ILM AI" subtitle={copy.subtitle} />
      <div className="ilm-ai-layout screen-body">
        <aside className="ilm-ai-context card" aria-label={copy.context}>
          <label className="ilm-ai-context-title" htmlFor="ilm-ai-context">{copy.context}</label>
          <select id="ilm-ai-context" className="form-input" disabled={loading || Boolean(pending)} value={choice.type === 'none' ? 'none' : choice.type === 'group' ? `group:${choice.code}` : `student:${choice.student.id}`}
            onChange={(event) => {
              const value = event.target.value;
              if (value === 'none') setChoice({ type: 'none' });
              else if (value.startsWith('group:')) setChoice({ type: 'group', code: value.slice(6) as GroupCode });
              else {
                const student = students.find((item) => item.id === Number(value.slice(8)));
                if (student) setChoice({ type: 'student', student });
              }
            }}>
            <option value="none">{copy.noContext}</option>
            <optgroup label={copy.group}>{assignedGroups.map((code) => <option key={code} value={`group:${code}`}>{code.replace('_', ' ')}</option>)}</optgroup>
            <optgroup label={copy.student}>{students.map((student) => <option key={student.id} value={`student:${student.id}`}>{student.fullName}</option>)}</optgroup>
          </select>
          <p>{language === 'kk' ? 'Контекст AI-ға нақты шәкіртті немесе топты дұрыс табуға көмектеседі.' : 'Контекст помогает AI однозначно определить ученика или группу.'}</p>
        </aside>

        <section className="ilm-ai-chat" aria-label="ILM AI chat">
          <div className="ilm-ai-messages" aria-live="polite">
            {messages.length === 0 ? (
              <div className="ilm-ai-empty">
                <div className="ilm-ai-mark"><IconMessage size={24} /></div>
                <h2>{copy.emptyTitle}</h2>
                <div className="ilm-ai-examples">{copy.examples.map((example) => <button key={example} type="button" onClick={() => { setDraft(example); void submit(example); }}>{example}</button>)}</div>
              </div>
            ) : messages.map((message) => (
              <article key={message.id} className={`ilm-ai-message ${message.role}`}>
                <div className="ilm-ai-message-label">{message.role === 'teacher' ? (language === 'kk' ? 'Сіз' : 'Вы') : 'ILM AI'}</div>
                {message.isPreview ? <div className="ilm-ai-preview-label">{copy.previewTitle}</div> : null}
                <p>{renderMessage(message.text)}</p>
                {message.actions && message.actions.length > 0 ? <div className="ilm-ai-action-status"><IconCheck size={15} /> {copy.done}</div> : null}
              </article>
            ))}
            {loading ? <div className="ilm-ai-thinking"><span /><span /><span /> {copy.thinking}</div> : null}
            <div ref={endRef} />
          </div>

          {pending ? (
            <div className="ilm-ai-confirm card" role="region" aria-label={copy.previewTitle}>
              <div><strong>{copy.previewTitle}</strong><p>{copy.previewHint}</p></div>
              <div className="ilm-ai-confirm-actions">
                <button className="btn btn-primary" type="button" onClick={() => void confirm()} disabled={loading}><IconCheck size={17} />{copy.confirm}</button>
                <button className="btn btn-secondary" type="button" onClick={change} disabled={loading}><IconEdit size={17} />{copy.change}</button>
                <button className="btn btn-secondary" type="button" onClick={cancel} disabled={loading}><IconCross size={17} />{copy.cancel}</button>
              </div>
            </div>
          ) : null}

          {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
          <form className="ilm-ai-composer" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <textarea id="ilm-ai-input" className="form-input" value={draft} onChange={(event) => setDraft(event.target.value)}
              aria-label={copy.placeholder} placeholder={copy.placeholder} rows={2} maxLength={4000} disabled={loading || Boolean(pending)}
              onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void submit(); } }} />
            <button className="btn btn-primary" type="submit" disabled={loading || Boolean(pending) || !draft.trim()} aria-label={copy.send}><IconPaperPlane size={18} /><span>{copy.send}</span></button>
          </form>
          <div className="ilm-ai-safety-note">{language === 'kk' ? 'Нақты есеп пен деректерді өзгерту ILM backend арқылы қауіпсіз орындалады.' : 'Точные расчёты и изменения выполняются безопасно через ILM backend.'}</div>
        </section>
      </div>
    </div>
  );
};
