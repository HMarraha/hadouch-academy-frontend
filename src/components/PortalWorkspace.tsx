import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FilePlus2,
  FileText,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Search,
  Upload,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { apiRequest, downloadProtectedFile, formatShortDate, todayYmd } from '../lib/format';
import type {
  AuthUser,
  CalendarEvent,
  Course,
  EnrollmentRecord,
  ForumThread,
  LabSubmission,
} from '../types/academy';
import { CalendarView } from './CalendarView';
import { DirectorPanel } from './DirectorPanel';
import { ForumsView } from './ForumsView';
import type { MainView } from './TopBar';

export type PortalTab =
  | 'overview'
  | 'courseware'
  | 'calendar'
  | 'forums'
  | 'students'
  | 'director';

interface ProfessorStudentRow extends EnrollmentRecord {
  matriculationId: string;
  totalLessons: number;
  submissionsCount: number;
}

interface PortalWorkspaceProps {
  user: AuthUser;
  token: string;
  courses: Course[];
  enrollments: EnrollmentRecord[];
  calendarEvents: CalendarEvent[];
  forumThreads: ForumThread[];
  labSubmissions: LabSubmission[];
  initialCourseId?: string | null;
  onNavigateMain: (view: MainView) => void;
  onSignOut: () => void;
  onSubmissionSaved: (submission: LabSubmission) => void;
  onEnrollmentUpdated: (enrollment: EnrollmentRecord) => void;
  onCourseUpdated: (course: Course) => void;
  onCourseDeleted: (courseId: string) => void;
  onEventCreated: (event: CalendarEvent) => void;
  onEventDeleted: (eventId: string) => void;
  onThreadCreated: (thread: ForumThread) => void;
  onThreadUpdated: (thread: ForumThread) => void;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

function formatDeadline(isoOrLocal: string): string {
  if (!isoOrLocal) return '';
  const d = new Date(isoOrLocal);
  if (Number.isNaN(d.getTime())) return isoOrLocal.replace('T', ' ');
  return `${d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })} · ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

export const PortalWorkspace: React.FC<PortalWorkspaceProps> = ({
  user,
  token,
  courses,
  enrollments,
  calendarEvents,
  forumThreads,
  labSubmissions,
  initialCourseId,
  onNavigateMain,
  onSignOut,
  onSubmissionSaved,
  onEnrollmentUpdated,
  onCourseUpdated,
  onCourseDeleted,
  onEventCreated,
  onEventDeleted,
  onThreadCreated,
  onThreadUpdated,
}) => {
  const { t } = useI18n();
  const isDirector = user.role === 'director';
  const isProfessor = user.role === 'professor';
  const isStudent = user.role === 'student';

  // a professor teaches the courses where they have at least one group
  const teachingCourseIds = useMemo(
    () => new Set(isProfessor ? user.teachingCourseIds ?? [] : []),
    [isProfessor, user.teachingCourseIds]
  );
  const teachingGroupIds = useMemo(() => new Set(user.teachingGroupIds ?? []), [user.teachingGroupIds]);

  const teachingCourses = useMemo(
    () => (isProfessor ? courses.filter((c) => teachingCourseIds.has(c.id)) : []),
    [isProfessor, courses, teachingCourseIds]
  );

  // students only see the courses the academy placed them in
  const coursewareCourses = useMemo(() => {
    if (isProfessor) return teachingCourses;
    if (isStudent) {
      const mine = new Set(enrollments.map((e) => e.courseId));
      return courses.filter((c) => mine.has(c.id));
    }
    return courses;
  }, [isProfessor, isStudent, teachingCourses, courses, enrollments]);

  const [activeTab, setActiveTab] = useState<PortalTab>(
    initialCourseId ? 'courseware' : isDirector ? 'director' : 'overview'
  );
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourseId ||
      (isProfessor ? teachingCourses[0]?.id : enrollments[0]?.courseId) ||
      courses[0]?.id ||
      ''
  );
  const [expandedModuleIds, setExpandedModuleIds] = useState<Set<string>>(
    () => new Set()
  );

  // Study file upload & lab exercise composer state (Professor / Director)
  const [coursewareAction, setCoursewareAction] = useState<'none' | 'file' | 'lab'>('none');
  const [coursewareMsg, setCoursewareMsg] = useState<string | null>(null);
  const [coursewareErr, setCoursewareErr] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [fileModuleId, setFileModuleId] = useState('');
  const [fileNewModuleTitle, setFileNewModuleTitle] = useState('');
  const [fileDocTitle, setFileDocTitle] = useState('');
  const [fileDocType, setFileDocType] = useState<'Reading' | 'Lecture' | 'Lab'>('Reading');
  const [fileDocSummary, setFileDocSummary] = useState('');
  const [selectedStudyFile, setSelectedStudyFile] = useState<File | null>(null);

  const [labModuleId, setLabModuleId] = useState('');
  const [labNewModuleTitle, setLabNewModuleTitle] = useState('');
  const [labTitle, setLabTitle] = useState('');
  const [labPrompt, setLabPrompt] = useState('');
  // default deadline: one week from today, 23:59
  const [labDeadline, setLabDeadline] = useState(() => `${todayYmd(new Date(Date.now() + 7 * 86400000))}T23:59`);
  const [selectedLabAttachment, setSelectedLabAttachment] = useState<File | null>(null);

  // Lab submission tracking (Student upload + Professor review)
  const [submittingLessonId, setSubmittingLessonId] = useState<string | null>(null);
  const [expandedSubmissionsLessonId, setExpandedSubmissionsLessonId] = useState<string | null>(null);
  const [reviewFeedbackBySubId, setReviewFeedbackBySubId] = useState<Record<string, string>>({});
  const pdfFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingLessonForUploadRef = useRef<{ courseId: string; lessonId: string } | null>(null);

  // Professor Enrolled Students roster state
  const [studentRows, setStudentRows] = useState<ProfessorStudentRow[]>([]);
  const [studentCourseFilter, setStudentCourseFilter] = useState<string>('ALL');
  const [studentSearch, setStudentSearch] = useState<string>('');

  useEffect(() => {
    if (initialCourseId) {
      if (!isProfessor || teachingCourseIds.has(initialCourseId)) {
        setSelectedCourseId(initialCourseId);
        setActiveTab('courseware');
      }
    }
  }, [initialCourseId, isProfessor, teachingCourseIds]);

  useEffect(() => {
    if (isProfessor) {
      if (
        teachingCourses.length > 0 &&
        !teachingCourses.some((c) => c.id === selectedCourseId)
      ) {
        setSelectedCourseId(teachingCourses[0]!.id);
      }
    } else if (!selectedCourseId && (enrollments[0]?.courseId || courses[0]?.id)) {
      setSelectedCourseId(enrollments[0]?.courseId || courses[0]!.id);
    }
  }, [courses, enrollments, isProfessor, teachingCourses, selectedCourseId]);

  useEffect(() => {
    if ((isProfessor || isDirector) && token && activeTab === 'students') {
      apiRequest<{ students: ProfessorStudentRow[] }>('/api/professor/students', {
        token,
      })
        .then((res) => setStudentRows(res.students))
        .catch(() => {});
    }
  }, [isProfessor, isDirector, token, activeTab]);

  const enrolledMap = useMemo(() => {
    const map = new Map<string, EnrollmentRecord>();
    for (const enr of enrollments) {
      map.set(enr.courseId, enr);
    }
    return map;
  }, [enrollments]);

  const enrolledCourseIds = useMemo(
    () => new Set(enrollments.map((e) => e.courseId)),
    [enrollments]
  );

  const enrolledCourses = useMemo(
    () => courses.filter((c) => enrolledMap.has(c.id)),
    [courses, enrolledMap]
  );

  const activeCourse = useMemo(() => {
    const pool = coursewareCourses;
    return pool.find((c) => c.id === selectedCourseId) ?? pool[0] ?? null;
  }, [coursewareCourses, selectedCourseId]);

  const activeEnrollment = activeCourse ? enrolledMap.get(activeCourse.id) ?? null : null;
  const canManageActiveCourse = Boolean(
    activeCourse && (isDirector || (isProfessor && teachingCourseIds.has(activeCourse.id)))
  );
  const hasLessonAccess = Boolean(canManageActiveCourse || activeEnrollment);

  useEffect(() => {
    if (activeCourse?.modules[0]) {
      setFileModuleId((prev) =>
        activeCourse.modules.some((m) => m.id === prev) || prev === '__NEW__'
          ? prev
          : activeCourse.modules[0]!.id
      );
      setLabModuleId((prev) =>
        activeCourse.modules.some((m) => m.id === prev) || prev === '__NEW__'
          ? prev
          : activeCourse.modules[activeCourse.modules.length - 1]!.id
      );
    }
  }, [activeCourse?.id]);

  function toggleModule(moduleId: string) {
    setExpandedModuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) {
        next.delete(moduleId);
      } else {
        next.add(moduleId);
      }
      return next;
    });
  }

  async function handleToggleLesson(courseId: string, lessonId: string, nextDone: boolean) {
    try {
      const res = await apiRequest<{ enrollment: EnrollmentRecord }>(
        `/api/enrollments/${courseId}/progress`,
        {
          method: 'POST',
          token,
          body: { lessonId, completed: nextDone },
        }
      );
      onEnrollmentUpdated(res.enrollment);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleDownloadStoredFile(fileId: string, fallbackName: string) {
    setCoursewareErr(null);
    try {
      await downloadProtectedFile(fileId, fallbackName, token);
    } catch (err) {
      setCoursewareErr(err instanceof Error ? err.message : 'Download failed.');
    }
  }

  async function handleUploadStudyFile(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCourse) return;
    setCoursewareErr(null);
    setCoursewareMsg(null);
    if (!selectedStudyFile) {
      setCoursewareErr('Please choose a study file to upload.');
      return;
    }
    setUploading(true);
    try {
      const base64 = await readFileAsBase64(selectedStudyFile);
      const res = await apiRequest<{ course: Course }>(`/api/courses/${activeCourse.id}/files`, {
        method: 'POST',
        token,
        body: {
          title: fileDocTitle,
          type: fileDocType,
          summary: fileDocSummary,
          moduleId: fileModuleId === '__NEW__' ? '' : fileModuleId,
          newModuleTitle: fileModuleId === '__NEW__' ? fileNewModuleTitle : '',
          fileName: selectedStudyFile.name,
          mimeType: selectedStudyFile.type || 'application/octet-stream',
          fileDataBase64: base64,
        },
      });
      onCourseUpdated(res.course);
      setCoursewareMsg(`Uploaded "${selectedStudyFile.name}" into ${activeCourse.code}.`);
      setFileDocTitle('');
      setFileDocSummary('');
      setFileNewModuleTitle('');
      setSelectedStudyFile(null);
      setCoursewareAction('none');
    } catch (err) {
      setCoursewareErr(err instanceof Error ? err.message : 'Unable to upload study file.');
    } finally {
      setUploading(false);
    }
  }

  async function handlePublishLab(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCourse) return;
    setCoursewareErr(null);
    setCoursewareMsg(null);
    setUploading(true);
    try {
      let attachmentPayload: {
        fileName?: string;
        mimeType?: string;
        fileDataBase64?: string;
      } = {};
      if (selectedLabAttachment) {
        const base64 = await readFileAsBase64(selectedLabAttachment);
        attachmentPayload = {
          fileName: selectedLabAttachment.name,
          mimeType: selectedLabAttachment.type || 'application/pdf',
          fileDataBase64: base64,
        };
      }

      const res = await apiRequest<{ course: Course; event: CalendarEvent }>(
        `/api/courses/${activeCourse.id}/labs`,
        {
          method: 'POST',
          token,
          body: {
            title: labTitle,
            exercisePrompt: labPrompt,
            deadlineAt: labDeadline,
            moduleId: labModuleId === '__NEW__' ? '' : labModuleId,
            newModuleTitle: labModuleId === '__NEW__' ? labNewModuleTitle : '',
            ...attachmentPayload,
          },
        }
      );
      onCourseUpdated(res.course);
      onEventCreated(res.event);
      setCoursewareMsg(
        `Published lab "${labTitle}" with PDF deadline (${formatDeadline(labDeadline)}).`
      );
      setLabTitle('');
      setLabPrompt('');
      setLabNewModuleTitle('');
      setSelectedLabAttachment(null);
      setCoursewareAction('none');
    } catch (err) {
      setCoursewareErr(err instanceof Error ? err.message : 'Unable to publish lab.');
    } finally {
      setUploading(false);
    }
  }

  function triggerStudentPdfPicker(courseId: string, lessonId: string) {
    pendingLessonForUploadRef.current = { courseId, lessonId };
    if (pdfFileInputRef.current) {
      pdfFileInputRef.current.value = '';
      pdfFileInputRef.current.click();
    }
  }

  async function handleStudentPdfSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const target = pendingLessonForUploadRef.current;
    if (!file || !target) return;

    setCoursewareErr(null);
    setCoursewareMsg(null);
    setSubmittingLessonId(target.lessonId);
    try {
      const base64 = await readFileAsBase64(file);
      const res = await apiRequest<{ submission: LabSubmission }>(
        `/api/courses/${target.courseId}/lessons/${target.lessonId}/submissions`,
        {
          method: 'POST',
          token,
          body: {
            fileName: file.name,
            fileDataBase64: base64,
          },
        }
      );
      onSubmissionSaved(res.submission);
      setCoursewareMsg(`Submitted PDF "${res.submission.fileName}" for evaluation.`);
    } catch (err) {
      setCoursewareErr(err instanceof Error ? err.message : 'Failed to upload PDF solution.');
    } finally {
      setSubmittingLessonId(null);
      pendingLessonForUploadRef.current = null;
    }
  }

  async function handleReviewSubmission(submissionId: string) {
    setCoursewareErr(null);
    try {
      const feedback = reviewFeedbackBySubId[submissionId] ?? '';
      const res = await apiRequest<{ submission: LabSubmission }>(
        `/api/submissions/${submissionId}`,
        {
          method: 'PATCH',
          token,
          body: { feedback },
        }
      );
      onSubmissionSaved(res.submission);
      setCoursewareMsg(`Marked ${res.submission.studentName}'s PDF submission as reviewed.`);
    } catch (err) {
      setCoursewareErr(err instanceof Error ? err.message : 'Failed to review submission.');
    }
  }

  const upcomingEvents = useMemo(() => {
    const scopeIds = isProfessor ? teachingCourseIds : enrolledCourseIds;
    return [...calendarEvents]
      .filter((evt) => {
        if (evt.date < todayYmd()) return false;
        if (isDirector) return true;
        return (
          evt.ownerUserId === user.id ||
          (evt.courseId !== null && scopeIds.has(evt.courseId))
        );
      })
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))
      .slice(0, 5);
  }, [calendarEvents, isDirector, isProfessor, user.id, teachingCourseIds, enrolledCourseIds]);

  const recentForumThreads = useMemo(() => {
    const scopeIds = isProfessor ? teachingCourseIds : enrolledCourseIds;
    return forumThreads
      .filter((thread) => {
        if (isDirector) return true;
        return thread.courseId !== null && scopeIds.has(thread.courseId);
      })
      .slice(0, 4);
  }, [forumThreads, isDirector, isProfessor, teachingCourseIds, enrolledCourseIds]);

  const filteredStudentRows = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return studentRows.filter((row) => {
      const matchesCourse =
        studentCourseFilter === 'ALL' || row.courseId === studentCourseFilter;
      const matchesQuery =
        !q ||
        row.userName.toLowerCase().includes(q) ||
        row.userEmail.toLowerCase().includes(q) ||
        row.matriculationId.toLowerCase().includes(q) ||
        row.courseCode.toLowerCase().includes(q);
      return matchesCourse && matchesQuery;
    });
  }, [studentRows, studentCourseFilter, studentSearch]);

  const headerCourseCount = isProfessor
    ? `${teachingGroupIds.size} ${t.portal.teachingGroups}`
    : isDirector
    ? `${courses.length} ${t.portal.coursesLabel}`
    : `${enrollments.length} ${t.portal.activeSeminars}`;

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-8">
      {/* Hidden shared PDF file input for student lab exercise submissions */}
      <input
        ref={pdfFileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleStudentPdfSelected}
      />

      {/* Portal header */}
      <div className="bg-white border border-[#E2E6EE] rounded-xl px-6 py-5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-[#1B4396]">{t.portal.kicker}</div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] mt-0.5">
            {t.portal.welcomePrefix} {user.name}
          </h1>
          <div className="text-xs text-[#475569] mt-1 font-mono">
            @{user.username} · {user.matriculationId} ·{' '}
            {isDirector
              ? t.portal.roleDirector
              : isProfessor
              ? t.portal.roleProfessor
              : t.portal.roleStudent}{' '}
            · {headerCourseCount}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigateMain('courses')}
            className="px-4 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8F9FB] border border-[#D8DFE9] rounded-lg hover:bg-[#EFF2F7] cursor-pointer"
          >
            {t.portal.browseCatalog}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            {t.portal.signOut}
          </button>
        </div>
      </div>

      {/* Main Sidebar + Viewport Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-[#E2E6EE] rounded-xl p-3 space-y-1">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#1B4396] text-white'
                : 'text-[#334155] hover:bg-[#F1F4F9]'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.portal.tabOverview}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('courseware')}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'courseware'
                ? 'bg-[#1B4396] text-white'
                : 'text-[#334155] hover:bg-[#F1F4F9]'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.portal.tabCourseware}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'calendar'
                ? 'bg-[#1B4396] text-white'
                : 'text-[#334155] hover:bg-[#F1F4F9]'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.portal.tabCalendar}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('forums')}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'forums'
                ? 'bg-[#1B4396] text-white'
                : 'text-[#334155] hover:bg-[#F1F4F9]'
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.portal.tabForums}</span>
          </button>

          {(isProfessor || isDirector) && (
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'students'
                  ? 'bg-[#1B4396] text-white'
                  : 'text-[#334155] hover:bg-[#F1F4F9]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.portal.tabStudents}</span>
            </button>
          )}

          {isDirector && (
            <button
              type="button"
              onClick={() => setActiveTab('director')}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'director'
                  ? 'bg-[#1B4396] text-white'
                  : 'text-[#334155] hover:bg-[#F1F4F9]'
              }`}
            >
              <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.portal.tabDirector}</span>
            </button>
          )}
        </aside>

        {/* Main Content Viewport */}
        <div className="lg:col-span-9 space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <>
              {isProfessor ? (
                /* Professor: Courses Taught Only */
                <div className="bg-white border border-[#E2E6EE] rounded-xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        {t.portal.coursesYouTeachTitle}
                      </h2>
                      <p className="text-xs text-[#475569] mt-0.5">
                        {t.portal.coursesYouTeachDesc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('students')}
                      className="text-xs font-semibold text-[#1B4396] hover:underline cursor-pointer"
                    >
                      {t.portal.tabStudents}
                    </button>
                  </div>

                  {teachingCourses.length === 0 ? (
                    <div className="py-8 px-4 text-center bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg">
                      <GraduationCap className="w-8 h-8 text-[#1B4396] mx-auto mb-2" aria-hidden="true" />
                      <h3 className="font-display text-base font-semibold text-[#0F172A]">
                        {t.portal.noTeachingCoursesTitle}
                      </h3>
                      <p className="text-xs text-[#475569] mt-1 max-w-md mx-auto">
                        {t.portal.noTeachingCoursesDesc}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E6EE] border border-[#E2E6EE] rounded-lg">
                      {teachingCourses.map((course) => {
                        const totalUnits = course.modules.reduce(
                          (sum, m) => sum + m.lessons.length,
                          0
                        );
                        const myGroups = course.groups.filter((g) => teachingGroupIds.has(g.id));
                        const myStudents = myGroups.reduce((sum, g) => sum + g.studentCount, 0);
                        return (
                          <div
                            key={course.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-mono text-[#1B4396]">
                                {course.level} · {myStudents} {t.portal.studentsLabel} · {totalUnits}{' '}
                                {t.portal.units}
                              </div>
                              <h3 className="text-sm font-semibold text-[#0F172A] truncate mt-0.5">
                                {course.title}
                              </h3>
                              {myGroups.map((g) => (
                                <div key={g.id} className="text-[11px] font-mono text-[#475569] mt-1">
                                  {g.name} · {g.schedule} · {g.room} · {g.studentCount}/{g.capacity}
                                </div>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCourseId(course.id);
                                setActiveTab('courseware');
                              }}
                              className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] shrink-0 cursor-pointer"
                            >
                              {t.portal.openCourseware}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Student: the courses and groups the academy placed them in */}
                  {!isDirector && (
                  <div className="bg-white border border-[#E2E6EE] rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        {t.portal.enrolledSeminars}
                      </h2>
                    </div>

                    {enrolledCourses.length === 0 ? (
                      <div className="py-8 px-4 text-center bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg">
                        <GraduationCap className="w-8 h-8 text-[#1B4396] mx-auto mb-2" aria-hidden="true" />
                        <h3 className="font-display text-base font-semibold text-[#0F172A]">
                          {t.portal.noEnrollmentsTitle}
                        </h3>
                        <p className="text-xs text-[#475569] mt-1 max-w-md mx-auto mb-4">
                          {t.portal.noEnrollmentsDesc}
                        </p>
                        {isStudent && (
                          <button
                            type="button"
                            onClick={() => onNavigateMain('contact')}
                            className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] cursor-pointer"
                          >
                            {t.portal.exploreBtn}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E2E6EE] border border-[#E2E6EE] rounded-lg">
                        {enrolledCourses.map((course) => {
                          const enrollment = enrolledMap.get(course.id)!;
                          const totalLessons = course.modules.reduce(
                            (sum, m) => sum + m.lessons.length,
                            0
                          );
                          const completedCount = enrollment.completedLessonIds.length;
                          const pct =
                            totalLessons > 0
                              ? Math.round((completedCount / totalLessons) * 100)
                              : 0;

                          return (
                            <div
                              key={course.id}
                              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-mono text-[#1B4396]">{course.level}</div>
                                <h3 className="text-sm font-semibold text-[#0F172A] truncate">
                                  {course.title}
                                </h3>
                                <div className="text-[11px] text-[#475569] mt-1">
                                  <span className="font-semibold text-[#0F172A]">{enrollment.groupName}</span> ·{' '}
                                  {enrollment.groupSchedule} · {enrollment.groupRoom} ·{' '}
                                  {t.portal.professorLabel}: {enrollment.professorName ?? t.portal.notAssigned}
                                </div>
                                <div className="mt-2 flex items-center gap-3">
                                  <div className="w-40 h-2 bg-[#E2E6EE] rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-[#1B4396]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="font-mono text-xs text-[#475569] tabular-nums">
                                    {completedCount}/{totalLessons} {t.portal.units} ({pct}%)
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCourseId(course.id);
                                  setActiveTab('courseware');
                                }}
                                className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] shrink-0 cursor-pointer"
                              >
                                {t.portal.openCourseware}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  )}

                </>
              )}

              {/* Upcoming Schedule & Recent Forum Activity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E2E6EE] rounded-xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-base font-bold text-[#0F172A]">
                      {t.portal.upcomingTimetable}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('calendar')}
                      className="text-xs font-semibold text-[#1B4396] hover:underline cursor-pointer"
                    >
                      {t.portal.fullCalendar}
                    </button>
                  </div>

                  {upcomingEvents.length === 0 ? (
                    <p className="text-xs text-[#64748B]">{t.portal.upcomingEmpty}</p>
                  ) : (
                    <div className="divide-y divide-[#E2E6EE]">
                      {upcomingEvents.map((evt) => (
                        <div key={evt.id} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between text-[11px] font-mono text-[#475569]">
                            <span className="text-[#1B4396] font-semibold">
                              {evt.courseCode || evt.type}
                            </span>
                            <span className="tabular-nums">
                              {formatShortDate(evt.date)} · {evt.startTime}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-[#0F172A] mt-0.5">
                            {evt.title}
                          </div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">
                            {evt.location}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#E2E6EE] rounded-xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-base font-bold text-[#0F172A]">
                      {t.portal.recentForums}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('forums')}
                      className="text-xs font-semibold text-[#1B4396] hover:underline cursor-pointer"
                    >
                      {t.portal.openForums}
                    </button>
                  </div>

                  {recentForumThreads.length === 0 ? (
                    <p className="text-xs text-[#64748B]">{t.portal.recentForumsEmpty}</p>
                  ) : (
                    <div className="divide-y divide-[#E2E6EE]">
                      {recentForumThreads.map((thread) => (
                        <div key={thread.id} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between text-[11px] font-mono text-[#475569]">
                            <span className="text-[#1B4396] font-semibold">
                              {thread.courseCode}
                            </span>
                            <span className="tabular-nums">
                              {thread.replies.length} {t.portal.replies}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-[#0F172A] mt-0.5 line-clamp-1">
                            {thread.title}
                          </div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">
                            {thread.authorName} · {thread.category}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: COURSEWARE & MODULES */}
          {activeTab === 'courseware' && (
            activeCourse ? (
              <div className="bg-white border border-[#E2E6EE] rounded-xl overflow-hidden">
                <div className="px-6 py-4 bg-[#F8F9FB] border-b border-[#E2E6EE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <label htmlFor="portal-course-select" className="text-xs font-semibold text-[#475569] shrink-0">
                      {t.portal.activeSeminarLabel}
                    </label>
                    <select
                      id="portal-course-select"
                      value={activeCourse.id}
                      onChange={(e) => {
                        setSelectedCourseId(e.target.value);
                        setCoursewareAction('none');
                        setCoursewareMsg(null);
                        setCoursewareErr(null);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                    >
                      {coursewareCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {canManageActiveCourse ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4396]">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      {t.portal.professorCourseBadge}
                    </span>
                  ) : activeEnrollment ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      {t.portal.fullAccessUnlocked}
                    </span>
                  ) : null}
                </div>

                <div className="p-6 space-y-6">
                  <div>
                    <div className="text-xs font-mono text-[#1B4396]">
                      {activeCourse.level}
                      {activeEnrollment
                        ? ` · ${activeEnrollment.groupName} · ${activeEnrollment.professorName ?? t.portal.notAssigned}`
                        : activeCourse.instructor
                        ? ` · ${activeCourse.instructor}`
                        : ''}
                    </div>
                    <h2 className="font-display text-2xl font-bold text-[#0F172A] mt-1">
                      {activeCourse.title}
                    </h2>
                    <p className="text-sm text-[#475569] mt-2 leading-relaxed">
                      {activeCourse.overview}
                    </p>
                  </div>

                  {coursewareMsg && (
                    <div className="px-4 py-2.5 text-xs text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg">
                      {coursewareMsg}
                    </div>
                  )}
                  {coursewareErr && (
                    <div className="px-4 py-2.5 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
                      {coursewareErr}
                    </div>
                  )}

                  {/* Modules Header + Professor Upload File / Add Lab Buttons */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        {t.portal.modulesAndFiles}
                      </h3>

                      {canManageActiveCourse && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setCoursewareAction((prev) => (prev === 'file' ? 'none' : 'file'))
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                              coursewareAction === 'file'
                                ? 'bg-[#1B4396] text-white border-[#1B4396]'
                                : 'bg-white text-[#1B4396] border-[#BFDBFE] hover:bg-[#EFF6FF]'
                            }`}
                          >
                            <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.portal.uploadFileBtn}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setCoursewareAction((prev) => (prev === 'lab' ? 'none' : 'lab'))
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                              coursewareAction === 'lab'
                                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                                : 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4] hover:bg-[#CCFBF1]'
                            }`}
                          >
                            <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.portal.addLabBtn}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Professor Form: Upload Study File */}
                    {canManageActiveCourse && coursewareAction === 'file' && (
                      <form
                        onSubmit={handleUploadStudyFile}
                        className="p-5 bg-[#F8F9FB] border border-[#BFDBFE] rounded-xl space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-[#0F172A]">
                            {t.portal.uploadFileTitle}
                          </h4>
                          <button
                            type="button"
                            onClick={() => setCoursewareAction('none')}
                            className="text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                          >
                            {t.portal.cancel}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                              {t.portal.selectModuleLabel}
                            </label>
                            <select
                              value={fileModuleId}
                              onChange={(e) => setFileModuleId(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg"
                            >
                              {activeCourse.modules.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {t.portal.week} {m.week} · {m.title}
                                </option>
                              ))}
                              <option value="__NEW__">{t.portal.newModuleOption}</option>
                            </select>
                          </div>

                          {fileModuleId === '__NEW__' ? (
                            <div>
                              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                                {t.portal.newModuleTitleLabel}
                              </label>
                              <input
                                type="text"
                                required
                                minLength={3}
                                value={fileNewModuleTitle}
                                onChange={(e) => setFileNewModuleTitle(e.target.value)}
                                placeholder="Module 04 · Fault-Tolerant Replication"
                                className="w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg"
                              />
                            </div>
                          ) : (
                            <div>
                              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                                {t.portal.docTypeLabel}
                              </label>
                              <select
                                value={fileDocType}
                                onChange={(e) =>
                                  setFileDocType(e.target.value as 'Reading' | 'Lecture' | 'Lab')
                                }
                                className="w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg"
                              >
                                <option value="Reading">Reading</option>
                                <option value="Lecture">Lecture</option>
                                <option value="Lab">Lab</option>
                              </select>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                              {t.portal.docTitleLabel}
                            </label>
                            <input
                              type="text"
                              required
                              minLength={3}
                              value={fileDocTitle}
                              onChange={(e) => setFileDocTitle(e.target.value)}
                              placeholder="Week 3 Annotated Lecture Slides"
                              className="w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                              {t.portal.docSummaryLabel}
                            </label>
                            <input
                              type="text"
                              value={fileDocSummary}
                              onChange={(e) => setFileDocSummary(e.target.value)}
                              placeholder="Key proofs, examples, and exam references."
                              className="w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                            {t.portal.chooseFileLabel}
                          </label>
                          <input
                            type="file"
                            required
                            accept=".pdf,.txt,.md,.csv,.zip,.doc,.docx"
                            onChange={(e) => setSelectedStudyFile(e.target.files?.[0] ?? null)}
                            className="w-full text-xs file:me-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[#BFDBFE] file:bg-[#EFF6FF] file:text-[#1B4396] file:font-semibold file:cursor-pointer"
                          />
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={uploading}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] disabled:opacity-60 cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{uploading ? t.portalLogin.verifying : t.portal.uploadSubmitBtn}</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Professor Form: Add Lab & Exercise with PDF Deadline */}
                    {canManageActiveCourse && coursewareAction === 'lab' && (
                      <form
                        onSubmit={handlePublishLab}
                        className="p-5 bg-[#F0FDFA] border border-[#99F6E4] rounded-xl space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-[#0F172A]">
                            {t.portal.addLabTitle}
                          </h4>
                          <button
                            type="button"
                            onClick={() => setCoursewareAction('none')}
                            className="text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                          >
                            {t.portal.cancel}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          <div>
                            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                              {t.portal.selectModuleLabel}
                            </label>
                            <select
                              value={labModuleId}
                              onChange={(e) => setLabModuleId(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg"
                            >
                              {activeCourse.modules.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {t.portal.week} {m.week} · {m.title}
                                </option>
                              ))}
                              <option value="__NEW__">{t.portal.newModuleOption}</option>
                            </select>
                          </div>

                          {labModuleId === '__NEW__' ? (
                            <div>
                              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                                {t.portal.newModuleTitleLabel}
                              </label>
                              <input
                                type="text"
                                required
                                minLength={3}
                                value={labNewModuleTitle}
                                onChange={(e) => setLabNewModuleTitle(e.target.value)}
                                placeholder="Module 04 · Evaluated Lab Work"
                                className="w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg"
                              />
                            </div>
                          ) : (
                            <div>
                              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                                {t.portal.labDeadlineLabel}
                              </label>
                              <input
                                type="datetime-local"
                                required
                                value={labDeadline}
                                onChange={(e) => setLabDeadline(e.target.value)}
                                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#D8DFE9] rounded-lg"
                              />
                            </div>
                          )}
                        </div>

                        {labModuleId === '__NEW__' && (
                          <div>
                            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                              {t.portal.labDeadlineLabel}
                            </label>
                            <input
                              type="datetime-local"
                              required
                              value={labDeadline}
                              onChange={(e) => setLabDeadline(e.target.value)}
                              className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#D8DFE9] rounded-lg"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                            {t.portal.labTitleLabel}
                          </label>
                          <input
                            type="text"
                            required
                            minLength={3}
                            value={labTitle}
                            onChange={(e) => setLabTitle(e.target.value)}
                            placeholder="Lab 3: Consensus Failure & Recovery Exercise"
                            className="w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                            {t.portal.labPromptLabel}
                          </label>
                          <textarea
                            required
                            minLength={10}
                            rows={3}
                            value={labPrompt}
                            onChange={(e) => setLabPrompt(e.target.value)}
                            placeholder="Describe the lab exercise tasks and state clearly what students must submit as a single PDF report before the deadline..."
                            className="w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                            {t.portal.labOptionalFileLabel}
                          </label>
                          <input
                            type="file"
                            accept=".pdf,.txt,.md,.csv,.zip,.doc,.docx"
                            onChange={(e) => setSelectedLabAttachment(e.target.files?.[0] ?? null)}
                            className="w-full text-xs file:me-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#99F6E4] file:bg-white file:text-[#0F766E] file:font-semibold file:cursor-pointer"
                          />
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={uploading}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#0D5F59] disabled:opacity-60 cursor-pointer"
                          >
                            <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{uploading ? t.portalLogin.verifying : t.portal.publishLabBtn}</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Modules List */}
                    {activeCourse.modules.map((mod) => {
                      const isOpen =
                        expandedModuleIds.size === 0 || expandedModuleIds.has(mod.id);
                      return (
                        <div
                          key={mod.id}
                          className="border border-[#E2E6EE] rounded-lg overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => toggleModule(mod.id)}
                            className="w-full px-4 py-3.5 bg-[#F8F9FB] flex items-center justify-between gap-4 text-left hover:bg-[#EFF2F7] transition-colors cursor-pointer"
                          >
                            <div>
                              <div className="text-[11px] font-mono text-[#1B4396]">
                                {t.portal.week} {mod.week}
                              </div>
                              <div className="text-sm font-semibold text-[#0F172A]">
                                {mod.title}
                              </div>
                            </div>
                            {isOpen ? (
                              <ChevronDown className="w-4 h-4 text-[#475569]" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-[#475569]" />
                            )}
                          </button>

                          {isOpen && (
                            <div className="divide-y divide-[#E2E6EE]">
                              {mod.lessons.map((lesson) => {
                                const isCompleted =
                                  activeEnrollment?.completedLessonIds.includes(lesson.id) ??
                                  false;
                                const isPdfExercise = Boolean(
                                  lesson.requiresPdfSubmission ||
                                    lesson.type === 'Lab' ||
                                    lesson.type === 'Assignment'
                                );
                                const deadlineMs = lesson.deadlineAt
                                  ? new Date(lesson.deadlineAt).getTime()
                                  : null;
                                const isPastDeadline =
                                  deadlineMs !== null &&
                                  !Number.isNaN(deadlineMs) &&
                                  Date.now() > deadlineMs;

                                const lessonSubmissions = labSubmissions.filter(
                                  (s) => s.lessonId === lesson.id
                                );
                                const mySubmission = lessonSubmissions.find(
                                  (s) => s.studentId === user.id
                                );
                                const isExpandedSubs = expandedSubmissionsLessonId === lesson.id;

                                return (
                                  <div key={lesson.id} className="px-4 py-3.5 space-y-3">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                      <div className="flex items-start gap-3">
                                        {isStudent && (
                                          <input
                                            type="checkbox"
                                            disabled={!activeEnrollment}
                                            checked={isCompleted}
                                            onChange={(e) =>
                                              handleToggleLesson(
                                                activeCourse.id,
                                                lesson.id,
                                                e.target.checked
                                              )
                                            }
                                            aria-label={`Mark ${lesson.title} completed`}
                                            className="mt-1 accent-[#1B4396] cursor-pointer disabled:cursor-not-allowed"
                                          />
                                        )}
                                        <div>
                                          <div
                                            className={`text-sm font-medium ${
                                              isCompleted
                                                ? 'line-through text-[#64748B]'
                                                : 'text-[#0F172A]'
                                            }`}
                                          >
                                            {lesson.title}
                                          </div>
                                          <div className="text-xs text-[#475569] mt-0.5">
                                            {lesson.summary}
                                          </div>
                                          {lesson.uploadedBy && (
                                            <div className="text-[11px] font-mono text-[#64748B] mt-1">
                                              {lesson.uploadedBy}
                                              {lesson.fileSizeBytes
                                                ? ` · ${Math.max(1, Math.round(lesson.fileSizeBytes / 1024))} KB`
                                                : ''}
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-3 ps-7 sm:ps-0 shrink-0">
                                        <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                                          {lesson.type} · {lesson.durationMinutes}m
                                        </span>

                                        {hasLessonAccess && lesson.fileId ? (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleDownloadStoredFile(lesson.fileId!, lesson.fileName || lesson.resourceCode)
                                            }
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono font-medium text-[#1B4396] bg-[#EFF6FF] border border-[#BFDBFE] rounded hover:bg-[#DBEAFE] cursor-pointer"
                                          >
                                            <Download className="w-3 h-3" aria-hidden="true" />
                                            <span>{lesson.fileName || lesson.resourceCode}</span>
                                          </button>
                                        ) : !hasLessonAccess ? (
                                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#94A3B8]">
                                            <FileText className="w-3 h-3" aria-hidden="true" />
                                            {t.portal.locked}
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>

                                    {/* Lab Exercise Prompt, PDF Deadline, and Student Upload / Professor Review */}
                                    {isPdfExercise && hasLessonAccess && (
                                      <div className="ms-0 sm:ms-7 p-3.5 bg-[#FAFBFD] border border-[#E2E6EE] rounded-lg space-y-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E]">
                                            <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>{t.portal.pdfSubmissionRequired}</span>
                                          </span>

                                          {lesson.deadlineAt && (
                                            <span
                                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-mono font-semibold rounded border ${
                                                isPastDeadline
                                                  ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                                                  : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                                              }`}
                                            >
                                              {isPastDeadline ? (
                                                <AlertCircle className="w-3 h-3" aria-hidden="true" />
                                              ) : (
                                                <Clock className="w-3 h-3" aria-hidden="true" />
                                              )}
                                              <span>
                                                {t.portal.deadlineLabel}: {formatDeadline(lesson.deadlineAt)} ·{' '}
                                                {isPastDeadline
                                                  ? t.portal.deadlinePassed
                                                  : t.portal.deadlineOpen}
                                              </span>
                                            </span>
                                          )}
                                        </div>

                                        {lesson.exercisePrompt && (
                                          <p className="text-xs text-[#334155] leading-relaxed">
                                            {lesson.exercisePrompt}
                                          </p>
                                        )}

                                        {/* Student PDF Submission Box */}
                                        {isStudent && activeEnrollment && (
                                          <div className="pt-2 border-t border-[#E2E6EE] flex flex-wrap items-center justify-between gap-3">
                                            {mySubmission ? (
                                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                                <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                  <span>
                                                    {t.portal.yourSubmissionLabel}: {mySubmission.fileName}
                                                  </span>
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleDownloadStoredFile(
                                                      mySubmission.fileId,
                                                      mySubmission.fileName
                                                    )
                                                  }
                                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-[#1B4396] bg-[#EFF6FF] border border-[#BFDBFE] rounded hover:bg-[#DBEAFE] cursor-pointer"
                                                >
                                                  <Download className="w-3 h-3" aria-hidden="true" />
                                                  {t.portal.downloadPdfBtn}
                                                </button>
                                                {mySubmission.status === 'reviewed' && (
                                                  <span className="text-[11px] font-semibold text-[#15803D]">
                                                    · {t.portal.reviewedLabel}
                                                    {mySubmission.feedback
                                                      ? `: ${mySubmission.feedback}`
                                                      : ''}
                                                  </span>
                                                )}
                                              </div>
                                            ) : (
                                              <span className="text-[11px] text-[#64748B]">
                                                PDF format (.pdf) · max 8 MB
                                              </span>
                                            )}

                                            {!isPastDeadline && (
                                              <button
                                                type="button"
                                                disabled={submittingLessonId === lesson.id}
                                                onClick={() =>
                                                  triggerStudentPdfPicker(activeCourse.id, lesson.id)
                                                }
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] disabled:opacity-60 cursor-pointer"
                                              >
                                                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>
                                                  {submittingLessonId === lesson.id
                                                    ? t.portalLogin.verifying
                                                    : mySubmission
                                                    ? t.portal.replacePdfBtn
                                                    : t.portal.uploadPdfBtn}
                                                </span>
                                              </button>
                                            )}
                                          </div>
                                        )}

                                        {/* Professor Student Submissions Inspector */}
                                        {canManageActiveCourse && (
                                          <div className="pt-2 border-t border-[#E2E6EE]">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setExpandedSubmissionsLessonId((prev) =>
                                                  prev === lesson.id ? null : lesson.id
                                                )
                                              }
                                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4396] hover:underline cursor-pointer"
                                            >
                                              <Users className="w-3.5 h-3.5" aria-hidden="true" />
                                              <span>
                                                {t.portal.studentSubmissionsTitle} ({lessonSubmissions.length})
                                              </span>
                                            </button>

                                            {isExpandedSubs && (
                                              <div className="mt-2.5 space-y-2">
                                                {lessonSubmissions.length === 0 ? (
                                                  <p className="text-xs text-[#64748B]">
                                                    No student PDF submissions received yet.
                                                  </p>
                                                ) : (
                                                  lessonSubmissions.map((sub) => (
                                                    <div
                                                      key={sub.id}
                                                      className="p-3 bg-white border border-[#E2E6EE] rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                                                    >
                                                      <div>
                                                        <div className="font-semibold text-[#0F172A]">
                                                          {sub.studentName}{' '}
                                                          <span className="font-mono text-[11px] text-[#64748B]">
                                                            · {sub.matriculationId}
                                                          </span>
                                                        </div>
                                                        <div className="text-[11px] font-mono text-[#475569] mt-0.5">
                                                          {sub.fileName} · {formatShortDate(sub.submittedAt)} ·{' '}
                                                          <span
                                                            className={
                                                              sub.status === 'reviewed'
                                                                ? 'text-[#15803D] font-semibold'
                                                                : 'text-[#B45309] font-semibold'
                                                            }
                                                          >
                                                            {sub.status === 'reviewed'
                                                              ? t.portal.reviewedLabel
                                                              : t.portal.submittedLabel}
                                                          </span>
                                                        </div>
                                                      </div>

                                                      <div className="flex flex-wrap items-center gap-2">
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            handleDownloadStoredFile(
                                                              sub.fileId,
                                                              sub.fileName
                                                            )
                                                          }
                                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-semibold text-[#1B4396] bg-[#EFF6FF] border border-[#BFDBFE] rounded hover:bg-[#DBEAFE] cursor-pointer"
                                                        >
                                                          <Download className="w-3 h-3" aria-hidden="true" />
                                                          {t.portal.downloadPdfBtn}
                                                        </button>

                                                        {sub.status !== 'reviewed' && (
                                                          <>
                                                            <input
                                                              type="text"
                                                              value={reviewFeedbackBySubId[sub.id] ?? ''}
                                                              onChange={(e) =>
                                                                setReviewFeedbackBySubId((prev) => ({
                                                                  ...prev,
                                                                  [sub.id]: e.target.value,
                                                                }))
                                                              }
                                                              placeholder={t.portal.feedbackPlaceholder}
                                                              className="px-2 py-1 text-[11px] border border-[#D8DFE9] rounded w-40"
                                                            />
                                                            <button
                                                              type="button"
                                                              onClick={() => handleReviewSubmission(sub.id)}
                                                              className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#15803D] rounded hover:bg-[#166534] cursor-pointer"
                                                            >
                                                              {t.portal.markReviewedBtn}
                                                            </button>
                                                          </>
                                                        )}
                                                      </div>
                                                    </div>
                                                  ))
                                                )}
                                              </div>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-[#E2E6EE] rounded-xl p-8 text-center">
                <GraduationCap className="w-8 h-8 text-[#1B4396] mx-auto mb-2" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  {t.portal.noTeachingCoursesTitle}
                </h2>
                <p className="text-xs text-[#475569] mt-1">{t.portal.noTeachingCoursesDesc}</p>
              </div>
            )
          )}

          {/* TAB 3: ACADEMIC CALENDAR (INSIDE PORTAL) */}
          {activeTab === 'calendar' && (
            <CalendarView
              embedded
              events={calendarEvents}
              courses={courses}
              enrolledCourseIds={enrolledCourseIds}
              teachingCourseIds={teachingCourseIds}
              user={user}
              token={token}
              onEventCreated={onEventCreated}
              onEventDeleted={onEventDeleted}
              onRequireAuth={onSignOut}
            />
          )}

          {/* TAB 4: STUDENT & LECTURER FORUMS (INSIDE PORTAL) */}
          {activeTab === 'forums' && (
            <ForumsView
              embedded
              threads={forumThreads}
              courses={courses}
              enrolledCourseIds={enrolledCourseIds}
              teachingCourseIds={teachingCourseIds}
              user={user}
              token={token}
              onThreadCreated={onThreadCreated}
              onThreadUpdated={onThreadUpdated}
              onRequireAuth={onSignOut}
            />
          )}

          {/* TAB 6: ENROLLED STUDENTS LIST (PROFESSOR & DIRECTOR) */}
          {activeTab === 'students' && (isProfessor || isDirector) && (
            <div className="bg-white border border-[#E2E6EE] rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  {t.portal.studentListTitle} ({filteredStudentRows.length})
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">{t.portal.studentListDesc}</p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <select
                  value={studentCourseFilter}
                  onChange={(e) => setStudentCourseFilter(e.target.value)}
                  className="px-3 py-2 text-xs font-semibold bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                >
                  <option value="ALL">{t.portal.filterAllCourses}</option>
                  {(isProfessor ? teachingCourses : courses).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>

                <div className="relative w-full sm:w-72">
                  <Search
                    className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder={t.portal.searchStudentsPlaceholder}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                  />
                </div>
              </div>

              {filteredStudentRows.length === 0 ? (
                <div className="p-8 text-center bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg">
                  <Users className="w-7 h-7 text-[#1B4396] mx-auto mb-2" aria-hidden="true" />
                  <p className="text-xs text-[#475569]">{t.portal.noEnrolledStudents}</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#E2E6EE] rounded-lg">
                  <table className="w-full text-start border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8F9FB] border-b border-[#E2E6EE] font-mono text-[#475569]">
                        <th className="py-3 px-4">{t.portal.colMatriculation}</th>
                        <th className="py-3 px-4">{t.portal.colStudent}</th>
                        <th className="py-3 px-4">{t.portal.colSeminar}</th>
                        <th className="py-3 px-4">{t.portal.colGroup}</th>
                        <th className="py-3 px-4">{t.portal.colProgress}</th>
                        <th className="py-3 px-4 text-end">{t.portal.colSubmissions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E6EE]">
                      {filteredStudentRows.map((row) => {
                        const pct =
                          row.totalLessons > 0
                            ? Math.round((row.completedLessonIds.length / row.totalLessons) * 100)
                            : 0;
                        return (
                          <tr key={row.id} className="hover:bg-[#FAFBFD]">
                            <td className="py-3 px-4 font-mono font-semibold text-[#1B4396]">
                              {row.matriculationId}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[#0F172A]">{row.userName}</div>
                              <div className="text-[11px] text-[#64748B]">{row.userEmail}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-mono text-[#1B4396] font-semibold">
                                {row.courseCode}
                              </div>
                              <div className="text-[11px] text-[#475569] truncate max-w-[200px]">
                                {row.courseTitle}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-[#475569]">
                              <div className="font-semibold text-[#0F172A]">{row.groupName}</div>
                              <div className="text-[11px]">{row.groupSchedule}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <div className="w-20 h-1.5 bg-[#E2E6EE] rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[#1B4396]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="font-mono text-[11px] tabular-nums text-[#475569]">
                                  {row.completedLessonIds.length}/{row.totalLessons} ({pct}%)
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono font-semibold text-end tabular-nums text-[#0F172A]">
                              {row.submissionsCount}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: DIRECTOR ADMINISTRATION */}
          {activeTab === 'director' && isDirector && (
            <DirectorPanel
              user={user}
              token={token}
              courses={courses}
              onCourseUpdated={onCourseUpdated}
              onCourseDeleted={onCourseDeleted}
            />
          )}
        </div>
      </div>
    </section>
  );
};
