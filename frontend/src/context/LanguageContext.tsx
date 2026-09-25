import React, { createContext, useContext, useState } from 'react';

export type Language = 'kk' | 'ru';

interface Translations {
  // Brand
  appName: string;
  appNameKz: string;
  appSubtitle: string;
  systemName: string;
  motto: string;
  footerText: string;

  // Auth
  login: string;
  register: string;
  emailOrUsername: string;
  password: string;
  confirmPassword: string;
  fullName: string;
  loginButton: string;
  registerButton: string;
  logoutButton: string;
  pendingTitle: string;
  pendingDesc: string;
  blockedTitle: string;
  blockedDesc: string;
  refreshStatus: string;
  emailPlaceholder: string;
  showPassword: string;
  hidePassword: string;
  registerTitle: string;
  registerSubtitle: string;
  fullNamePlaceholder: string;
  emailHint: string;
  passwordPlaceholder: string;
  passwordHint: string;
  confirmPasswordPlaceholder: string;
  validationFullName: string;
  validationEmail: string;
  validationPasswordLength: string;
  validationPasswordMatch: string;

  // Change Password
  changePasswordTitle: string;
  changePasswordDesc: string;
  currentPasswordLabel: string;
  newPasswordLabel: string;
  exitButton: string;
  errorGeneric: string;

  // Navigation
  home: string;
  students: string;
  stats: string;
  profile: string;
  lessons: string;
  quran: string;
  ilmAi: string;

  // Common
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

  // Profile
  languageLabel: string;
  systemVersion: string;
  roleTeacher: string;
  roleStudent: string;
  roleAdmin: string;

  // Header
  greeting: string;
  teacherTitle: string;

  // Teacher Dashboard
  statLoadError: string;
  dataLoadingMsg: string;
  studentCount: string;

  // Students List
  studentsLoadError: string;
  searchStudentPlaceholder: string;
  activeTab: string;
  pendingTab: string;
  activeStudentsEmpty: string;
  pendingStudentsEmpty: string;
  studentsLoadingMsg: string;
  noGroup: string;
  rejectConfirm: string;
  rejectError: string;
  rejectButton: string;
  approveButton: string;

  // Student Profile
  studentProfileTitle: string;
  studentLoadError: string;
  studentLoadingMsg: string;
  studentNotFound: string;
  noGroupAssigned: string;
  activeStudentStatus: string;
  pendingStudentStatus: string;
  quranMemorizationProgress: string;
  paraUnit: string;
  paraRemaining: string;
  editNameProgress: string;
  assignTask: string;
  deleteStudentConfirm: string;
  deleteStudentError: string;
  deleteStudentButton: string;
  attendance: string;
  totalLessons: string;
  fullyCompleted: string;
  addNoteTitle: string;
  noNotesYet: string;
  personalTasks: string;
  taskCount: string;
  noTasksAssigned: string;
  page: string;
  lessonCount: string;
  noLessonRecords: string;
  noQuranRecords: string;
  ayahUnit: string;
  teacherNoteLabel: string;
  noPersonalNotes: string;
  lockedTeacherNote: string;

  // Group Screen
  groupLoadError: string;
  lessonSaveError: string;
  batchSaveError: string;
  searchStudentShort: string;
  markAllCompleted: string;
  allAttended: string;
  studentLabel: string;
  todayLessonLabel: string;
  groupStudentsLoadingMsg: string;
  groupNoActiveStudents: string;
  groupNoMatchingStudents: string;

  // Statistics
  statsLoadError: string;
  byWeek: string;
  byMonth: string;
  statsLoadingMsg: string;
  fullyAttended: string;
  partiallyAttended: string;
  didNotComplete: string;
  didNotAttend: string;
  weeklyReport: string;
  monthlyReport: string;
  statsSummaryText: string;

  // Teacher Quran
  quranJournalTitle: string;
  quranJournalSubtitle: string;
  journalLoadError: string;
  journalDateLabel: string;
  allGroupsFilter: string;
  quranJournalHint: string;
  journalLoadingMsg: string;
  noActiveStudentsInGroup: string;
  memorization: string;
  writeEntry: string;
  qualityAverage: string;
  qualityPoor: string;

