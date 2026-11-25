export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT';

export type AccountStatus = 'PENDING' | 'ACTIVE' | 'BLOCKED';

export type LessonStatus = 'COMPLETED' | 'PARTIAL' | 'NOT_COMPLETED' | 'ABSENT';

export type ProgressType = 'NEW_MEMORIZATION' | 'REVISION';

export type ProgressQuality = 'EXCELLENT' | 'GOOD' | 'NEEDS_WORK';

export interface UserView {
  id: number;
  email: string;
  fullName: string;
  role: Role;
  status: AccountStatus;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudentView {
  id: number;
  email: string;
  fullName: string;
  status: AccountStatus;
  groupCode: 'GROUP_1' | 'GROUP_2' | null;
  memorizedJuz: number;
  reinforcedJuz: number;
  needsRevisionJuz: number;
  targetYears: number | null;
  hasPhoto: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LessonView {
  id: number;
  studentId: number;
  date: string; // YYYY-MM-DD
  status: LessonStatus;
  teacherNote: string | null;
  recordedBy: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProgressView {
  id: number;
  studentId: number;
  date: string; // YYYY-MM-DD
  surah: number;
  ayahFrom: number;
  ayahTo: number;
  pageFrom: number | null;
  pageTo: number | null;
  juz: number | null;
  type: ProgressType;
  quality: ProgressQuality;
  note: string | null;
  recordedBy: number | null;
  createdAt: string;
  updatedAt: string;
  weeklyPageCount: number;
  pages: number[] | null;
  pageCount: number;
  wholeSurah: boolean;
  submittedPageCount: number | null;
}

export interface StudentTaskView {
  id: number;
  studentId: number;
  type: ProgressType;
  pageFrom: number;
  pageTo: number;
  dueDate: string;
  note: string | null;
  completed: boolean;
  assignedBy: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface NoteView {
  id: number;
  studentId: number;
  authorId: number | null;
  text: string;
  createdAt: string;
}

export interface StaffSummary {
  totalStudents: number;
  studentsPerGroup: Record<string, number>;
  today: Record<LessonStatus, number>;
  week: Record<LessonStatus, number>;
  month: Record<LessonStatus, number>;
}

export interface OwnSummary {
  progressEntries: number;
  week: Record<LessonStatus, number>;
  month: Record<LessonStatus, number>;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface GroupChangePayload {
  groupCode: 'GROUP_1' | 'GROUP_2';
}

export interface LessonInputPayload {
  status: LessonStatus;
  teacherNote?: string | null;
}

export interface ProgressInputPayload {
  date: string;
  surah: number;
  ayahFrom: number;
  ayahTo: number;
  pageFrom?: number | null;
  pageTo?: number | null;
  juz?: number | null;
  type: ProgressType;
  quality: ProgressQuality;
  note?: string | null;
  pages?: number[] | null;
  pageCount?: number | null;
  wholeSurah?: boolean;
}

export interface StudentEditPayload {
  fullName: string;
  memorizedJuz: number;
  reinforcedJuz: number;
  needsRevisionJuz: number;
  targetYears: number;
}

export interface StudentCreatePayload {
  fullName: string;
  groupCode: 'GROUP_1' | 'GROUP_2';
  memorizedJuz: number;
  reinforcedJuz: number;
  needsRevisionJuz: number;
  targetYears: number;
}

export interface TaskInputPayload {
  type: ProgressType;
  pageFrom: number;
  pageTo: number;
  dueDate: string;
  note?: string | null;
}

export interface NoteInputPayload {
  text: string;
}

export interface ApiErrorResponse {
  status: number;
  error: string;
  message: string;
  code?: string;
}

export interface AiChatResponse {
  requestId: string;
  answer: string;
  actions: string[];
  model: string;
  readyToConfirm: boolean;
  conversationId: string;
  pendingAction: AiPendingAction | null;
  replayed: boolean;
}

export interface AiPendingAction {
  id: string;
  title: string;
  summary: string;
  expiresAt: string;
}

export interface AiConversationSummary {
  id: string;
  title: string;
  language: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiConversation extends AiConversationSummary {
  messages: { id: number; role: 'user' | 'assistant'; content: string; createdAt: string }[];
  pendingAction: AiPendingAction | null;
}
