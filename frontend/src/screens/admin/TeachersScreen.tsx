import React, { useEffect, useRef, useState } from 'react';
import { adminApi, type TeacherCredential } from '../../api/admin';
import { ApiError } from '../../api/client';
import { useLanguage } from '../../context/useLanguage';
import type { UserView } from '../../types/api';
import { groupLabel, type GroupCode } from '../../utils/groupLabels';

type TeacherAction = { kind: 'edit' | 'save' | 'contact' | 'password' | 'status' | 'delete'; teacherId?: number };

export const TeachersScreen: React.FC = () => {
  const { t, language } = useLanguage();
  const [teachers, setTeachers] = useState<UserView[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [credential, setCredential] = useState<TeacherCredential | null>(null);
  const [credentialCopied, setCredentialCopied] = useState(false);
  const [pendingAction, setPendingAction] = useState<TeacherAction | null>(null);
  const actionLocked = useRef(false);
  const listVersion = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [groupCodes, setGroupCodes] = useState<GroupCode[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const busy = pendingAction !== null;
  const saving = pendingAction?.kind === 'save';
  const issuingId = pendingAction?.kind === 'password' ? pendingAction.teacherId : null;
  const beginAction = (action: TeacherAction) => {
    if (actionLocked.current) return false;
    actionLocked.current = true;
    setPendingAction(action);
    return true;
  };
  const endAction = () => { actionLocked.current = false; setPendingAction(null); };
  const reload = async () => {
    const version = ++listVersion.current;
    const loaded = (await adminApi.users()).filter(u => u.role === 'TEACHER');
    if (version === listVersion.current) setTeachers(loaded);
    return loaded;
  };
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(reload).catch(e => { if (active) setError(String(e)); });
    return () => { active = false; listVersion.current += 1; };
  }, []);
  const resetEditor = () => {
    setEditing(null); setUsername(''); setFullName(''); setGroupCodes([]);
    setRecoveryEmail(''); setRecoveryPhone('');
  };
  const startEdit = async (teacher: UserView) => {
    if (!beginAction({ kind: 'edit', teacherId: teacher.id })) return;
    setError(''); setNotice('');
    try {
      const [groups, contact] = await Promise.all([adminApi.groups(teacher.id), adminApi.recoveryContact(teacher.id)]);
      setEditing(teacher.id); setUsername(teacher.email); setFullName(teacher.fullName); setCredential(null);
      setGroupCodes(groups.groupCodes);
      setRecoveryEmail(contact.email ?? ''); setRecoveryPhone(contact.phone ?? '');
    }
    catch (e) { setError(String(e)); }
    finally { endAction(); }
  };
  const saveContact = async () => {
    if (!editing || !beginAction({ kind: 'contact', teacherId: editing })) return;
    setError(''); setNotice('');
    try {
      await adminApi.setRecoveryContact(editing, {
        email: recoveryEmail.trim() || null,
        phone: recoveryPhone.trim() || null,
      });
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { endAction(); }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!beginAction({ kind: 'save', teacherId: editing ?? undefined })) return;
    setError(''); setNotice('');
    try {
      if (editing) await adminApi.edit(editing, { username, fullName, groupCodes });
      else {
        const created = await adminApi.create({ username, fullName, groupCodes });
        setCredential(created); setCredentialCopied(false);
      }
      resetEditor(); await reload();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { endAction(); }
  };
  const toggleGroup = (code: GroupCode) => setGroupCodes(groupCodes.includes(code) ? groupCodes.filter(c => c !== code) : [...groupCodes, code]);
  const issuePassword = async (teacher: UserView) => {
    if (actionLocked.current) return;
    const confirm = language === 'ru'
      ? `Выдать новый одноразовый пароль для ${teacher.fullName}? Старый пароль перестанет работать.`
      : `${teacher.fullName} ұстазына жаңа бір реттік пароль берілсін бе? Бұрынғы пароль жарамсыз болады.`;
    if (!window.confirm(confirm) || !beginAction({ kind: 'password', teacherId: teacher.id })) return;
    setError(''); setNotice(''); setCredential(null);
    try {
      setCredential(await adminApi.issueTemporaryPassword(teacher.id)); setCredentialCopied(false);
      await reload();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { endAction(); }
  };
  const changeStatus = async (teacher: UserView) => {
    if (!beginAction({ kind: 'status', teacherId: teacher.id })) return;
    setError(''); setNotice('');
    try { await adminApi.status(teacher.id, teacher.status === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED'); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { endAction(); }
  };
  const forgetDeletedTeacher = (id: number) => {
    listVersion.current += 1;
    setTeachers(current => current.filter(teacher => teacher.id !== id));
    if (editing === id) resetEditor();
    if (credential?.id === id) { setCredential(null); setCredentialCopied(false); }
    headingRef.current?.focus();
  };
  const deleteTeacher = async (teacher: UserView) => {
    if (actionLocked.current) return;
    const confirmation = language === 'ru'
      ? `Удалить аккаунт преподавателя ${teacher.fullName} (${teacher.email}) навсегда? Это действие нельзя отменить. Аккаунты учеников, их учебные записи и прогресс сохранятся.`
      : `${teacher.fullName} (${teacher.email}) ұстазының аккаунтын біржола өшіресіз бе? Бұл әрекетті қайтару мүмкін емес. Шәкірттердің аккаунттары, оқу жазбалары мен үлгерімі сақталады.`;
    if (!window.confirm(confirmation) || !beginAction({ kind: 'delete', teacherId: teacher.id })) return;
    setError(''); setNotice('');
    try {
      await adminApi.deleteTeacher(teacher.id);
      forgetDeletedTeacher(teacher.id);
      setNotice(language === 'ru' ? `Аккаунт ${teacher.fullName} удалён. Учебные данные сохранены.` : `${teacher.fullName} аккаунты өшірілді. Оқу деректері сақталды.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      // A disconnected response may still mean deletion committed. Reconcile without replaying it.
      if (e instanceof ApiError && (e.status === 0 || e.status === 404)) {
        try {
          const current = await reload();
          if (!current.some(item => item.id === teacher.id)) forgetDeletedTeacher(teacher.id);
        } catch { /* Keep the original error; the account remains visible until its state is known. */ }
      }
    } finally { endAction(); }
  };
  const copyCredential = async () => {
    if (!credential) return;
    try { await navigator.clipboard.writeText(credential.temporaryPassword); setCredentialCopied(true); }
    catch { setError(language === 'ru' ? 'Не удалось скопировать пароль. Выделите и скопируйте его вручную.' : 'Парольді көшіру мүмкін болмады. Оны белгілеп, қолмен көшіріңіз.'); }
  };
  return <div style={{ padding: 16 }}><h2 ref={headingRef} tabIndex={-1}>{t.teachersTitle}</h2>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status" aria-live="polite">{notice}</p>}
    {credential && <section className="card" role="status" aria-live="polite" style={{ padding: 16, margin: '12px 0', display: 'grid', gap: 8, borderColor: 'var(--color-primary)' }}>
      <strong>{language === 'ru' ? 'Одноразовый пароль создан' : 'Бір реттік пароль жасалды'}</strong>
      <span>{credential.fullName} · {credential.email}</span>
      <p>{language === 'ru' ? 'Покажите пароль преподавателю. После первого входа система попросит его заменить.' : 'Парольді ұстазға беріңіз. Алғаш кіргенде жүйе оны өзгертуді сұрайды.'}</p>
      <code style={{ padding: 12, borderRadius: 8, background: 'var(--color-surface-subtle)', userSelect: 'text', overflowWrap: 'anywhere', fontSize: 16 }}>{credential.temporaryPassword}</code>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" type="button" onClick={() => void copyCredential()}>{credentialCopied ? (language === 'ru' ? 'Скопировано' : 'Көшірілді') : (language === 'ru' ? 'Скопировать пароль' : 'Парольді көшіру')}</button>
        <button className="btn btn-secondary" type="button" onClick={() => setCredential(null)}>{language === 'ru' ? 'Закрыть' : 'Жабу'}</button>
      </div>
    </section>}
    <form onSubmit={submit} className="card" style={{ padding: 16, display: 'grid', gap: 10 }}>
      <h3>{editing ? t.editTeacher : t.addTeacher}</h3>
      <label>Username<input className="form-input" value={username} onChange={e => setUsername(e.target.value)} required disabled={busy} /></label>
      <label>{t.fioLabel}<input className="form-input" value={fullName} onChange={e => setFullName(e.target.value)} required disabled={busy} /></label>
      {(['GROUP_1', 'GROUP_2'] as GroupCode[]).map(code => <label key={code}><input type="checkbox" checked={groupCodes.includes(code)} onChange={() => toggleGroup(code)} disabled={busy} /> {groupLabel(code)}</label>)}
      {!editing && <p>{language === 'ru' ? 'Одноразовый пароль создастся после сохранения и отобразится один раз.' : 'Бір реттік пароль сақтағаннан кейін жасалып, бір рет көрсетіледі.'}</p>}
      <button className="btn btn-primary" disabled={busy}>{saving ? t.loading : t.save}</button>
      {editing && <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12, display: 'grid', gap: 10 }}>
        <strong>{language === 'ru' ? 'Контакты для восстановления' : 'Қалпына келтіру контактілері'}</strong>
        <label>E-mail<input className="form-input" type="email" value={recoveryEmail} disabled={busy}
          onChange={e => setRecoveryEmail(e.target.value)} autoComplete="off" /></label>
        <label>{language === 'ru' ? 'Телефон в формате +7700...' : 'Телефон +7700... форматында'}
          <input className="form-input" type="tel" value={recoveryPhone} disabled={busy}
            onChange={e => setRecoveryPhone(e.target.value)} pattern="\+[1-9][0-9]{7,14}" autoComplete="off" /></label>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { void saveContact(); }}>
          {language === 'ru' ? 'Сохранить контакты' : 'Контактілерді сақтау'}
        </button>
      </div>}
      {editing && <button type="button" className="btn btn-secondary" disabled={busy} onClick={resetEditor}>{t.cancelEdit}</button>}
    </form>
    {teachers.map(teacher => <div key={teacher.id} className="card" style={{ padding: 16, marginTop: 12 }}>
      <strong>{teacher.fullName}</strong><div>{teacher.email} · {teacher.status}</div>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void startEdit(teacher)}>{t.edit}</button>{' '}
      <button type="button" className="btn btn-secondary" disabled={busy || teacher.status === 'BLOCKED'} onClick={() => void issuePassword(teacher)}>{issuingId === teacher.id ? t.loading : language === 'ru' ? 'Выдать одноразовый пароль' : 'Бір реттік пароль беру'}</button>{' '}
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void changeStatus(teacher)}>{teacher.status === 'BLOCKED' ? t.activateBtn : t.blockBtn}</button>{' '}
      <button type="button" className="btn btn-danger" disabled={busy}
        aria-label={language === 'ru' ? `Удалить аккаунт ${teacher.fullName} навсегда` : `${teacher.fullName} аккаунтын біржола өшіру`}
        aria-busy={pendingAction?.kind === 'delete' && pendingAction.teacherId === teacher.id}
        onClick={() => void deleteTeacher(teacher)}>
        {pendingAction?.kind === 'delete' && pendingAction.teacherId === teacher.id ? t.loading : language === 'ru' ? 'Удалить навсегда' : 'Біржола өшіру'}
      </button>
    </div>)}
  </div>;
};
