import React, { createContext, useContext, useState } from 'react';

export type Language = 'kk' | 'ru';

interface Translations {
  appName: string;
  appNameKz: string;
  appSubtitle: string;
  systemName: string;
  motto: string;
  hadithText: string;
  hadithSource: string;
  footerText: string;
  login: string;
  register: string;
  emailOrUsername: string;
  password: string;
  confirmPassword: string;
  fullName: string;
  loginButton: string;
  registerButton: string;
  logoutButton: string;
  studentNotice: string;
  pendingTitle: string;
  pendingDesc: string;
  blockedTitle: string;
  blockedDesc: string;
  refreshStatus: string;
  home: string;
  students: string;
  stats: string;
  profile: string;
  lessons: string;
  quran: string;
  todayResults: string;
  totalStudents: string;
  completed: string;
  partial: string;
  notCompleted: string;
  absent: string;
  todayLesson: string;
  myGroups: string;
  allGroups: string;
  back: string;
  edit: string;
  save: string;
  cancel: string;
  close: string;
  loading: string;
  noData: string;
  activeStudent: string;
  pendingStudent: string;
  blockedStudent: string;
  generalTab: string;
  quranTab: string;
  notesTab: string;
  recentLessons: string;
  allLessons: string;
  teacherNote: string;
  addNote: string;
  addProgress: string;
  progressTitle: string;
  overallProgress: string;
  recentEntries: string;
  allEntries: string;
  surah: string;
  ayahRange: string;
  ayahFrom: string;
  ayahTo: string;
  juz: string;
  type: string;
  quality: string;
  newMemorization: string;
  revision: string;
  qualityExcellent: string;
  qualityGood: string;
  qualityNeedsWork: string;
  noteOptional: string;
  attendanceDynamics: string;
  weeklySummary: string;
  attendanceRate: string;
  selectGroup: string;
  approve: string;
  changeGroup: string;
}

