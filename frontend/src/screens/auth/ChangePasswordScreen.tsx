import React, { useState } from 'react';
import { authApi } from '../../api/auth';
import { useAuth } from '../../context/AuthContext';

export const ChangePasswordScreen: React.FC = () => {
  const { refreshUser, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await authApi.changePassword(currentPassword, newPassword); await refreshUser(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Қате'); }
    finally { setBusy(false); }
  };
  return <div className="app-container" style={{ padding: 24 }}>
    <h2>Құпиясөзді өзгерту</h2><p>Жұмысты бастау үшін уақытша құпиясөзді ауыстырыңыз.</p>
    <form onSubmit={submit}>
      <label className="form-label">Уақытша құпиясөз</label>
      <input className="form-input" type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
      <label className="form-label">Жаңа құпиясөз (кемінде 12 таңба)</label>
      <input className="form-input" type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
      {error && <p role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>Сақтау</button>
    </form><button className="btn btn-secondary" onClick={logout}>Шығу</button>
  </div>;
};
