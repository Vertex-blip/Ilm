import React, { useState } from 'react';
import { authApi } from '../../api/auth';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export const ChangePasswordScreen: React.FC = () => {
  const { refreshUser, logout } = useAuth();
  const { t } = useLanguage();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await authApi.changePassword(currentPassword, newPassword); await refreshUser(); }
    catch (e) { setError(e instanceof Error ? e.message : t.errorGeneric); }
    finally { setBusy(false); }
  };
  return <div className="app-container" style={{ padding: 24 }}>
    <h2>{t.changePasswordTitle}</h2><p>{t.changePasswordDesc}</p>
    <form onSubmit={submit}>
      <label className="form-label">{t.currentPasswordLabel}</label>
      <input className="form-input" type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
      <label className="form-label">{t.newPasswordLabel}</label>
      <input className="form-input" type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
      {error && <p role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{t.save}</button>
    </form><button className="btn btn-secondary" onClick={() => { void logout().catch(() => {}); }}>{t.exitButton}</button>
  </div>;
};
