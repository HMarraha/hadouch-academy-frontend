import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { apiRequest, formatShortDate, todayYmd } from '../lib/format';
import type {
  AuthUser,
  CalendarEvent,
  CalendarEventType,
  Course,
} from '../types/academy';

interface CalendarViewProps {
  events: CalendarEvent[];
  courses: Course[];
  enrolledCourseIds: Set<string>;
  teachingCourseIds?: Set<string>;
  user: AuthUser | null;
  token: string | null;
  embedded?: boolean;
  onEventCreated: (event: CalendarEvent) => void;
  onEventDeleted: (eventId: string) => void;
  onRequireAuth: () => void;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getEventBadgeStyle(type: CalendarEventType): {
  bg: string;
  text: string;
  border: string;
  label: string;
} {
  switch (type) {
    case 'Lecture':
      return {
        bg: 'bg-[#EFF6FF]',
        text: 'text-[#1B4396]',
        border: 'border-[#BFDBFE]',
        label: 'Lecture',
      };
    case 'Seminar / Lab':
      return {
        bg: 'bg-[#F0FDFA]',
        text: 'text-[#0F766E]',
        border: 'border-[#99F6E4]',
        label: 'Lab',
      };
    case 'Exam / Deadline':
      return {
        bg: 'bg-[#FFFBEB]',
        text: 'text-[#B45309]',
        border: 'border-[#FDE68A]',
        label: 'Deadline',
      };
    case 'Office Hours':
      return {
        bg: 'bg-[#F1F5F9]',
        text: 'text-[#334155]',
        border: 'border-[#CBD5E1]',
        label: 'Office Hrs',
      };
    case 'Personal Study':
    default:
      return {
        bg: 'bg-[#F0FDF4]',
        text: 'text-[#15803D]',
        border: 'border-[#BBF7D0]',
        label: 'Study',
      };
  }
}

function EventTypeIcon({ type }: { type: CalendarEventType }) {
  switch (type) {
    case 'Exam / Deadline':
      return <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'Office Hours':
      return <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    default:
      return <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  courses,
  enrolledCourseIds,
  teachingCourseIds,
  user,
  token,
  embedded = false,
  onEventCreated,
  onEventDeleted,
  onRequireAuth,
}) => {
  const { t } = useI18n();
  const isDirector = user?.role === 'director';
  const isProfessor = user?.role === 'professor';
  const isFaculty = isProfessor || isDirector;
  const today = todayYmd();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [monthIndex, setMonthIndex] = useState(() => new Date().getMonth()); // 0-indexed
  const [selectedDate, setSelectedDate] = useState(today);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(today);
  const [newStart, setNewStart] = useState('18:00');
  const [newEnd, setNewEnd] = useState('19:30');
  const [newLocation, setNewLocation] = useState('Library Desk / Online');
  const [newCourseId, setNewCourseId] = useState('');
  const [newType, setNewType] = useState<CalendarEventType>(
    isFaculty ? 'Lecture' : 'Personal Study'
  );
  const [newDesc, setNewDesc] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scopedCourseIds = useMemo(() => {
    if (isProfessor) return teachingCourseIds ?? new Set<string>();
    return enrolledCourseIds;
  }, [isProfessor, teachingCourseIds, enrolledCourseIds]);

  const teachingCourses = useMemo(
    () => (isProfessor ? courses.filter((c) => scopedCourseIds.has(c.id)) : []),
    [isProfessor, courses, scopedCourseIds]
  );

  const linkableCourses = useMemo(
    () => (isDirector ? courses : courses.filter((c) => scopedCourseIds.has(c.id))),
    [courses, scopedCourseIds, isDirector]
  );

  const filteredEvents = useMemo(() => {
    if (isDirector) return events;
    return events.filter(
      (evt) =>
        evt.ownerUserId === user?.id ||
        (evt.courseId !== null && scopedCourseIds.has(evt.courseId))
    );
  }, [events, scopedCourseIds, user?.id, isDirector]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const evt of filteredEvents) {
      const list = map.get(evt.date) ?? [];
      list.push(evt);
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
      map.set(evt.date, list);
    }
    return map;
  }, [filteredEvents]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(Date.UTC(year, monthIndex, 1));
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstDay.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