  // Student Home
  dataLoadError: string;
  yourGroup: string;
  teacherTasks: string;
  studentDataLoadingMsg: string;
  thisWeek: string;
  thisMonth: string;
  quranEntries: string;
  myLessonsBtn: string;
  myQuranProgressBtn: string;
  lessonRecordsEmpty: string;

  // Student Lessons
  lessonsLoadError: string;
  lessonsLoadingMsg: string;
  lessonsHistoryEmpty: string;

  // Student Quran
  quranLoadError: string;
  quranLoadingMsg: string;
  quranRecordsEmpty: string;
  surahCount: string;
  qualityRevision: string;

  // Admin
  teachersTitle: string;
  editTeacher: string;
  addTeacher: string;
  fioLabel: string;
  tempPasswordLabel: string;
  cancelEdit: string;
  activateBtn: string;
  blockBtn: string;
}

const translations: Record<Language, Translations> = {
  kk: {
    // Brand
    appName: 'ILM',
    appNameKz: 'Ілім',
    appSubtitle: 'Медресе білім басқару жүйесі',
    systemName: 'Медресе білім басқару жүйесі',
    motto: '«Білімді ұрпақ — жақсы қоғамның негізі»',
    footerText: 'ILM — білімге бастайтын сенімді жол',

    // Auth
    login: 'Кіру',
    register: 'Тіркелу',
    emailOrUsername: 'Электронды пошта (логин)',
    password: 'Құпия сөз (кемінде 12 таңба)',
    confirmPassword: 'Құпия сөзді растау',
    fullName: 'Толық аты-жөні',
    loginButton: 'Кіру',
    registerButton: 'Тіркелу',
    logoutButton: 'Жүйеден шығу',
    pendingTitle: 'Аккаунт растауды күтуде',
    pendingDesc: 'Аккаунт құрылды. Ұстаз немесе әкімші растағаннан кейін жүйеге толық кіре аласыз.',
    blockedTitle: 'Аккаунт бұғатталған',
    blockedDesc: 'Сіздің аккаунтыңыз бұғатталған. Медресе әкімшілігіне хабарласыңыз.',
    refreshStatus: 'Мәртебені қайта тексеру',
    emailPlaceholder: 'Email немесе username',
    showPassword: 'Құпия сөзді көрсету',
    hidePassword: 'Құпия сөзді жасыру',
    registerTitle: 'Студентті тіркеу',
    registerSubtitle: 'ILM білім беру жүйесіне қосылу',
    fullNamePlaceholder: 'Мысалы: Нұрсұлтан Нұралыұлы',
    emailHint: 'Кіру үшін қолданылатын пошта адресіңіз',
    passwordPlaceholder: 'Кемінде 12 таңба',
    passwordHint: 'Қауіпсіздік талабы: кемінде 12 әріп, сан немесе таңба',
    confirmPasswordPlaceholder: 'Құпия сөзді қайталаңыз',
    validationFullName: 'Толық аты-жөніңізді енгізіңіз (кемінде 2 әріп)',
    validationEmail: 'Жарамды электронды пошта енгізіңіз (мысалы: student@ilm.kz)',
    validationPasswordLength: 'Құпия сөз ұзындығы кемінде 12 таңба болуы шарт',
    validationPasswordMatch: 'Енгізілген құпия сөздер сәйкес келмейді',

    // Change Password
    changePasswordTitle: 'Құпиясөзді өзгерту',
    changePasswordDesc: 'Жұмысты бастау үшін уақытша құпиясөзді ауыстырыңыз.',
    currentPasswordLabel: 'Уақытша құпиясөз',
    newPasswordLabel: 'Жаңа құпиясөз (кемінде 12 таңба)',
    exitButton: 'Шығу',
    errorGeneric: 'Қате',

    // Navigation
    home: 'Басты бет',
    students: 'Студенттер',
    stats: 'Статистика',
    profile: 'Профиль',
    lessons: 'Сабақтар',
    quran: 'Құран',
    ilmAi: 'ILM AI',

    // Common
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

    // Profile
    languageLabel: 'Тіл (Язык)',
    systemVersion: 'Жүйе нұсқасы',
    roleTeacher: 'Ұстаз (Оқытушы)',
    roleStudent: 'Шәкірт (Студент)',
    roleAdmin: 'Әкімші (Администратор)',

    // Header
    greeting: 'Ассаляму алейкум,',
    teacherTitle: 'Ұстаз',

    // Teacher Dashboard
    statLoadError: 'Статистика жүктелмеді',
    dataLoadingMsg: 'Деректер жүктелуде...',
    studentCount: 'студент',

    // Students List
    studentsLoadError: 'Студенттер тізімі жүктелмеді',
    searchStudentPlaceholder: 'Студентті аты-жөні бойынша іздеу...',
    activeTab: 'Белсенділер',
    pendingTab: 'Күтудегілер',
    activeStudentsEmpty: 'Белсенді студенттер табылмады',
    pendingStudentsEmpty: 'Күтудегі тіркелу өтініштері жоқ',
    studentsLoadingMsg: 'Студенттер тізімі жүктелуде...',
    noGroup: 'Топсыз',
    rejectConfirm: 'өтінішін қабылдамай, жою керек пе?',
    rejectError: 'Өтініш жойылмады',
    rejectButton: 'Қабылдамау',
    approveButton: 'Растау',

    // Student Profile
    studentProfileTitle: 'Студент профилі',
    studentLoadError: 'Студент деректері жүктелмеді',
    studentLoadingMsg: 'Студент профилі жүктелуде...',
    studentNotFound: 'Студент табылмады',
    noGroupAssigned: 'Топ тағайындалмаған',
    activeStudentStatus: '● Белсенді студент',
    pendingStudentStatus: '⏳ Күтуде',
    quranMemorizationProgress: 'Құран жаттау прогресі',
    paraUnit: 'пара',
    paraRemaining: 'Қалғаны:',
    editNameProgress: 'Аты мен прогресін өзгерту',
    assignTask: 'Жеке тапсырма беру',
    deleteStudentConfirm: 'шәкіртін барлық деректерімен толық жою керек пе?',
    deleteStudentError: 'Шәкірт жойылмады',
    deleteStudentButton: 'Шәкіртті жою',
    attendance: 'Қатысуы',
    totalLessons: 'Жалпы сабақ',
    fullyCompleted: 'Толық оқылған',
    addNoteTitle: 'Ескертпе қосу',
    noNotesYet: 'Әзірге ескертпе жазылмаған. Жоғарыдағы батырма арқылы ескертпе қалдыра аласыз.',
    personalTasks: 'Жеке тапсырмалар',
    taskCount: 'тапсырма',
    noTasksAssigned: 'Тапсырма берілмеген',
    page: 'бет',
    lessonCount: 'сабақ',
    noLessonRecords: 'Сабақ жазбалары әзірге жоқ',
    noQuranRecords: 'Құран бойынша прогресс жазбалары әзірге енгізілмеген',
    ayahUnit: 'аят',
    teacherNoteLabel: '🔒 Ұстаз ескертпесі',
    noPersonalNotes: 'Студент бойынша жеке ескертпелер жоқ',
    lockedTeacherNote: '🔒 Ұстаз ескертпесі',

    // Group Screen
    groupLoadError: 'Деректер жүктелмеді',
    lessonSaveError: 'Сабақ мәртебесі сақталмады',
    batchSaveError: 'Кейбір сабақтар сақталмады',
    searchStudentShort: 'Студентті іздеу...',
    markAllCompleted: "Барлық студентке 'Толық' қою",
    allAttended: 'Барлығы қатысты',
    studentLabel: 'Студент',
    todayLessonLabel: 'Бүгінгі сабақ',
    groupStudentsLoadingMsg: 'Студенттер тізімі жүктелуде...',
    groupNoActiveStudents: 'Бұл топта әзірге белсенді студенттер жоқ',
    groupNoMatchingStudents: 'Сәйкес келетін студент табылмады',

    // Statistics
    statsLoadError: 'Статистика деректері жүктелмеді',
    byWeek: 'Апта бойынша',
    byMonth: 'Ай бойынша',
    statsLoadingMsg: 'Статистика жүктелуде...',
    fullyAttended: 'Толық қатысты',
    partiallyAttended: 'Жартылай қатысты',
    didNotComplete: 'Орындамады',
    didNotAttend: 'Қатыспады',
    weeklyReport: 'Апталық қорытынды',
    monthlyReport: 'Айлық қорытынды',
    statsSummaryText: 'Осы кезеңде тіркелген жалпы {count} сабақ нәтижесі бойынша студенттердің қатысу деңгейі',

    // Teacher Quran
    quranJournalTitle: 'Күндік Құран журналы',
    quranJournalSubtitle: 'Жаттау және қайталау',
    journalLoadError: 'Күндік журнал жүктелмеді',
    journalDateLabel: 'Журнал күні',
    allGroupsFilter: 'Барлығы',
    quranJournalHint: 'Әр шәкіртке «Жаттау» және «Қайталау» бөлек жазылады. Басқа күнді таңдасаңыз, сол күннің сақталған тарихы ашылады.',
    journalLoadingMsg: 'Журнал жүктелуде...',
    noActiveStudentsInGroup: 'Бұл топта белсенді шәкірт жоқ',
    memorization: 'Жаттау',
    writeEntry: '+ Жазу',
    qualityAverage: 'Орташа',
    qualityPoor: 'Нашар',

    // Student Home
    dataLoadError: 'Деректер жүктелмеді',
    yourGroup: 'Оқу тобыңыз:',
    teacherTasks: 'Ұстаз берген тапсырмалар',
    studentDataLoadingMsg: 'Деректеріңіз жүктелуде...',
    thisWeek: 'Осы аптада',
    thisMonth: 'Осы айда',
    quranEntries: 'Құран жазбасы',
    myLessonsBtn: 'Менің сабақтарым',
    myQuranProgressBtn: 'Құран ілгерілеуім',
    lessonRecordsEmpty: 'Сабақ жазбалары әзірге енгізілмеген',

    // Student Lessons
    lessonsLoadError: 'Сабақтар жүктелмеді',
    lessonsLoadingMsg: 'Сабақтар тарихы жүктелуде...',
    lessonsHistoryEmpty: 'Сабақтар тарихы әзірге бос',

    // Student Quran
    quranLoadError: 'Құран прогресі жүктелмеді',
    quranLoadingMsg: 'Құран жазбалары жүктелуде...',
    quranRecordsEmpty: 'Құран жазбалары әзірге енгізілмеген',
    surahCount: 'сүре',
    qualityRevision: 'Қайталау',

    // Admin
    teachersTitle: 'Ұстаздар',
    editTeacher: 'Ұстазды өңдеу',
    addTeacher: 'Ұстаз қосу',
    fioLabel: 'ФИО',
    tempPasswordLabel: 'Уақытша құпиясөз',
    cancelEdit: 'Бас тарту',
    activateBtn: 'Белсендіру',
    blockBtn: 'Бұғаттау',
  },
  ru: {
    // Brand
    appName: 'ILM',
    appNameKz: 'Ілім',
    appSubtitle: 'Система управления образованием медресе',
    systemName: 'Система управления образованием медресе',
    motto: '«Образованное поколение — основа благополучного общества»',
    footerText: 'ILM — надежный путь к знаниям',

    // Auth
    login: 'Войти',
    register: 'Регистрация',
    emailOrUsername: 'Электронная почта (логин)',
    password: 'Пароль (не менее 12 символов)',
    confirmPassword: 'Подтвердите пароль',
    fullName: 'ФИО (Полное имя)',
    loginButton: 'Войти',
    registerButton: 'Зарегистрироваться',
    logoutButton: 'Выйти из системы',
    pendingTitle: 'Аккаунт ожидает подтверждения',
    pendingDesc: 'Аккаунт создан. После подтверждения преподавателем или администратором вам будет открыт полный доступ.',
    blockedTitle: 'Аккаунт заблокирован',
    blockedDesc: 'Ваш аккаунт заблокирован. Обратитесь к администрации медресе.',
    refreshStatus: 'Проверить статус',
    emailPlaceholder: 'Email или имя пользователя',
    showPassword: 'Показать пароль',
    hidePassword: 'Скрыть пароль',
    registerTitle: 'Регистрация студента',
    registerSubtitle: 'Присоединиться к образовательной системе ILM',
    fullNamePlaceholder: 'Например: Иванов Иван Иванович',
    emailHint: 'Ваш адрес электронной почты для входа',
    passwordPlaceholder: 'Не менее 12 символов',
    passwordHint: 'Требование безопасности: минимум 12 букв, цифр или символов',
    confirmPasswordPlaceholder: 'Повторите пароль',
    validationFullName: 'Введите полное имя (минимум 2 буквы)',
    validationEmail: 'Введите действительный email (например: student@ilm.kz)',
    validationPasswordLength: 'Пароль должен быть не менее 12 символов',
    validationPasswordMatch: 'Введённые пароли не совпадают',

    // Change Password
    changePasswordTitle: 'Смена пароля',
    changePasswordDesc: 'Для начала работы смените временный пароль.',
    currentPasswordLabel: 'Временный пароль',
    newPasswordLabel: 'Новый пароль (не менее 12 символов)',
    exitButton: 'Выйти',
    errorGeneric: 'Ошибка',

    // Navigation
    home: 'Главная',
    students: 'Студенты',
    stats: 'Статистика',
    profile: 'Профиль',
    lessons: 'Уроки',
    quran: 'Коран',
    ilmAi: 'ILM AI',

    // Common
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

    // Profile
    languageLabel: 'Язык (Тіл)',
    systemVersion: 'Версия системы',
    roleTeacher: 'Преподаватель (Ұстаз)',
    roleStudent: 'Студент (Шәкірт)',
    roleAdmin: 'Администратор (Әкімші)',

    // Header
    greeting: 'Ассаляму алейкум,',
    teacherTitle: 'Устаз',

    // Teacher Dashboard
    statLoadError: 'Не удалось загрузить статистику',
    dataLoadingMsg: 'Загрузка данных...',
    studentCount: 'студентов',

    // Students List
    studentsLoadError: 'Не удалось загрузить список студентов',
    searchStudentPlaceholder: 'Поиск студента по имени...',
    activeTab: 'Активные',
    pendingTab: 'Ожидающие',
    activeStudentsEmpty: 'Активные студенты не найдены',
    pendingStudentsEmpty: 'Нет ожидающих заявок на регистрацию',
    studentsLoadingMsg: 'Загрузка списка студентов...',
    noGroup: 'Без группы',
    rejectConfirm: '— отклонить и удалить заявку?',
    rejectError: 'Не удалось удалить заявку',
    rejectButton: 'Отклонить',
    approveButton: 'Подтвердить',

    // Student Profile
    studentProfileTitle: 'Профиль студента',
    studentLoadError: 'Не удалось загрузить данные студента',
    studentLoadingMsg: 'Загрузка профиля студента...',
    studentNotFound: 'Студент не найден',
    noGroupAssigned: 'Группа не назначена',
    activeStudentStatus: '● Активный студент',
    pendingStudentStatus: '⏳ В ожидании',
    quranMemorizationProgress: 'Прогресс заучивания Корана',
    paraUnit: 'пара',
    paraRemaining: 'Осталось:',
    editNameProgress: 'Изменить имя и прогресс',
    assignTask: 'Дать индивидуальное задание',
    deleteStudentConfirm: '— удалить студента со всеми данными?',
    deleteStudentError: 'Не удалось удалить студента',
    deleteStudentButton: 'Удалить студента',
    attendance: 'Посещаемость',
    totalLessons: 'Всего уроков',
    fullyCompleted: 'Полностью пройдено',
    addNoteTitle: 'Добавить заметку',
    noNotesYet: 'Заметок пока нет. Вы можете оставить заметку с помощью кнопки выше.',
    personalTasks: 'Индивидуальные задания',
    taskCount: 'заданий',
    noTasksAssigned: 'Заданий не задано',
    page: 'стр.',
    lessonCount: 'уроков',
    noLessonRecords: 'Записей уроков пока нет',
    noQuranRecords: 'Записи прогресса Корана пока не внесены',
    ayahUnit: 'аят',
    teacherNoteLabel: '🔒 Заметка преподавателя',
    noPersonalNotes: 'Личных заметок по студенту нет',
    lockedTeacherNote: '🔒 Заметка преподавателя',

    // Group Screen
    groupLoadError: 'Не удалось загрузить данные',
    lessonSaveError: 'Не удалось сохранить статус урока',
    batchSaveError: 'Не удалось сохранить некоторые уроки',
    searchStudentShort: 'Поиск студента...',
    markAllCompleted: "Отметить всех как 'Выполнено'",
    allAttended: 'Все присутствовали',
    studentLabel: 'Студент',
    todayLessonLabel: 'Сегодняшний урок',
    groupStudentsLoadingMsg: 'Загрузка списка студентов...',
    groupNoActiveStudents: 'В этой группе пока нет активных студентов',
    groupNoMatchingStudents: 'Подходящий студент не найден',

    // Statistics
    statsLoadError: 'Не удалось загрузить данные статистики',
    byWeek: 'За неделю',
    byMonth: 'За месяц',
    statsLoadingMsg: 'Загрузка статистики...',
    fullyAttended: 'Полностью присутствовал',
    partiallyAttended: 'Частично присутствовал',
    didNotComplete: 'Не выполнил',
    didNotAttend: 'Не присутствовал',
    weeklyReport: 'Итоги за неделю',
    monthlyReport: 'Итоги за месяц',
    statsSummaryText: 'За данный период по итогам {count} уроков уровень посещаемости студентов составил',

    // Teacher Quran
    quranJournalTitle: 'Ежедневный журнал Корана',
    quranJournalSubtitle: 'Заучивание и повторение',
    journalLoadError: 'Не удалось загрузить журнал',
    journalDateLabel: 'Дата журнала',
    allGroupsFilter: 'Все',
    quranJournalHint: 'Для каждого ученика «Заучивание» и «Повторение» записываются отдельно. При выборе другой даты откроется сохранённая история за тот день.',
    journalLoadingMsg: 'Загрузка журнала...',
    noActiveStudentsInGroup: 'В этой группе нет активных учеников',
    memorization: 'Заучивание',
    writeEntry: '+ Записать',
    qualityAverage: 'Средне',
    qualityPoor: 'Плохо',

    // Student Home
    dataLoadError: 'Не удалось загрузить данные',
    yourGroup: 'Ваша группа:',
    teacherTasks: 'Задания от преподавателя',
    studentDataLoadingMsg: 'Загрузка ваших данных...',
    thisWeek: 'На этой неделе',
    thisMonth: 'В этом месяце',
    quranEntries: 'Записи Корана',
    myLessonsBtn: 'Мои уроки',
    myQuranProgressBtn: 'Прогресс Корана',
    lessonRecordsEmpty: 'Записей уроков пока нет',

    // Student Lessons
    lessonsLoadError: 'Не удалось загрузить уроки',
    lessonsLoadingMsg: 'Загрузка истории уроков...',
    lessonsHistoryEmpty: 'История уроков пока пуста',

    // Student Quran
    quranLoadError: 'Не удалось загрузить прогресс Корана',
    quranLoadingMsg: 'Загрузка записей Корана...',
    quranRecordsEmpty: 'Записей Корана пока нет',
    surahCount: 'сур',
    qualityRevision: 'Повторение',

    // Admin
    teachersTitle: 'Преподаватели',
    editTeacher: 'Редактировать преподавателя',
    addTeacher: 'Добавить преподавателя',
    fioLabel: 'ФИО',
    tempPasswordLabel: 'Временный пароль',
    cancelEdit: 'Отменить',
    activateBtn: 'Активировать',
    blockBtn: 'Заблокировать',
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
