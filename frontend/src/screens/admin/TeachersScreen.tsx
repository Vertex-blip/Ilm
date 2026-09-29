import React, { useEffect, useState } from 'react';
import { adminApi, type TeacherCredential } from '../../api/admin';
import { useLanguage } from '../../context/useLanguage';
import type { UserView } from '../../types/api';
import { groupLabel, type GroupCode } from '../../utils/groupLabels';

export const TeachersScreen: React.FC = () => {
  const { t, language } = useLanguage();
  const [teachers, setTeachers] = useState<UserView[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [credential, setCredential] = useState<TeacherCredential | null>(null);
  const [credentialCopied, setCredentialCopied] = useState(false);
  const [issuingId, setIssuingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [contactSaving, setContactSaving] = useState(false);
  const [groupCodes, setGroupCodes] = useState<GroupCode[]>([]);
  const [error, setError] = useState('');
  const reload = async () => setTeachers((await adminApi.users()).filter(u => u.role === 'TEACHER'));
  useEffect(() => { void Promise.resolve().then(reload).catch(e => setError(String(e))); }, []);
  const startEdit = async (teacher: UserView) => {
    try {
      const [groups, contact] = await Promise.all([adminApi.groups(teacher.id), adminApi.recoveryContact(teacher.id)]);
      setEditing(teacher.id); setUsername(teacher.email); setFullName(teacher.fullName); setCredential(null);
      setGroupCodes(groups.groupCodes);
      setRecoveryEmail(contact.email ?? ''); setRecoveryPhone(contact.phone ?? '');
    }
    catch (e) { setError(String(e)); }
  };
  const saveContact = async () => {
    if (!editing) return;
    setError(''); setContactSaving(true);
    try {
      await adminApi.setRecoveryContact(editing, {
        email: recoveryEmail.trim() || null,
        phone: recoveryPhone.trim() || null,
      });
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setContactSaving(false); }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setSaving(true);
    try {
      if (editing) await adminApi.edit(editing, { username, fullName, groupCodes });
      else {
        const created = await adminApi.create({ username, fullName, groupCodes });
        setCredential(created); setCredentialCopied(false);
      }
      setEditing(null); setUsername(''); setFullName(''); setGroupCodes([]); await reload();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSaving(false); }
  };
  const toggleGroup = (code: GroupCode) => setGroupCodes(groupCodes.includes(code) ? groupCodes.filter(c => c !== code) : [...groupCodes, code]);
  const issuePassword = async (teacher: UserView) => {
    const confirm = language === 'ru'
      ? `Выдать новый одноразовый пароль для ${teacher.fullName}? Старый пароль перестанет работать.`
      : `${teacher.fullName} ұстазына жаңа бір реттік пароль берілсін бе? Бұрынғы пароль жарамсыз болады.`;
    if (!window.confirm(confirm)) return;
    setError(''); setIssuingId(teacher.id); setCredential(null);
    try {
      setCredential(await adminApi.issueTemporaryPassword(teacher.id)); setCredentialCopied(false);
      await reload();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setIssuingId(null); }
  };
  const copyCredential = async () => {
    if (!credential) return;
    try { await navigator.clipboard.writeText(credential.temporaryPassword); setCredentialCopied(true); }
    catch { setError(language === 'ru' ? 'Не удалось скопировать пароль. Выделите и скопируйте его вручную.' : 'Парольді көшіру мүмкін болмады. Оны белгілеп, қолмен көшіріңіз.'); }
  };
  return <div style={{ padding: 16 }}><h2>{t.teachersTitle}</h2>
    {error && <p role="alert">{error}</p>}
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
      <label>Username<input className="form-input" value={username} onChange={e => setUsername(e.target.value)} required /></label>
      <label>{t.fioLabel}<input className="form-input" value={fullName} onChange={e => setFullName(e.target.value)} required /></label>
      {(['GROUP_1', 'GROUP_2'] as GroupCode[]).map(code => <label key={code}><input type="checkbox" checked={groupCodes.includes(code)} onChange={() => toggleGroup(code)} /> {groupLabel(code)}</label>)}
      {!editing && <p>{language === 'ru' ? 'Одноразовый пароль создастся после сохранения и отобразится один раз.' : 'Бір реттік пароль сақтағаннан кейін жасалып, бір рет көрсетіледі.'}</p>}
      <button className="btn btn-primary" disabled={saving}>{saving ? t.loading : t.save}</button>
      {editing && <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12, display: 'grid', gap: 10 }}>
        <strong>{language === 'ru' ? 'Контакты для восстановления' : 'Қалпына келтіру контактілері'}</strong>
        <label>E-mail<input className="form-input" type="email" value={recoveryEmail}
          onChange={e => setRecoveryEmail(e.target.value)} autoComplete="off" /></label>
        <label>{language === 'ru' ? 'Телефон в формате +7700...' : 'Телефон +7700... форматында'}
          <input className="form-input" type="tel" value={recoveryPhone}
            onChange={e => setRecoveryPhone(e.target.value)} pattern="\+[1-9][0-9]{7,14}" autoComplete="off" /></label>
        <button type="button" className="btn btn-secondary" disabled={contactSaving} onClick={() => { void saveContact(); }}>
          {language === 'ru' ? 'Сохранить контакты' : 'Контактілерді сақтау'}
        </button>
      </div>}
      {editing && <button type="button" className="btn btn-secondary" onClick={() => { setEditing(null); setUsername(''); setFullName(''); setGroupCodes([]); }}>{t.cancelEdit}</button>}
    </form>
    {teachers.map(teacher => <div key={teacher.id} className="card" style={{ padding: 16, marginTop: 12 }}>
      <strong>{teacher.fullName}</strong><div>{teacher.email} · {teacher.status}</div>
      <button className="btn btn-secondary" onClick={() => startEdit(teacher)}>{t.edit}</button>{' '}
      <button className="btn btn-secondary" disabled={issuingId !== null || teacher.status === 'BLOCKED'} onClick={() => void issuePassword(teacher)}>{issuingId === teacher.id ? t.loading : language === 'ru' ? 'Выдать одноразовый пароль' : 'Бір реттік пароль беру'}</button>{' '}
      <button className="btn btn-secondary" onClick={async () => { try { await adminApi.status(teacher.id, teacher.status === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED'); await reload(); } catch (e) { setError(String(e)); } }}>{teacher.status === 'BLOCKED' ? t.activateBtn : t.blockBtn}</button>
    </div>)}
  </div>;
};