    const cells: { ymd: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ ymd: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(monthIndex + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ ymd: `${year}-${mm}-${dd}`, dayNum: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ ymd: null, dayNum: null });
    }
    return cells;
  }, [year, monthIndex]);

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];

  function shiftMonth(delta: number) {
    let nextMonth = monthIndex + delta;
    let nextYear = year;
    if (nextMonth < 0) {
      nextMonth = 11;
      nextYear -= 1;
    } else if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    setMonthIndex(nextMonth);
    setYear(nextYear);
  }

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ event: CalendarEvent }>('/api/calendar', {
        method: 'POST',
        token,
        body: {
          title: newTitle,
          date: newDate,
          startTime: newStart,
          endTime: newEnd,
          location: newLocation,
          courseId: newCourseId || null,
          type: isFaculty ? newType : 'Personal Study',
          description: newDesc,
        },
      });
      onEventCreated(res.event);
      setSelectedDate(res.event.date);
      setNewTitle('');
      setNewDesc('');
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save calendar event.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(eventId: string) {
    if (!token) return;
    try {
      await apiRequest('/api/calendar/' + eventId, {
        method: 'DELETE',
        token,
      });
      onEventDeleted(eventId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event.');
    }
  }

  return (
    <section className={embedded ? 'w-full' : 'max-w-[1280px] mx-auto px-6 py-8'}>
      {/* Header Toolbar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-mono text-[#1B4396] mb-1">
            {t.calendar.kicker}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]">
            {t.calendar.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isDirector && (
            <span className="px-3 py-1.5 text-xs font-semibold text-[#1B4396] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg">
              {isProfessor
                ? t.portal.coursesYouTeachTitle
                : 'My Enrolled Courses & Study Blocks'}
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              if (!user) {
                onRequireAuth();
                return;
              }
              setNewDate(selectedDate);
              if (isProfessor && !newCourseId && linkableCourses[0]) {
                setNewCourseId(linkableCourses[0].id);
              }
              setShowAddForm((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {isFaculty ? 'Add Academic Event' : 'Add Study Block'}
          </button>
        </div>
      </div>

      {/* Weekly Teaching Schedule Strip (Professor) */}
      {isProfessor && teachingCourses.length > 0 && (
        <div className="mb-6 bg-white border border-[#E2E6EE] rounded-xl p-5">
          <h2 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#1B4396] mb-3">
            {t.portal.weeklyTeachingSchedule}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {teachingCourses.map((course) => (
              <div
                key={course.id}
                className="p-3.5 bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg"
              >
                <div className="text-xs font-semibold text-[#0F172A]">
                  <span className="font-mono text-[#1B4396] me-1.5">{course.code}</span>
                  {course.title}
                </div>
                <div className="mt-2 space-y-1">
                  {course.groups
                    .filter((g) => !user || g.professorId === user.id)
                    .map((g) => (
                      <div
                        key={g.id}
                        className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#475569] font-mono"
                      >
                        <span className="font-semibold text-[#0F172A]">{g.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{g.schedule}</span>
                        <span aria-hidden="true">·</span>
                        <span>{g.room}</span>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Event Composer */}
      {showAddForm && (
        <form
          onSubmit={handleCreateEvent}
          className="mb-6 bg-white border border-[#E2E6EE] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              {isFaculty ? 'Publish Session or Deadline' : 'Schedule Personal Study Block'}
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {error && (
            <div className="px-3.5 py-2 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">Title</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Raft Consensus Reading & Lab Prep"
                className="w-full px-3 py-2 text-sm border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                {isProfessor ? 'Course You Teach' : 'Course Link'}
              </label>
              <select
                value={newCourseId}
                required={isProfessor && newType !== 'Personal Study'}
                onChange={(e) => setNewCourseId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
              >
                {!isProfessor && (
                  <option value="">{isDirector ? 'General Academy' : 'Personal Study (No Course)'}</option>
                )}
                {linkableCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">Date</label>
              <input
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">Start</label>
              <input
                type="time"
                required
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">End</label>
              <input
                type="time"
                required
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                {isFaculty ? 'Event Type' : 'Location'}
              </label>
              {isFaculty ? (
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as CalendarEventType)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                >
                  <option value="Lecture">Lecture</option>
                  <option value="Seminar / Lab">Seminar / Lab</option>
                  <option value="Exam / Deadline">Exam / Deadline</option>
                  <option value="Office Hours">Office Hours</option>
                  <option value="Personal Study">Personal Study</option>
                </select>
              ) : (
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                />
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save to Timetable'}
            </button>
          </div>
        </form>
      )}

      {/* Main Split: Month Grid + Selected Day Agenda */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <div className="lg:col-span-8 bg-white border border-[#E2E6EE] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E6EE] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[#1B4396]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                {MONTH_NAMES[monthIndex]} {year}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="p-2 border border-[#D8DFE9] rounded-lg hover:bg-[#F1F4F9] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setYear(now.getFullYear());
                  setMonthIndex(now.getMonth());
                  setSelectedDate(today);
                }}
                className="px-3 py-1.5 text-xs font-medium border border-[#D8DFE9] rounded-lg hover:bg-[#F1F4F9] cursor-pointer"
              >
                {t.calendar.today}
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="p-2 border border-[#D8DFE9] rounded-lg hover:bg-[#F1F4F9] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 border-b border-[#E2E6EE] bg-[#F8F9FB] text-xs font-mono text-[#475569]">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <div key={day} className="px-3 py-2.5 text-center border-r last:border-r-0 border-[#E2E6EE]">
                {day}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-[#E2E6EE]">
            {calendarCells.map((cell, idx) => {
              if (!cell.ymd || !cell.dayNum) {
                return <div key={`empty-${idx}`} className="min-h-[96px] bg-[#FAFBFD]" />;
              }
              const dayEvents = eventsByDate.get(cell.ymd) ?? [];
              const isSelected = selectedDate === cell.ymd;
              const isToday = cell.ymd === today;

              return (
                <button
                  key={cell.ymd}
                  type="button"
                  onClick={() => setSelectedDate(cell.ymd!)}
                  className={`min-h-[96px] p-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#EFF6FF] ring-1 ring-inset ring-[#1B4396]'
                      : 'bg-white hover:bg-[#F8F9FB]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday
                          ? 'px-1.5 py-0.5 rounded bg-[#1B4396] text-white font-semibold'
                          : isSelected
                          ? 'text-[#1B4396] font-bold'
                          : 'text-[#0F172A] font-medium'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 mt-1.5 w-full">
                    {dayEvents.slice(0, 2).map((evt) => {
                      const style = getEventBadgeStyle(evt.type);
                      return (
                        <div
                          key={evt.id}
                          className={`px-1.5 py-0.5 text-[10px] font-medium rounded border truncate ${style.bg} ${style.text} ${style.border}`}
                        >
                          {evt.startTime} {evt.courseCode || style.label}
                        </div>
                      );
                    })}
                    {dayEvents.length > 2 && (
                      <div className="text-[10px] font-mono text-[#475569] pl-1">
                        +{dayEvents.length - 2} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda */}
        <div className="lg:col-span-4 bg-white border border-[#E2E6EE] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E6EE] bg-[#F8F9FB]">
            <div className="text-xs font-mono text-[#1B4396]">Daily Agenda</div>
            <h3 className="font-display text-lg font-bold text-[#0F172A]">
              {formatShortDate(selectedDate)}
            </h3>
          </div>

          <div className="p-5 space-y-4">
            {selectedDayEvents.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-[#0F172A]">No scheduled sessions</p>
                <p className="text-xs text-[#475569] mt-1 mb-4">
                  Select a highlighted day or schedule a personal study block.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onRequireAuth();
                      return;
                    }
                    setNewDate(selectedDate);
                    setShowAddForm(true);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-[#1B4396] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] cursor-pointer"
                >
                  Schedule Study Block
                </button>
              </div>
            ) : (
              selectedDayEvents.map((evt) => {
                const style = getEventBadgeStyle(evt.type);
                const canDelete =
                  user && (isFaculty || evt.ownerUserId === user.id);

                return (
                  <div
                    key={evt.id}
                    className="p-4 border border-[#E2E6EE] rounded-lg space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-semibold border rounded ${style.bg} ${style.text} ${style.border}`}
                      >
                        <EventTypeIcon type={evt.type} />
                        {evt.type}
                      </span>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(evt.id)}
                          aria-label={`Remove ${evt.title}`}
                          className="p-1 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div>
                      {evt.courseCode && (
                        <div className="text-[11px] font-mono text-[#1B4396]">
                          {evt.courseCode}
                        </div>
                      )}
                      <h4 className="text-sm font-semibold text-[#0F172A]">
                        {evt.title}
                      </h4>
                    </div>

                    {evt.description && (
                      <p className="text-xs text-[#475569] leading-relaxed">
                        {evt.description}
                      </p>
                    )}

                    <div className="pt-2 border-t border-[#E2E6EE] space-y-1 text-xs text-[#475569]">
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
                        <span>
                          {evt.startTime} – {evt.endTime} CET
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
                        <span>{evt.location}</span>
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        Instructor: {evt.lecturer}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
