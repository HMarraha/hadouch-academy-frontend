import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from './app/hooks';
import { CatalogView } from './components/CatalogView';
import { CourseDetailModal } from './components/CourseDetailModal';
import { LandingView } from './components/LandingView';
import { TopBar } from './components/TopBar';
import type { MainView } from './components/TopBar';
import { LanguageProvider } from './i18n/translations';
import { sessionRestored, signedIn, signedOut } from './features/auth/authSlice';
import { apiRequest } from './lib/format';
import type {
  AuthUser,
  CalendarEvent,
  Course,
  EnrollmentRecord,
  ForumThread,
  LabSubmission,
} from './types/academy';

// Heavy pages load on demand: visitors of the landing page don't download the portal or Google Maps.
const ContactView = lazy(() => import('./components/ContactView').then((m) => ({ default: m.ContactView })));
const PortalLoginView = lazy(() =>
  import('./components/PortalLoginView').then((m) => ({ default: m.PortalLoginView }))
);
const PortalWorkspace = lazy(() =>
  import('./components/PortalWorkspace').then((m) => ({ default: m.PortalWorkspace }))
);

function PageFallback() {
  return (
    <div className="max-w-[1280px] mx-auto w-full px-6 py-16" aria-busy="true">
      <div className="h-64 bg-white border border-[#E2E6EE] rounded-xl animate-pulse" />
    </div>
  );
}

const VIEWS: MainView[] = ['overview', 'courses', 'contact', 'portal'];

/** The active page lives in the URL hash (#courses, #portal …) so refresh and the back button work. */
function viewFromHash(): MainView {
  const hash = window.location.hash.replace('#', '') as MainView;
  return VIEWS.includes(hash) ? hash : 'overview';
}

