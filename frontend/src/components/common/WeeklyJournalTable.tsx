import React from 'react';
import type { StudentView, ProgressView, ProgressType } from '../../types/api';
import { formatJournalEntry } from '../../data/quranPages';
import { IconChevronLeft, IconChevronRight } from './Icons';
import { groupLabel } from '../../utils/groupLabels';

interface WeeklyJournalTableProps {
  students: StudentView[];
  weekDates: string[]; // 6 dates from Monday to Saturday: ['YYYY-MM-DD', ...]
  entries: ProgressView[];
  dutyTeacherName?: string;
  groupCode: string;
  onSelectCell: (student: StudentView, date: string, type: ProgressType, entry?: ProgressView) => void;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onCurrentWeek: () => void;
  isCurrentWeek: boolean;
}

const DAY_NAMES_KZ = ['Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі'];

export const WeeklyJournalTable: React.FC<WeeklyJournalTableProps> = ({
  students,
  weekDates,
  entries,
  dutyTeacherName,
  groupCode,
  onSelectCell,
  onPrevWeek,
  onNextWeek,
  onCurrentWeek,
  isCurrentWeek,
}) => {
  // Format week title (e.g. 21.09 – 26.09.2026)
  const startDateStr = weekDates[0] ? weekDates[0].split('-').slice(1).reverse().join('.') : '';
  const endDateStr = weekDates[5] ? weekDates[5].split('-').slice(1).reverse().join('.') : '';
  const yearStr = weekDates[0] ? weekDates[0].split('-')[0] : '';

  // Helper to find entry for a student, date, and type
  const getEntry = (studentId: number, date: string, type: ProgressType): ProgressView | undefined => {
    return entries.find((e) => e.studentId === studentId && e.date === date && e.type === type);
  };

  // The backend supplies weekday contributions; Saturday recitations contribute zero.
  const calculateWeeklyTotal = (studentId: number, type: ProgressType): number => {
    return weekDates.reduce((acc, date) => {
      const entry = getEntry(studentId, date, type);
      if (!entry) return acc;
      return acc + entry.weeklyPageCount;
    }, 0);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div>
      {/* Week Selector Bar (hidden during print) */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          padding: '12px 14px',
          backgroundColor: 'var(--color-surface)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border)',
          marginBottom: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            onClick={onPrevWeek}
            className="btn btn-secondary"
            style={{ padding: '6px 10px', minHeight: '34px' }}
            title="Алдыңғы апта"
          >
            <IconChevronLeft size={16} />
          </button>
          <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
            {startDateStr} – {endDateStr}.{yearStr}
          </span>
          <button
            onClick={onNextWeek}
            className="btn btn-secondary"
            style={{ padding: '6px 10px', minHeight: '34px' }}
            title="Келесі апта"
          >
            <IconChevronRight size={16} />
          </button>
          {!isCurrentWeek && (
            <button
              onClick={onCurrentWeek}
              className="btn btn-secondary"
              style={{ padding: '4px 8px', fontSize: '12px', minHeight: '30px' }}
            >
              Осы апта
            </button>
          )}
        </div>

        <button
          onClick={handlePrint}
          className="btn btn-secondary"
          style={{ padding: '6px 12px', minHeight: '34px', fontSize: '12.5px', gap: '6px' }}
        >
          <span>🖨️ Басып шығару</span>
        </button>
      </div>

      {/* Official Madrasah Journal Header (Visible on screen and print) */}
      <div
        style={{
          border: '2px solid #000',
          borderBottom: 'none',
          backgroundColor: '#fff',
          padding: '10px 14px',
          color: '#000',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontWeight: 800, fontSize: '15px', textDecoration: 'underline' }}>
            مركز التحفيظ
          </div>
          <div style={{ fontWeight: 800, fontSize: '16px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Тапсырманың орындалуы ({groupLabel(groupCode)})
          </div>
          <div style={{ fontSize: '13px', fontWeight: 600 }}>
            {startDateStr} – {endDateStr}.{yearStr}
          </div>
        </div>

        {dutyTeacherName && (
          <div style={{ marginTop: '4px', fontSize: '13px', fontWeight: 600 }}>
            Кезекші ұстаз: <span style={{ textDecoration: 'underline' }}>{dutyTeacherName}</span>
          </div>
        )}
      </div>

      {/* Responsive Horizontal Scroll Container */}
      <div
        style={{
          overflowX: 'auto',
          backgroundColor: '#fff',
          border: '2px solid #000',
          borderTop: '1px solid #000',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        <table
          style={{
            width: '100%',
            minWidth: '780px',
            borderCollapse: 'collapse',
            fontSize: '12.5px',
            color: '#000',
            textAlign: 'center',
          }}
        >
          <thead>
            <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700, borderBottom: '2px solid #000' }}>
              <th style={{ border: '1px solid #000', padding: '6px 4px', width: '32px' }}>№</th>
              <th style={{ border: '1px solid #000', padding: '6px 8px', textAlign: 'left', minWidth: '150px' }}>
                Шәкірттің аты-жөні
              </th>
              <th style={{ border: '1px solid #000', padding: '6px 4px', width: '32px' }}>
                ح/ت
              </th>
              {DAY_NAMES_KZ.map((dayName, idx) => {
                const datePart = weekDates[idx] ? weekDates[idx].split('-').slice(1).reverse().join('/') : '';
                return (
                  <th
                    key={dayName}
                    title={idx === 5 ? 'Апталық сабақты тапсыру. Апталық қорытындыға қосылмайды.' : undefined}
                    style={{ border: '1px solid #000', padding: '6px 4px', minWidth: '80px' }}
                  >
                    <div>{dayName}</div>
                    <div style={{ fontSize: '11px', fontWeight: 500, opacity: 0.85 }}>{datePart}</div>
                  </th>
                );
              })}
              <th
                title="Дүйсенбі–жұма сабақтарының бет саны"
                style={{ border: '1px solid #000', padding: '6px 6px', width: '70px' }}
              >
                Апталық қорытынды
              </th>
            </tr>
          </thead>
          <tbody>
            {students.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ padding: '24px', textAlign: 'center', color: '#666' }}>
                  Бұл топта студенттер табылмады
                </td>
              </tr>
            ) : (
              students.map((student, sIdx) => {
                const totalHifz = calculateWeeklyTotal(student.id, 'NEW_MEMORIZATION');
                const totalTikrar = calculateWeeklyTotal(student.id, 'REVISION');

                return (
                  <React.Fragment key={student.id}>
                    {/* Row 1: ح (Hifz / Жаттау) */}
                    <tr style={{ borderTop: '2px solid #000' }}>
                      <td
                        rowSpan={2}
                        style={{
                          border: '1px solid #000',
                          fontWeight: 700,
                          backgroundColor: '#f8fafc',
                          padding: '4px',
                        }}
                      >
                        {sIdx + 1}
                      </td>
                      <td
                        rowSpan={2}
                        style={{
                          border: '1px solid #000',
                          textAlign: 'left',
                          padding: '6px 8px',
                          fontWeight: 600,
                          backgroundColor: '#fff',
                        }}
                      >
                        <div style={{ fontSize: '13px' }}>{student.fullName}</div>
                      </td>
                      {/* ح identifier */}
                      <td
                        style={{
                          border: '1px solid #000',
                          fontWeight: 800,
                          fontSize: '15px',
                          color: '#15803d',
                          backgroundColor: '#f0fdf4',
                          padding: '2px',
                        }}
                        title="Жаттау (Хифз)"
                      >
                        ح
                      </td>
                      {/* 6 day cells for Жаттау */}
                      {weekDates.map((date) => {
                        const entry = getEntry(student.id, date, 'NEW_MEMORIZATION');
                        const formatted = formatJournalEntry(entry);

                        return (
                          <td
                            key={date}
                            onClick={() => onSelectCell(student, date, 'NEW_MEMORIZATION', entry)}
                            style={{
                              border: '1px solid #000',
                              padding: '4px 2px',
                              cursor: 'pointer',
                              backgroundColor:
                                formatted.variant === 'success'
                                  ? '#dcfce7'
                                  : formatted.variant === 'warning'
                                  ? '#fef3c7'
                                  : formatted.variant === 'danger'
                                  ? '#fee2e2'
                                  : formatted.variant === 'muted'
                                  ? '#f1f5f9'
                                  : '#fff',
                              transition: 'background-color 0.15s',
                              userSelect: 'none',
                            }}
                            title={`Жаттау: ${formatted.pagesText} (${formatted.statusText})`}
                          >
                            <span
                              style={{
                                fontSize: '12px',
                                overflowWrap: 'anywhere',
                                fontWeight: 700,
                                color:
                                  formatted.variant === 'success'
                                    ? '#166534'
                                    : formatted.variant === 'warning'
                                    ? '#92400e'
                                    : formatted.variant === 'danger'
                                    ? '#b91c1c'
                                    : '#64748b',
                              }}
                            >
                              {formatted.shortText}
                            </span>
                          </td>
                        );
                      })}
                      {/* Total pages for Жаттау */}
                      <td
                        style={{
                          border: '1px solid #000',
                          fontWeight: 700,
                          fontSize: '12px',
                          color: '#166534',
                          backgroundColor: '#f0fdf4',
                        }}
                      >
                        {totalHifz > 0 ? `${totalHifz} б.` : '—'}
                      </td>
                    </tr>

                    {/* Row 2: ت (Tikrar / Қайталау) */}
                    <tr style={{ borderBottom: '1px solid #000' }}>
                      {/* ت identifier */}
                      <td
                        style={{
                          border: '1px solid #000',
                          fontWeight: 800,
                          fontSize: '15px',
                          color: '#0284c7',
                          backgroundColor: '#f0f9ff',
                          padding: '2px',
                        }}
                        title="Қайталау (Тикрар)"
                      >
                        ت
                      </td>
                      {/* 6 day cells for Қайталау */}
                      {weekDates.map((date) => {
                        const entry = getEntry(student.id, date, 'REVISION');
                        const formatted = formatJournalEntry(entry);

                        return (
                          <td
                            key={date}
                            onClick={() => onSelectCell(student, date, 'REVISION', entry)}
                            style={{
                              border: '1px solid #000',
                              padding: '4px 2px',
                              cursor: 'pointer',
                              backgroundColor:
                                formatted.variant === 'success'
                                  ? '#e0f2fe'
                                  : formatted.variant === 'warning'
                                  ? '#fef3c7'
                                  : formatted.variant === 'danger'
                                  ? '#fee2e2'
                                  : formatted.variant === 'muted'
                                  ? '#f1f5f9'
                                  : '#fff',
                              transition: 'background-color 0.15s',
                              userSelect: 'none',
                            }}
                            title={`Қайталау: ${formatted.pagesText} (${formatted.statusText})`}
                          >
                            <span
                              style={{
                                fontSize: '12px',
                                overflowWrap: 'anywhere',
                                fontWeight: 700,
                                color:
                                  formatted.variant === 'success'
                                    ? '#0369a1'
                                    : formatted.variant === 'warning'
                                    ? '#92400e'
                                    : formatted.variant === 'danger'
                                    ? '#b91c1c'
                                    : '#64748b',
                              }}
                            >
                              {formatted.shortText}
                            </span>
                          </td>
                        );
                      })}
                      {/* Total pages for Қайталау */}
                      <td
                        style={{
                          border: '1px solid #000',
                          fontWeight: 700,
                          fontSize: '12px',
                          color: '#0369a1',
                          backgroundColor: '#f0f9ff',
                        }}
                      >
                        {totalTikrar > 0 ? `${totalTikrar} б.` : '—'}
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Legend & Instructions (Hidden during print) */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '14px',
          marginTop: '12px',
          padding: '10px 12px',
          backgroundColor: 'var(--color-surface)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border)',
          fontSize: '12px',
          color: 'var(--color-text-secondary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <strong style={{ color: '#15803d', fontSize: '14px' }}>ح</strong> = Жаттау (Хифз / Жаңа сабақ)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <strong style={{ color: '#0284c7', fontSize: '14px' }}>ت</strong> = Қайталау (Тикрар / Ескі сабақ)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ display: 'inline-block', width: '10px', height: '10px', backgroundColor: '#dcfce7', border: '1px solid #16a34a', borderRadius: '2px' }} />
          <span>Тапсырды</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ display: 'inline-block', width: '10px', height: '10px', backgroundColor: '#fef3c7', border: '1px solid #d97706', borderRadius: '2px' }} />
          <span>Қайт. / Орташа</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ display: 'inline-block', width: '10px', height: '10px', backgroundColor: '#fee2e2', border: '1px solid #dc2626', borderRadius: '2px' }} />
          <span>Нашар</span>
        </div>
        <div style={{ marginLeft: 'auto', fontStyle: 'italic' }}>
          💡 Кез келген ұяшықты басып, тапсырманы толтырыңыз немесе өзгертіңіз
        </div>
      </div>
    </div>
  );
};
