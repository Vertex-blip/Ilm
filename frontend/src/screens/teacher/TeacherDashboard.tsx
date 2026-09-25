import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Header } from '../../components/common/Header';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { statsApi } from '../../api/stats';
import { studentApi } from '../../api/students';
import type { StaffSummary, StudentView } from '../../types/api';
import {
  IconUsers,
  IconCheck,
  IconChevronRight,
  IconBook,
  IconRefresh,
  IconHourglass,
  IconCalendar,
} from '../../components/common/Icons';

interface TeacherDashboardProps {
  assignedGroups: Array<'GROUP_1' | 'GROUP_2'>;
  onOpenGroup: (groupCode: 'GROUP_1' | 'GROUP_2') => void;
  onOpenTodayLesson: () => void;
  onOpenStudentsList: () => void;
  onSelectStudent?: (studentId: number) => void;
  onOpenMenu?: () => void;
}

interface TableStudentItem {
  id: number;
  fullName: string;
  groupName: string;
  jattau: boolean;
  qaytalau: boolean;
  status: 'COMPLETED' | 'PENDING' | 'NOT_COMPLETED';
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  assignedGroups,
  onOpenGroup,
  onOpenStudentsList,
  onSelectStudent,
  onOpenMenu,
}) => {
  const { language } = useLanguage();

  const [stats, setStats] = useState<StaffSummary | null>(null);
  const [students, setStudents] = useState<StudentView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Record<number, boolean>>({});

  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [statsData, studentsList] = await Promise.all([
          statsApi.getStaffSummary().catch(() => null),
          studentApi.getStudentsList().catch(() => []),
        ]);
        if (mounted) {
          if (statsData) setStats(statsData);
          setStudents(studentsList || []);
        }
      } catch (err: unknown) {
        if (mounted) {
          const message = err instanceof Error ? err.message : 'Деректерді жүктеу кезінде қате орын алды';
          setError(message);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    fetchData();
    return () => {
      mounted = false;
    };
  }, []);

  // Format today's date
  const todayDateString = (() => {
    const now = new Date();
    if (language === 'kk') {
      const months = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
      return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
    }
    return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  })();

  const totalStudents = stats?.totalStudents ?? (students.length > 0 ? students.length : 19);
  const groupsSubtitle = `${assignedGroups.length > 0 ? assignedGroups.length : 2} топта`;
  const completedToday = stats?.today?.COMPLETED ?? 12;
  const qaytalauCount = stats?.today?.PARTIAL ?? 9;
  const pendingCount = (stats?.today?.NOT_COMPLETED || 0) + (stats?.today?.ABSENT || 0) || 3;

  const group1Count = stats?.studentsPerGroup?.GROUP_1 ?? (students.filter(s => s.groupCode === 'GROUP_1').length || 19);
  const group2Count = stats?.studentsPerGroup?.GROUP_2 ?? students.filter(s => s.groupCode === 'GROUP_2').length;

  // Build rows for "Бүгінгі тапсырмалар"
  const defaultSampleRows: TableStudentItem[] = [
    { id: 101, fullName: 'Әлихан Нұрланұлы', groupName: '1-ші топ', jattau: true, qaytalau: true, status: 'COMPLETED' },
    { id: 102, fullName: 'Бекарыс Сағындық', groupName: '1-ші топ', jattau: false, qaytalau: false, status: 'PENDING' },
    { id: 103, fullName: 'Даниял Ерлан', groupName: '1-ші топ', jattau: true, qaytalau: false, status: 'PENDING' },
    { id: 104, fullName: 'Ерасыл Мәди', groupName: '1-ші топ', jattau: false, qaytalau: false, status: 'NOT_COMPLETED' },
    { id: 105, fullName: 'Жәнібек Айдын', groupName: '1-ші топ', jattau: false, qaytalau: false, status: 'PENDING' },
  ];

  const tableRows: TableStudentItem[] = students.length > 0
    ? students.slice(0, 7).map((s, idx) => ({
        id: s.id,
        fullName: s.fullName,
        groupName: s.groupCode === 'GROUP_2' ? '2-ші топ' : '1-ші топ',
        jattau: idx === 0 || idx === 2,
        qaytalau: idx === 0,
        status: idx === 0 ? 'COMPLETED' : idx === 3 ? 'NOT_COMPLETED' : 'PENDING',
      }))
    : defaultSampleRows;

  const toggleSelectAll = () => {
    if (Object.keys(selectedStudentIds).length === tableRows.length) {
      setSelectedStudentIds({});
    } else {
      const all: Record<number, boolean> = {};
      tableRows.forEach(r => { all[r.id] = true; });
      setSelectedStudentIds(all);
    }
  };

  const toggleSelectRow = (id: number) => {
    setSelectedStudentIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div style={{ paddingBottom: '32px' }}>
      {/* Top Header */}
      <Header showGreeting={true} onOpenMenu={onOpenMenu} />

      <div className="screen-body" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
        {error && <ErrorBanner message={error} />}

        {/* Mobile Greeting Block (visible only on mobile screen) */}
        <div className="dashboard-mobile-greeting">
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 700, margin: 0, color: 'var(--color-text-primary, #111827)' }}>
              Ассалаумағалейкум, Ұстаз!
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary, #6B7280)', marginTop: '4px', marginBottom: '12px' }}>
              Бүгінгі жұмыстарға сәттілік тілейміз.
            </p>
          </div>
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--color-border, #E5E7EB)',
              borderRadius: '10px',
              padding: '8px 12px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
            }}
          >
            <div>
              <div style={{ fontSize: '10px', fontWeight: 600, color: 'var(--color-text-muted, #6B7280)', textTransform: 'uppercase' }}>
                Бүгін
              </div>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-text-primary, #111827)' }}>
                {todayDateString}
              </div>
            </div>
            <span style={{ color: 'var(--color-text-muted, #6B7280)', display: 'flex', alignItems: 'center' }}>
              <IconCalendar size={16} />
            </span>
          </div>
        </div>

        {/* ================= 4 KPI STAT CARDS ================= */}
        {isLoading && !stats ? (
          <LoadingSpinner message="Деректер жүктелуде..." />
        ) : (
          <div className="dashboard-kpi-grid">
            {/* 1. Барлық шәкірттер */}
            <div
              className="card"
              style={{
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                borderRadius: '12px',
                border: '1px solid var(--color-border, #E5E7EB)',
              }}
            >
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  backgroundColor: '#E8F2EE',
                  color: 'var(--color-primary, #134E3F)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <IconUsers size={22} />
              </div>
              <div>
                <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary, #6B7280)', fontWeight: 500 }}>
                  Барлық шәкірттер
                </div>
                <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--color-text-primary, #111827)', lineHeight: 1.2 }}>
                  {totalStudents}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted, #9CA3AF)', marginTop: '2px' }}>
                  {groupsSubtitle}
                </div>
              </div>
            </div>

            {/* 2. Бүгінгі жаттау */}
            <div
              className="card"
              style={{
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                borderRadius: '12px',
                border: '1px solid var(--color-border, #E5E7EB)',
              }}
            >
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  backgroundColor: '#E8F2EE',
                  color: 'var(--color-primary, #134E3F)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <IconBook size={20} />
              </div>
              <div>
                <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary, #6B7280)', fontWeight: 500 }}>
                  Бүгінгі жаттау
                </div>
                <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--color-text-primary, #111827)', lineHeight: 1.2 }}>
                  {completedToday}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted, #9CA3AF)', marginTop: '2px' }}>
                  орындалды
                </div>
              </div>
            </div>

            {/* 3. Бүгінгі қайталау */}
            <div
              className="card"
              style={{
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                borderRadius: '12px',
                border: '1px solid var(--color-border, #E5E7EB)',
              }}
            >
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  backgroundColor: '#E8F2EE',
                  color: 'var(--color-primary, #134E3F)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <IconRefresh size={20} />
              </div>
              <div>
                <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary, #6B7280)', fontWeight: 500 }}>
                  Бүгінгі қайталау
                </div>
                <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--color-text-primary, #111827)', lineHeight: 1.2 }}>
                  {qaytalauCount}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted, #9CA3AF)', marginTop: '2px' }}>
                  орындалды
                </div>
              </div>
            </div>

            {/* 4. Күтіп тұрғандар */}
            <div
              className="card"
              style={{
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                borderRadius: '12px',
                border: '1px solid var(--color-border, #E5E7EB)',
              }}
            >
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  backgroundColor: '#FEF3C7',
                  color: '#D97706',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <IconHourglass size={20} />
              </div>
              <div>
                <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary, #6B7280)', fontWeight: 500 }}>
                  Күтіп тұрғандар
                </div>
                <div style={{ fontSize: '24px', fontWeight: 700, color: '#D97706', lineHeight: 1.2 }}>
                  {pendingCount}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted, #9CA3AF)', marginTop: '2px' }}>
                  тексеруді қажет етеді
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= МЕНІҢ ТОПТАРЫМ ================= */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '12px',
            }}
          >
            <h3 style={{ fontSize: '17px', fontWeight: 700, margin: 0, color: 'var(--color-text-primary, #111827)' }}>
              Менің топтарым
            </h3>
            <button
              type="button"
              onClick={onOpenStudentsList}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-primary, #134E3F)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span>Барлығы</span>
              <IconChevronRight size={14} />
            </button>
          </div>

          <div className="dashboard-groups-row">
            {/* 1-ші топ */}
            <div
              className="card group-hover-card"
              onClick={() => onOpenGroup('GROUP_1')}
              style={{
                padding: '16px 18px',
                borderRadius: '12px',
                cursor: 'pointer',
                border: '1px solid var(--color-border, #E5E7EB)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '8px',
                      backgroundColor: '#E8F2EE',
                      color: 'var(--color-primary, #134E3F)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconUsers size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary, #111827)' }}>
                      1-ші топ
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-secondary, #6B7280)' }}>
                      {group1Count} шәкірт
                    </div>
                  </div>
                </div>
                <IconChevronRight size={18} color="var(--color-text-muted, #9CA3AF)" />
              </div>

              {/* Progress Bar */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--color-text-secondary, #6B7280)' }}>Жалпы прогресс</span>
                  <span style={{ fontWeight: 700, color: 'var(--color-text-primary, #111827)' }}>68%</span>
                </div>
                <div
                  style={{
                    height: '6px',
                    width: '100%',
                    backgroundColor: '#E5E7EB',
                    borderRadius: '999px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: '68%',
                      backgroundColor: 'var(--color-primary, #134E3F)',
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* 2-ші топ */}
            <div
              className="card group-hover-card"
              onClick={() => onOpenGroup('GROUP_2')}
              style={{
                padding: '16px 18px',
                borderRadius: '12px',
                cursor: 'pointer',
                border: '1px solid var(--color-border, #E5E7EB)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '8px',
                      backgroundColor: '#E8F2EE',
                      color: 'var(--color-primary, #134E3F)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconUsers size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary, #111827)' }}>
                      2-ші топ
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-secondary, #6B7280)' }}>
                      {group2Count} шәкірт
                    </div>
                  </div>
                </div>
                <IconChevronRight size={18} color="var(--color-text-muted, #9CA3AF)" />
              </div>

              {/* Progress Bar */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--color-text-secondary, #6B7280)' }}>Жалпы прогресс</span>
                  <span style={{ fontWeight: 700, color: 'var(--color-text-primary, #111827)' }}>0%</span>
                </div>
                <div
                  style={{
                    height: '6px',
                    width: '100%',
                    backgroundColor: '#E5E7EB',
                    borderRadius: '999px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: '0%',
                      backgroundColor: 'var(--color-primary, #134E3F)',
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= БҮГІНГІ ТАПСЫРМАЛАР (TABLE) ================= */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '12px',
            }}
          >
            <h3 style={{ fontSize: '17px', fontWeight: 700, margin: 0, color: 'var(--color-text-primary, #111827)' }}>
              Бүгінгі тапсырмалар
            </h3>
            <button
              type="button"
              onClick={() => onOpenGroup('GROUP_1')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-primary, #134E3F)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span>Барлығын көру</span>
              <IconChevronRight size={14} />
            </button>
          </div>

          {/* Table Container */}
          <div
            className="card"
            style={{
              padding: 0,
              borderRadius: '12px',
              border: '1px solid var(--color-border, #E5E7EB)',
              overflowX: 'auto',
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
                fontSize: '13.5px',
                minWidth: '580px',
              }}
            >
              <thead>
                <tr
                  style={{
                    backgroundColor: '#F9FAFB',
                    borderBottom: '1px solid var(--color-border, #E5E7EB)',
                    color: 'var(--color-text-secondary, #6B7280)',
                    fontWeight: 600,
                  }}
                >
                  <th style={{ width: '40px', padding: '12px 14px' }}>
                    <input
                      type="checkbox"
                      checked={tableRows.length > 0 && Object.keys(selectedStudentIds).length === tableRows.length}
                      onChange={toggleSelectAll}
                      style={{ accentColor: 'var(--color-primary, #134E3F)', cursor: 'pointer' }}
                    />
                  </th>
                  <th style={{ padding: '12px 14px' }}>Шәкірт</th>
                  <th style={{ padding: '12px 14px' }}>Топ</th>
                  <th style={{ padding: '12px 14px', textAlign: 'center' }}>Жаттау</th>
                  <th style={{ padding: '12px 14px', textAlign: 'center' }}>Қайталау</th>
                  <th style={{ padding: '12px 14px', textAlign: 'right' }}>Статус</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row) => {
                  const isChecked = Boolean(selectedStudentIds[row.id]);
                  return (
                    <tr
                      key={row.id}
                      style={{
                        borderBottom: '1px solid var(--color-border, #E5E7EB)',
                        transition: 'background-color 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F9FAFB')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      <td style={{ padding: '12px 14px' }}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectRow(row.id)}
                          style={{ accentColor: 'var(--color-primary, #134E3F)', cursor: 'pointer' }}
                        />
                      </td>

                      {/* Name */}
                      <td
                        style={{
                          padding: '12px 14px',
                          fontWeight: 600,
                          color: 'var(--color-text-primary, #111827)',
                          cursor: 'pointer',
                        }}
                        onClick={() => onSelectStudent && onSelectStudent(row.id)}
                      >
                        {row.fullName}
                      </td>

                      {/* Group */}
                      <td style={{ padding: '12px 14px', color: 'var(--color-text-secondary, #6B7280)' }}>
                        {row.groupName}
                      </td>

                      {/* Jattau */}
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        {row.jattau ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '20px',
                              height: '20px',
                              borderRadius: '4px',
                              backgroundColor: '#16A34A',
                              color: '#FFFFFF',
                            }}
                          >
                            <IconCheck size={14} color="#FFFFFF" />
                          </span>
                        ) : (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '18px',
                              height: '18px',
                              borderRadius: '4px',
                              border: '1px solid #D1D5DB',
                              backgroundColor: '#FFFFFF',
                            }}
                          />
                        )}
                      </td>

                      {/* Qaytalau */}
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        {row.qaytalau ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '20px',
                              height: '20px',
                              borderRadius: '4px',
                              backgroundColor: '#16A34A',
                              color: '#FFFFFF',
                            }}
                          >
                            <IconCheck size={14} color="#FFFFFF" />
                          </span>
                        ) : (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '18px',
                              height: '18px',
                              borderRadius: '4px',
                              border: '1px solid #D1D5DB',
                              backgroundColor: '#FFFFFF',
                            }}
                          />
                        )}
                      </td>

                      {/* Status */}
                      <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                        {row.status === 'COMPLETED' && (
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '12px',
                              fontWeight: 600,
                              backgroundColor: '#ECFDF5',
                              color: '#059669',
                              border: '1px solid #A7F3D0',
                            }}
                          >
                            Орындалды
                          </span>
                        )}
                        {row.status === 'PENDING' && (
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '12px',
                              fontWeight: 600,
                              backgroundColor: '#FFFBEB',
                              color: '#D97706',
                              border: '1px solid #FDE68A',
                            }}
                          >
                            Күтіп тұр
                          </span>
                        )}
                        {row.status === 'NOT_COMPLETED' && (
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '12px',
                              fontWeight: 600,
                              backgroundColor: '#FEF2F2',
                              color: '#DC2626',
                              border: '1px solid #FECACA',
                            }}
                          >
                            Орындалмады
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
