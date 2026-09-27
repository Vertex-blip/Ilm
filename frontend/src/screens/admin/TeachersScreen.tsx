import React, { useEffect, useState } from 'react';
import { adminApi, type GroupCode } from '../../api/admin';
import { useLanguage } from '../../context/useLanguage';
import type { UserView } from '../../types/api';

export const TeachersScreen: React.FC = () => {
  const { t } = useLanguage();
  const [teachers, setTeachers] = useState<UserView[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [groupCodes, setGroupCodes] = useState<GroupCode[]>([]);
  const [error, setError] = useState('');
  const reload = async () => setTeachers((await adminApi.users()).filter(u => u.role === 'TEACHER'));
  useEffect(() => { void Promise.resolve().then(reload).catch(e => setError(String(e))); }, []);
  const startEdit = async (teacher: UserView) => {
    try { const groups = await adminApi.groups(teacher.id); setEditing(teacher.id); setUsername(teacher.email); setFullName(teacher.fullName); setGroupCodes(groups.groupCodes); setTemporaryPassword(''); }
    catch (e) { setError(String(e)); }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    try {
      if (editing) await adminApi.edit(editing, { username, fullName, groupCodes });
      else await adminApi.create({ username, fullName, temporaryPassword, groupCodes });
      setEditing(null); setUsername(''); setFullName(''); setTemporaryPassword(''); setGroupCodes([]); await reload();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };
  const toggleGroup = (code: GroupCode) => setGroupCodes(groupCodes.includes(code) ? groupCodes.filter(c => c !== code) : [...groupCodes, code]);
  return <div style={{ padding: 16 }}><h2>{t.teachersTitle}</h2>
    {error && <p role="alert">{error}</p>}
    <form onSubmit={submit} className="card" style={{ padding: 16, display: 'grid', gap: 10 }}>
      <h3>{editing ? t.editTeacher : t.addTeacher}</h3>
      <label>Username<input className="form-input" value={username} onChange={e => setUsername(e.target.value)} required /></label>
      <label>{t.fioLabel}<input className="form-input" value={fullName} onChange={e => setFullName(e.target.value)} required /></label>
      {!editing && <label>{t.tempPasswordLabel}<input className="form-input" type="password" minLength={12} value={temporaryPassword} onChange={e => setTemporaryPassword(e.target.value)} required /></label>}
      {(['GROUP_1', 'GROUP_2'] as GroupCode[]).map(code => <label key={code}><input type="checkbox" checked={groupCodes.includes(code)} onChange={() => toggleGroup(code)} /> {code}</label>)}
      <button className="btn btn-primary">{t.save}</button>
      {editing && <button type="button" className="btn btn-secondary" onClick={() => { setEditing(null); setUsername(''); setFullName(''); setGroupCodes([]); }}>{t.cancelEdit}</button>}
    </form>
    {teachers.map(teacher => <div key={teacher.id} className="card" style={{ padding: 16, marginTop: 12 }}>
      <strong>{teacher.fullName}</strong><div>{teacher.email} · {teacher.status}</div>
      <button className="btn btn-secondary" onClick={() => startEdit(teacher)}>{t.edit}</button>{' '}
      <button className="btn btn-secondary" onClick={async () => { try { await adminApi.status(teacher.id, teacher.status === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED'); await reload(); } catch (e) { setError(String(e)); } }}>{teacher.status === 'BLOCKED' ? t.activateBtn : t.blockBtn}</button>
    </div>)}
  </div>;
};
