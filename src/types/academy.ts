export type CourseCategory = 'Languages' | 'Technology' | 'Business';

export type BillingUnit = 'month' | 'level' | 'course';

export interface CourseLesson {
  id: string;
  title: string;
  durationMinutes: number;
  type: 'Lecture' | 'Lab' | 'Reading' | 'Assignment';
  summary: string;
  resourceCode: string;
  fileId?: string | null;
  fileName?: string | null;
  fileSizeBytes?: number | null;
  uploadedBy?: string | null;
  uploadedAt?: string | null;
  requiresPdfSubmission?: boolean;
  deadlineAt?: string | null;
  exercisePrompt?: string | null;
}

export interface LabSubmission {
  id: string;
  courseId: string;
  courseCode: string;
  moduleId: string;
  lessonId: string;
  lessonTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  matriculationId: string;
  fileId: string;
  fileName: string;
  fileSizeBytes: number;
  submittedAt: string;
  status: 'submitted' | 'reviewed';
  feedback?: string | null;
}

export interface CourseModule {
  id: string;
  week: number;
  title: string;
  description: string;
  lessons: CourseLesson[];
}

/** A class of a course: one professor, one timetable, one room. */
export interface CourseGroup {
  id: string;
  courseId: string;
  name: string;
  professorId: string | null;
  professorName: string | null;
  schedule: string;
  room: string;
  capacity: number;
  studentCount: number;
  startDate: string | null;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  category: CourseCategory;
  /** free text, e.g. 'A1 → B2' */
  level: string;
  /** names of the professors teaching a group of this course */
  instructor: string;
  /** tuition in centimes (MAD) per billing unit */
  priceCents: number;
  currency: 'MAD';
  billingUnit: BillingUnit;
  durationLabel: string;
  hoursPerWeek: number;
  imageUrl: string | null;
  overview: string;
  outcomes: string[];
  published: boolean;
  groups: CourseGroup[];
  modules: CourseModule[];
}

export type CalendarEventType =
  | 'Lecture'
  | 'Seminar / Lab'
  | 'Exam / Deadline'
  | 'Office Hours'
  | 'Personal Study';

export interface CalendarEvent {
  id: string;
  title: string;
  courseId: string | null;
  courseCode: string | null;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  type: CalendarEventType;
  lecturer: string;
  description: string;
  ownerUserId: string | null;
}

export type ForumCategory = 'Question' | 'Study Group' | 'Resource' | 'Announcement';

export interface ForumReply {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: 'Student' | 'Lecturer';
  body: string;
  createdAt: string;
  endorsed: boolean;
}

export interface ForumThread {
  id: string;
  courseId: string | null;
  courseCode: string;
  title: string;
  category: ForumCategory;
  body: string;
  authorId: string;
  authorName: string;
  authorRole: 'Student' | 'Lecturer';
  createdAt: string;
  upvotes: number;
  upvotedBy: string[];
  pinned: boolean;
  replies: ForumReply[];
}

export interface EnrollmentRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  groupId: string;
  groupName: string;
  groupSchedule: string;
  groupRoom: string;
  professorName: string | null;
  enrolledAt: string;
  completedLessonIds: string[];
}

export type UserRole = 'student' | 'professor' | 'director';

export type AccountStatus = 'pending' | 'active' | 'disabled';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  matriculationId: string;
  /** professors: courses where they teach at least one group */
  teachingCourseIds?: string[];
  teachingGroupIds?: string[];
}

export interface DirectoryUser {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: AccountStatus;
  matriculationId: string;
  createdAt: string;
  approvedAt: string | null;
  approvedBy: string | null;
  requestedCourseId: string | null;
  registrationNote: string | null;
  /** students: one entry per course, with the group they sit in */
  enrollments: { id: string; courseId: string; groupId: string }[];
  /** professors: groups they teach */
  teachingGroupIds: string[];
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  createdAt: string;
  resolvedAt?: string | null;
  resolvedBy?: string | null;
}