function AcademyAppContent() {
  const dispatch = useAppDispatch();
  const { token, user, restoring } = useAppSelector((state) => state.auth);
  const [activeView, setActiveView] = useState<MainView>(viewFromHash);

  const [courses, setCourses] = useState<Course[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [forumThreads, setForumThreads] = useState<ForumThread[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [labSubmissions, setLabSubmissions] = useState<LabSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [inspectCourse, setInspectCourse] = useState<Course | null>(null);
  const [portalCourseId, setPortalCourseId] = useState<string | null>(null);
  /** course picked on the landing page before opening the registration form */
  const [registerCourseId, setRegisterCourseId] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Restore a stored session after a page refresh
  useEffect(() => {
    if (!token || user) return;
    let cancelled = false;
    apiRequest<{ user: AuthUser }>('/api/auth/me', { token })
      .then((res) => {
        if (!cancelled) dispatch(sessionRestored(res.user));
      })
      .catch(() => {
        if (!cancelled) dispatch(signedOut());
      });
    return () => {
      cancelled = true;
    };
  }, [token, user, dispatch]);

  useEffect(() => {
    const onHashChange = () => setActiveView(viewFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Initial catalog, calendar, and forum data fetch
  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      setLoading(true);
      setLoadError(null);
      try {
        const [coursesRes, calendarRes, forumsRes] = await Promise.all([
          apiRequest<{ courses: Course[] }>('/api/courses'),
          apiRequest<{ events: CalendarEvent[] }>('/api/calendar'),
          apiRequest<{ threads: ForumThread[] }>('/api/forums'),
        ]);
        if (cancelled) return;
        setCourses(coursesRes.courses);
        setCalendarEvents(calendarRes.events);
        setForumThreads(forumsRes.threads);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load Hadouch Academy data.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // Signed-in data: own enrollments and submissions, scoped calendar and forums.
  // Courses are reloaded too: the director also sees unpublished ones.
  useEffect(() => {
    if (!token || !user) {
      setEnrollments([]);
      setLabSubmissions([]);
      return;
    }

    let cancelled = false;
    Promise.all([
      apiRequest<{ enrollments: EnrollmentRecord[] }>('/api/enrollments', { token }),
      apiRequest<{ events: CalendarEvent[] }>('/api/calendar', { token }),
      apiRequest<{ threads: ForumThread[] }>('/api/forums', { token }),
      apiRequest<{ submissions: LabSubmission[] }>('/api/submissions', { token }),
      apiRequest<{ courses: Course[] }>('/api/courses', { token }),
    ])
      .then(([enrRes, calRes, forumRes, subRes, courseRes]) => {
        if (cancelled) return;
        setEnrollments(enrRes.enrollments);
        setCalendarEvents(calRes.events);
        setForumThreads(forumRes.threads);
        setLabSubmissions(subRes.submissions);
        setCourses(courseRes.courses);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [token, user?.id]);

  const enrolledCourseIds = useMemo(() => {
    return new Set(enrollments.map((e) => e.courseId));
  }, [enrollments]);

  const handleNavigate = useCallback((view: MainView) => {
    setActiveView(view);
    if (window.location.hash !== `#${view}`) {
      window.history.pushState(null, '', `#${view}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  function handleAuthenticated(nextToken: string, nextUser: AuthUser) {
    setRegisterCourseId(null);
    dispatch(signedIn({ token: nextToken, user: nextUser }));
  }

  /** Visitors go to the registration form; signed-in students ask the academy to join. */
  function handleEnrollRequest(course: Course) {
    if (user) {
      handleNavigate('contact');
      return;
    }
    setRegisterCourseId(course.id);
    handleNavigate('portal');
  }

  function handleSubmissionSaved(saved: LabSubmission) {
    setLabSubmissions((prev) => {
      const idx = prev.findIndex((s) => s.id === saved.id);
      if (idx >= 0) {
        return prev.map((s) => (s.id === saved.id ? saved : s));
      }
      return [saved, ...prev];
    });
  }

  function handleSignOut() {
    dispatch(signedOut());
    setEnrollments([]);
    setLabSubmissions([]);
    setPortalCourseId(null);
    Promise.all([
      apiRequest<{ events: CalendarEvent[] }>('/api/calendar'),
      apiRequest<{ threads: ForumThread[] }>('/api/forums'),
      apiRequest<{ courses: Course[] }>('/api/courses'),
    ])
      .then(([calRes, forumRes, courseRes]) => {
        setCalendarEvents(calRes.events);
        setForumThreads(forumRes.threads);
        setCourses(courseRes.courses);
      })
      .catch(() => {});
  }

  function handleCourseUpdated(updated: Course) {
    setCourses((prev) =>
      prev.some((c) => c.id === updated.id)
        ? prev.map((c) => (c.id === updated.id ? updated : c))
        : [updated, ...prev]
    );
    setEnrollments((prev) =>
      prev.map((e) => (e.courseId === updated.id ? { ...e, courseCode: updated.code, courseTitle: updated.title } : e))
    );
    setCalendarEvents((prev) =>
      prev.map((evt) => (evt.courseId === updated.id ? { ...evt, courseCode: updated.code } : evt))
    );
    setForumThreads((prev) =>
      prev.map((th) => (th.courseId === updated.id ? { ...th, courseCode: updated.code } : th))
    );
  }

  function handleOpenPortalCourse(course: Course | string) {
    const id = typeof course === 'string' ? course : course.id;
    setPortalCourseId(id);
    handleNavigate('portal');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#0F172A]">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        user={user}
        onSignOut={handleSignOut}
      />

      {loading || restoring ? (
        <div className="max-w-[1280px] mx-auto w-full px-6 py-16 space-y-6">
          <div className="h-64 bg-white border border-[#E2E6EE] rounded-xl animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="h-72 bg-white border border-[#E2E6EE] rounded-xl animate-pulse" />
            <div className="h-72 bg-white border border-[#E2E6EE] rounded-xl animate-pulse" />
            <div className="h-72 bg-white border border-[#E2E6EE] rounded-xl animate-pulse" />
          </div>
        </div>
      ) : loadError ? (
        <div className="max-w-xl mx-auto px-6 py-20 text-center">
          <div className="bg-white border border-[#E2E6EE] rounded-xl p-8">
            <h1 className="font-display text-xl font-bold text-[#0F172A] mb-2">
              Unable to reach Hadouch Academy server
            </h1>
            <p className="text-sm text-[#475569] mb-5">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1">
          <Suspense fallback={<PageFallback />}>
          {activeView === 'overview' && (
            <LandingView
              courses={courses}
              enrolledCourseIds={enrolledCourseIds}
              isSignedIn={Boolean(user)}
              onNavigate={handleNavigate}
              onInspectCourse={setInspectCourse}
              onEnrollCourse={handleEnrollRequest}
              onOpenPortalCourse={handleOpenPortalCourse}
            />
          )}

          {activeView === 'courses' && (
            <CatalogView
              courses={courses}
              enrolledCourseIds={enrolledCourseIds}
              isSignedIn={Boolean(user)}
              onInspectCourse={setInspectCourse}
              onEnrollCourse={handleEnrollRequest}
              onOpenPortalCourse={handleOpenPortalCourse}
            />
          )}

          {activeView === 'contact' && <ContactView />}

          {activeView === 'portal' &&
            (!user || !token ? (
              <PortalLoginView
                courses={courses}
                requestedCourseId={registerCourseId}
                onAuthenticated={handleAuthenticated}
                onBackToOverview={() => handleNavigate('overview')}
              />
            ) : (
              <PortalWorkspace
                user={user}
                token={token}
                courses={courses}
                enrollments={enrollments}
                calendarEvents={calendarEvents}
                forumThreads={forumThreads}
                labSubmissions={labSubmissions}
                initialCourseId={portalCourseId}
                onNavigateMain={handleNavigate}
                onSignOut={handleSignOut}
                onSubmissionSaved={handleSubmissionSaved}
                onEnrollmentUpdated={(updated) =>
                  setEnrollments((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
                }
                onCourseUpdated={handleCourseUpdated}
                onCourseDeleted={(id) => setCourses((prev) => prev.filter((c) => c.id !== id))}
                onEventCreated={(evt) =>
                  setCalendarEvents((prev) => [...prev, evt])
                }
                onEventDeleted={(id) =>
                  setCalendarEvents((prev) => prev.filter((e) => e.id !== id))
                }
                onThreadCreated={(thread) =>
                  setForumThreads((prev) => [thread, ...prev])
                }
                onThreadUpdated={(updated) =>
                  setForumThreads((prev) =>
                    prev.map((t) => (t.id === updated.id ? updated : t))
                  )
                }
              />
            ))}
          </Suspense>
        </div>
      )}

      {/* Modals */}
      <CourseDetailModal
        course={inspectCourse}
        isEnrolled={inspectCourse ? enrolledCourseIds.has(inspectCourse.id) : false}
        isSignedIn={Boolean(user)}
        onClose={() => setInspectCourse(null)}
        onEnroll={handleEnrollRequest}
        onOpenPortalCourse={handleOpenPortalCourse}
      />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AcademyAppContent />
    </LanguageProvider>
  );
}
