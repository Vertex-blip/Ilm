import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/useAuth';
import { useLanguage } from '../../context/useLanguage';
import { Header } from '../../components/common/Header';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { IconGlobe, IconLogout } from '../../components/common/Icons';
import { authApi } from '../../api/auth';
import { profileApi, type TeacherProfile } from '../../api/profile';
import '../../styles/profile.css';

interface ProfileScreenProps {
  onOpenGroup?: (code: 'GROUP_1' | 'GROUP_2') => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onOpenGroup }) => {
  const { user, logout, refreshUser } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const kk = language === 'kk';
  const teacher = user?.role === 'TEACHER';
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(teacher);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState<'avatar' | 'password' | 'logout' | null>(null);
  const submitting = useRef(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    if (!teacher) return;
    let active = true;
    profileApi.get().then(data => { if (active) setProfile(data); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : t.errorGeneric); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, teacher, t.errorGeneric]);

  const run = async (action: 'avatar' | 'password' | 'logout', operation: () => Promise<void>) => {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(action); setError(''); setSuccess('');
    try { await operation(); }
    catch (e) { setError(e instanceof Error ? e.message : t.errorGeneric); }
    finally { submitting.current = false; setBusy(null); }
  };

  const upload = (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError(kk ? 'JPG немесе PNG таңдаңыз. Ең үлкен өлшемі — 2 МБ.' : 'Выберите JPG или PNG размером до 2 МБ.');
      return;
    }
    void run('avatar', async () => {
      setProfile(await profileApi.uploadAvatar(file));
      setSuccess(kk ? 'Фото жаңартылды.' : 'Фото обновлено.');
    });
  };

  const changePassword = (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmation) { setError(t.validationPasswordMatch); return; }
    void run('password', async () => {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword(''); setNewPassword(''); setConfirmation(''); setPasswordOpen(false);
      await refreshUser();
      setSuccess(kk ? 'Құпия сөз өзгертілді.' : 'Пароль изменён.');
    });
  };

  if (!user) return null;
  const name = profile?.fullName ?? user.fullName;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]).join('').toUpperCase();
  const role = user.role === 'TEACHER' ? t.roleTeacher : user.role === 'ADMIN' ? t.roleAdmin : t.roleStudent;

  return <div>
    <Header title={t.profile} />
    <div className="screen-body profile-content">
      {error && <ErrorBanner message={error} onDismiss={() => setError('')} />}
      {success && <p className="profile-feedback" role="status">{success}</p>}
      <section className="card profile-section">
        <div className="profile-identity">
          <div className="profile-avatar">
            {profile?.avatarUrl ? <img src={profile.avatarUrl} alt={name} width={80} height={80} /> : initials}
          </div>
          <div className="profile-heading"><h2>{name}</h2><p>{role}</p>
            {profile && <p>{profile.studentCount} {kk ? 'шәкірт' : 'учеников'}</p>}
          </div>
        </div>
        {teacher && <div className="profile-photo-actions">
          <input ref={photoInput} type="file" accept="image/jpeg,image/png" hidden onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          <button className="btn btn-secondary" disabled={!!busy || loading} onClick={() => photoInput.current?.click()}>{busy === 'avatar' ? t.loading : kk ? 'Фотоны өзгерту' : 'Изменить фото'}</button>
          {profile?.avatarUrl && <button className="btn btn-secondary" disabled={!!busy} onClick={() => void run('avatar', async () => {
            setProfile(await profileApi.deleteAvatar()); setSuccess(kk ? 'Фото өшірілді.' : 'Фото удалено.');
          })}>{kk ? 'Фотоны өшіру' : 'Удалить фото'}</button>}
          <span>JPG, PNG · {kk ? '2 МБ дейін' : 'до 2 МБ'}</span>
        </div>}
      </section>

      {loading ? <LoadingSpinner message={t.loading} /> : <>
        <section className="card profile-section">
          <h3>{kk ? 'Менің деректерім' : 'Мои данные'}</h3>
          <dl className="profile-details">
            <div><dt>{t.fullName}</dt><dd>{name}</dd></div>
            <div><dt>{kk ? 'Пайдаланушы аты' : 'Имя пользователя'}</dt><dd>{profile?.username ?? user.email}</dd></div>
            {profile?.email && <div><dt>Email</dt><dd>{profile.email}</dd></div>}
            {profile?.phone && <div><dt>Телефон</dt><dd>{profile.phone}</dd></div>}
          </dl>
        </section>
        {profile && <section className="card profile-section">
          <h3>{t.myGroups}</h3>
          {profile.groups.length === 0 ? <p className="profile-muted">{kk ? 'Топтар әлі тағайындалмаған.' : 'Группы пока не назначены.'}</p> : <div className="profile-groups">
            {profile.groups.map(code => <button className="btn btn-secondary" key={code} disabled={!onOpenGroup || (code !== 'GROUP_1' && code !== 'GROUP_2')} onClick={() => {
              if (code === 'GROUP_1' || code === 'GROUP_2') onOpenGroup?.(code);
            }}>{code === 'GROUP_1' ? (kk ? '1-топ' : 'Группа 1') : code === 'GROUP_2' ? (kk ? '2-топ' : 'Группа 2') : code}</button>)}
          </div>}
        </section>}
      </>}

      <section className="card profile-section">
        <div className="profile-language"><span><IconGlobe size={18} />{t.languageLabel}</span>
          <div>{(['kk', 'ru'] as const).map(lang => <button key={lang} className={`btn ${language === lang ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={language === lang} onClick={() => setLanguage(lang)}>{lang === 'kk' ? 'Қазақша' : 'Русский'}</button>)}</div>
        </div>
      </section>

      <section className="card profile-section">
        <button className="btn btn-secondary" aria-expanded={passwordOpen} disabled={!!busy} onClick={() => { setPasswordOpen(v => !v); setCurrentPassword(''); setNewPassword(''); setConfirmation(''); }}>{t.changePasswordTitle}</button>
        {passwordOpen && <form onSubmit={changePassword} className="profile-password-form">
          <div className="form-group"><label className="form-label" htmlFor="profile-current-password">{t.currentPasswordLabel}</label><input id="profile-current-password" className="form-input" type="password" autoComplete="current-password" required disabled={!!busy} value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} /></div>
          <div className="form-group"><label className="form-label" htmlFor="profile-new-password">{t.newPasswordLabel}</label><input id="profile-new-password" className="form-input" type="password" autoComplete="new-password" minLength={12} maxLength={128} required disabled={!!busy} value={newPassword} onChange={e => setNewPassword(e.target.value)} /><p className="form-hint">{kk ? 'Кемінде 12 таңба.' : 'Не менее 12 символов.'}</p></div>
          <div className="form-group"><label className="form-label" htmlFor="profile-confirm-password">{t.confirmPassword}</label><input id="profile-confirm-password" className="form-input" type="password" autoComplete="new-password" required disabled={!!busy} value={confirmation} onChange={e => setConfirmation(e.target.value)} /></div>
          <button className="btn btn-primary" disabled={!!busy}>{busy === 'password' ? t.loading : t.save}</button>
        </form>}
      </section>
      <button className="btn btn-secondary profile-logout" disabled={!!busy} onClick={() => void run('logout', logout)}><IconLogout size={18} />{busy === 'logout' ? t.loading : t.logoutButton}</button>
    </div>
  </div>;
};