const translations: Record<Language, Translations> = {
  kk: {
    appName: 'ILM',
    appNameKz: 'Ілім',
    appSubtitle: 'Медресеге арналған Telegram Mini App',
    systemName: 'Медресе білім басқару жүйесі',
    motto: '«Білімді ұрпақ — жақсы қоғамның негізі»',
    hadithText: '«Ең жақсыңыз — Құран үйренген және үйреткендеріңіз.»',
    hadithSource: '— Бұхари',
    footerText: 'ILM — білімге бастайтын сенімді жол',
    login: 'Кіру / Войти',
    register: 'Тіркелу / Регистрация',
    emailOrUsername: 'Электронды пошта (логин)',
    password: 'Құпия сөз (кемінде 12 таңба)',
    confirmPassword: 'Құпия сөзді растау',
    fullName: 'Толық аты-жөні',
    loginButton: 'Кіру',
    registerButton: 'Тіркелу',
    logoutButton: 'Жүйеден шығу',
    studentNotice: 'Студенттер өздері тіркеле алады. Ұстаздар аккаунтын әкімшілік құрады.',
    pendingTitle: 'Аккаунт растауды күтуде',
    pendingDesc: 'Аккаунт құрылды. Ұстаз немесе әкімші растағаннан кейін жүйеге толық кіре аласыз.',
    blockedTitle: 'Аккаунт бұғатталған',
    blockedDesc: 'Сіздің аккаунтыңыз бұғатталған. Медресе әкімшілігіне хабарласыңыз.',
    refreshStatus: 'Мәртебені қайта тексеру',
    home: 'Басты бет',
    students: 'Студенттер',
    stats: 'Статистика',
    profile: 'Профиль',
    lessons: 'Сабақтар',
    quran: 'Құран',
    todayResults: 'Бүгінгі нәтижелер',
    totalStudents: 'Барлық студент',
    completed: 'Қатысты',
    partial: 'Жартылай',
    notCompleted: 'Орындамады',
    absent: 'Себеппен жоқ',
    todayLesson: 'Бүгінгі сабақ',
    myGroups: 'Топтарым',
    allGroups: 'Барлық топтар',
    back: 'Артқа',
    edit: 'Өңдеу',
    save: 'Сақтау',
    cancel: 'Болдырмау',
    close: 'Жабу',
    loading: 'Жүктелуде...',
    noData: 'Мәліметтер табылмады',
    activeStudent: 'Белсенді студент',
    pendingStudent: 'Күтуде',
    blockedStudent: 'Бұғатталған',
    generalTab: 'Жалпы',
    quranTab: 'Құран прогресі',
    notesTab: 'Ескертпелер',
    recentLessons: 'Соңғы сабақтар',
    allLessons: 'Барлық сабақтар',
    teacherNote: 'Ұстаздың ескертпесі',
    addNote: 'Ескертпе қосу',
    addProgress: 'Прогресс қосу',
    progressTitle: 'Құран прогресі',
    overallProgress: 'Жалпы ілгерілеу',
    recentEntries: 'Соңғы жазулар',
    allEntries: 'Барлық жазулар',
    surah: 'Сүре',
    ayahRange: 'Аят аралығы',
    ayahFrom: 'Бастапқы аят',
    ayahTo: 'Соңғы аят',
    juz: 'Пара (Жүз)',
    type: 'Түрі',
    quality: 'Сапасы',
    newMemorization: 'Жаңа жаттау',
    revision: 'Қайталау',
    qualityExcellent: 'Өте жақсы (Толық)',
    qualityGood: 'Жақсы',
    qualityNeedsWork: 'Қайталау қажет',
    noteOptional: 'Қосымша ескертпе (міндетті емес)',
    attendanceDynamics: 'Қатысу динамикасы',
    weeklySummary: 'Апталық қорытынды',
    attendanceRate: 'Қатысу үлесі',
    selectGroup: 'Топты таңдаңыз',
    approve: 'Растау және топқа қосу',
    changeGroup: 'Топты ауыстыру',
  },
  ru: {
    appName: 'ILM',
    appNameKz: 'Илим',
    appSubtitle: 'Telegram Mini App для медресе',
    systemName: 'Система управления обучением медресе',
    motto: '«Образованное поколение — основа благополучного общества»',
    hadithText: '«Лучший из вас тот, кто изучает Коран и обучает ему других.»',
    hadithSource: '— Бухари',
    footerText: 'ILM — надежный путь к знаниям',
    login: 'Кіру / Войти',
    register: 'Тіркелу / Регистрация',
    emailOrUsername: 'Электронная почта (логин)',
    password: 'Пароль (не менее 12 символов)',
    confirmPassword: 'Подтвердите пароль',
    fullName: 'ФИО (Полное имя)',
    loginButton: 'Войти',
    registerButton: 'Зарегистрироваться',
    logoutButton: 'Выйти из системы',
    studentNotice: 'Студенты регистрируются самостоятельно. Аккаунты преподавателей создаются администрацией.',
    pendingTitle: 'Аккаунт ожидает подтверждения',
    pendingDesc: 'Аккаунт создан. После подтверждения преподавателем или администратором вам будет открыт полный доступ.',
    blockedTitle: 'Аккаунт заблокирован',
    blockedDesc: 'Ваш аккаунт заблокирован. Обратитесь к администрации медресе.',
    refreshStatus: 'Проверить статус',
    home: 'Главная',
    students: 'Студенты',
    stats: 'Статистика',
    profile: 'Профиль',
    lessons: 'Уроки',
    quran: 'Коран',
    todayResults: 'Результаты за сегодня',
    totalStudents: 'Всего студентов',
    completed: 'Присутствовал',
    partial: 'Частично',
    notCompleted: 'Не выполнил',
    absent: 'Отсутствовал',
    todayLesson: 'Сегодняшний урок',
    myGroups: 'Мои группы',
    allGroups: 'Все группы',
    back: 'Назад',
    edit: 'Изменить',
    save: 'Сохранить',
    cancel: 'Отмена',
    close: 'Закрыть',
    loading: 'Загрузка...',
    noData: 'Нет данных',
    activeStudent: 'Активный студент',
    pendingStudent: 'В ожидании',
    blockedStudent: 'Заблокирован',
    generalTab: 'Общее',
    quranTab: 'Прогресс Корана',
    notesTab: 'Заметки',
    recentLessons: 'Последние уроки',
    allLessons: 'Все уроки',
    teacherNote: 'Заметка преподавателя',
    addNote: 'Добавить заметку',
    addProgress: 'Добавить прогресс',
    progressTitle: 'Прогресс Корана',
    overallProgress: 'Общий прогресс',
    recentEntries: 'Недавние записи',
    allEntries: 'Все записи',
    surah: 'Сура',
    ayahRange: 'Диапазон аятов',
    ayahFrom: 'С аята',
    ayahTo: 'По аят',
    juz: 'Джуз (Пара)',
    type: 'Тип',
    quality: 'Качество',
    newMemorization: 'Новое заучивание',
    revision: 'Повторение',
    qualityExcellent: 'Отлично (Полностью)',
    qualityGood: 'Хорошо',
    qualityNeedsWork: 'Требует доработки',
    noteOptional: 'Заметка (необязательно)',
    attendanceDynamics: 'Динамика посещаемости',
    weeklySummary: 'Итоги за неделю',
    attendanceRate: 'Уровень посещаемости',
    selectGroup: 'Выберите группу',
    approve: 'Подтвердить и зачислить',
    changeGroup: 'Перевести в группу',
  },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('ilm_lang');
    return saved === 'ru' ? 'ru' : 'kk';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('ilm_lang', lang);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: translations[language] }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
