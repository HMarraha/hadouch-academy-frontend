import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Inbox,
  KeyRound,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { apiRequest, formatMad, formatShortDate } from '../lib/format';
import type {
  AuthUser,
  BillingUnit,
  ContactInquiry,
  Course,
  CourseCategory,
  CourseGroup,
  DirectoryUser,
  UserRole,
} from '../types/academy';

type Section = 'registrations' | 'students' | 'groups' | 'courses' | 'team' | 'messages';

interface Stats {
  pendingRegistrations: number;
  activeStudents: number;
  studentsWithoutGroup: number;
  professors: number;
  groups: number;
  enrollments: number;
  openInquiries: number;
}

interface DirectorPanelProps {
  user: AuthUser;
  token: string;
  courses: Course[];
  onCourseUpdated: (course: Course) => void;
  onCourseDeleted: (courseId: string) => void;
}

const input =
  'w-full px-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]';
const label = 'block text-[11px] font-semibold text-[#334155] mb-1';
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] disabled:opacity-50 cursor-pointer';
const btnGhost =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F172A] bg-white border border-[#D8DFE9] rounded-lg hover:bg-[#F1F4F9] disabled:opacity-50 cursor-pointer';
const btnDanger =
  'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] disabled:opacity-50 cursor-pointer';
const card = 'bg-white border border-[#E2E6EE] rounded-xl';

const CATEGORIES: CourseCategory[] = ['Languages', 'Technology', 'Business'];
const BILLING: BillingUnit[] = ['month', 'level', 'course'];

export const DirectorPanel: React.FC<DirectorPanelProps> = ({
  user,
  token,
  courses,
  onCourseUpdated,
  onCourseDeleted,
}) => {
  const { t } = useI18n();
  const a = t.admin;
  const [section, setSection] = useState<Section>('registrations');
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ users: DirectoryUser[]; inquiries: ContactInquiry[]; stats: Stats }>(
        '/api/director/overview',
        { token }
      );
      setUsers(res.users);
      setInquiries(res.inquiries);
      setStats(res.stats);
    } catch (e) {
      setErr(e instanceof Error ? e.message : a.loadError);
    }
  }, [token, a.loadError]);

  useEffect(() => {
    load();
  }, [load]);

  /** Runs a mutation, shows its result, and reloads the directory. */
  async function run(action: () => Promise<string | void>, reload = true) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const message = await action();
      if (message) setMsg(message);
      if (reload) await load();
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : a.genericError);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const groupIndex = useMemo(() => {
    const map = new Map<string, { course: Course; group: CourseGroup }>();
    for (const course of courses) for (const group of course.groups) map.set(group.id, { course, group });
    return map;
  }, [courses]);

  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const professors = useMemo(
    () => users.filter((u) => u.role === 'professor' && u.status === 'active'),
    [users]
  );
  const pending = users.filter((u) => u.status === 'pending');
  const students = users.filter((u) => u.role === 'student' && u.status !== 'pending');
  const team = users.filter((u) => u.role !== 'student');

  const tabs: { id: Section; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'registrations', label: a.tabRegistrations, icon: UserCheck, badge: stats?.pendingRegistrations },
    { id: 'students', label: a.tabStudents, icon: Users },
    { id: 'groups', label: a.tabGroups, icon: UsersRound },
    { id: 'courses', label: a.tabCourses, icon: BookOpen },
    { id: 'team', label: a.tabTeam, icon: ShieldCheck },
    { id: 'messages', label: a.tabMessages, icon: Inbox, badge: stats?.openInquiries },
  ];

  // ─── actions ───────────────────────────────────────────────────────────────

  const approve = (u: DirectoryUser) =>
    run(async () => {
      await apiRequest(`/api/director/registrations/${u.id}/approve`, { method: 'POST', token });
      return `${u.name} · ${a.approvedMsg}`;
    });

  const reject = (u: DirectoryUser) => {
    if (!window.confirm(`${a.rejectConfirm} ${u.name}?`)) return;
    run(async () => {
      await apiRequest(`/api/director/registrations/${u.id}`, { method: 'DELETE', token });
      return `${u.name} · ${a.rejectedMsg}`;
    });
  };

  const enroll = (u: DirectoryUser, groupId: string) =>
    run(async () => {
      const res = await apiRequest<{ course: Course }>('/api/director/enrollments', {
        method: 'POST',
        token,
        body: { userId: u.id, groupId },
      });
      onCourseUpdated(res.course);
      return `${u.name} → ${res.course.title} · ${groupIndex.get(groupId)?.group.name ?? ''}`;
    });

  const moveEnrollment = (enrollmentId: string, groupId: string) =>
    run(async () => {
      const res = await apiRequest<{ course: Course }>(`/api/director/enrollments/${enrollmentId}`, {
        method: 'PATCH',
        token,
        body: { groupId },
      });
      onCourseUpdated(res.course);
      return a.movedMsg;
    });

  const removeEnrollment = (enrollmentId: string, what: string) => {
    if (!window.confirm(`${a.removeFromGroupConfirm} ${what}?`)) return;
    run(async () => {
      const res = await apiRequest<{ course: Course }>(`/api/director/enrollments/${enrollmentId}`, {
        method: 'DELETE',
        token,
      });
      onCourseUpdated(res.course);
      return a.removedMsg;
    });
  };

  const setStatus = (u: DirectoryUser, status: 'active' | 'disabled') =>
    run(async () => {
      await apiRequest(`/api/director/users/${u.id}/status`, { method: 'PATCH', token, body: { status } });
      return `${u.name} · ${status === 'active' ? a.enabledMsg : a.disabledMsg}`;
    });

  const resetPassword = (u: DirectoryUser, newPassword: string) =>
    run(async () => {
      await apiRequest(`/api/director/users/${u.id}/password`, { method: 'PATCH', token, body: { newPassword } });
      return `${u.name} · ${a.passwordResetMsg}`;
    }, false);

  const deleteUser = (u: DirectoryUser) => {
    if (!window.confirm(`${a.deleteUserConfirm} ${u.name}?`)) return;
    run(async () => {
      await apiRequest(`/api/director/users/${u.id}`, { method: 'DELETE', token });
      // group counts change when a student disappears
      const res = await apiRequest<{ courses: Course[] }>('/api/courses', { token });
      res.courses.forEach(onCourseUpdated);
      return `${u.name} · ${a.deletedMsg}`;
    });
  };

  const toggleInquiry = (inquiry: ContactInquiry) =>
    run(async () => {
      const res = await apiRequest<{ inquiry: ContactInquiry }>(`/api/director/inquiries/${inquiry.id}`, {
        method: 'PATCH',
        token,
        body: { resolved: !inquiry.resolvedAt },
      });
      setInquiries((prev) => prev.map((i) => (i.id === res.inquiry.id ? res.inquiry : i)));
      setStats((s) => (s ? { ...s, openInquiries: s.openInquiries + (res.inquiry.resolvedAt ? -1 : 1) } : s));
    }, false);

  // ─── render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      <div className={`${card} p-6`}>
        <h2 className="font-display text-lg font-bold text-[#0F172A]">{a.title}</h2>
        <p className="text-xs text-[#475569] mt-0.5">{a.subtitle}</p>
        {stats && (
          <div className="mt-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: a.statPending, value: stats.pendingRegistrations, warn: stats.pendingRegistrations > 0 },
              { label: a.statStudents, value: stats.activeStudents },
              { label: a.statWithoutGroup, value: stats.studentsWithoutGroup, warn: stats.studentsWithoutGroup > 0 },
              { label: a.statProfessors, value: stats.professors },
              { label: a.statGroups, value: stats.groups },
              { label: a.statMessages, value: stats.openInquiries, warn: stats.openInquiries > 0 },
            ].map((s) => (
              <div
                key={s.label}
                className={`p-3 rounded-lg border ${s.warn ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'bg-[#F8F9FB] border-[#E2E6EE]'}`}
              >
                <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">{s.value}</div>
                <div className="text-[11px] text-[#475569] mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-[#EFF2F7] border border-[#E2E6EE] rounded-lg" role="tablist">
        {tabs.map(({ id, label: text, icon: Icon, badge }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={section === id}
            onClick={() => setSection(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md cursor-pointer ${
              section === id ? 'bg-white text-[#0F172A] font-semibold shadow-xs' : 'font-medium text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            {text}
            {badge ? (
              <span className="min-w-5 px-1.5 py-0.5 text-[10px] font-bold text-white bg-[#DC2626] rounded-full">{badge}</span>
            ) : null}
          </button>
        ))}
      </div>

      {(msg || err) && (
        <div
          role={err ? 'alert' : 'status'}
          className={`px-4 py-3 text-xs rounded-lg border flex items-start justify-between gap-3 ${
            err ? 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]' : 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]'
          }`}
        >
          <span>{err ?? msg}</span>
          <button type="button" aria-label={a.dismiss} onClick={() => (setErr(null), setMsg(null))} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {section === 'registrations' && (
        <div className={`${card} p-6`}>
          <h3 className="font-display text-base font-bold text-[#0F172A]">{a.registrationsTitle}</h3>
          <p className="text-xs text-[#475569] mt-0.5 mb-4">{a.registrationsDesc}</p>
          {pending.length === 0 ? (
            <Empty text={a.noRegistrations} />
          ) : (
            <div className="space-y-3">
              {pending.map((u) => (
                <div key={u.id} className="p-4 border border-[#E2E6EE] rounded-lg flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="min-w-0 text-xs space-y-1">
                    <div className="text-sm font-semibold text-[#0F172A]">{u.name}</div>
                    <div className="font-mono text-[#475569]">
                      @{u.username} · {u.email} · {u.phone ?? '—'}
                    </div>
                    <div className="text-[#475569]">
                      {a.requestedCourse}:{' '}
                      <span className="font-semibold text-[#1B4396]">
                        {(u.requestedCourseId && courseById.get(u.requestedCourseId)?.title) || a.noPreference}
                      </span>
                    </div>
                    {u.registrationNote && (
                      <p className="text-[#334155] bg-[#F8F9FB] border border-[#E2E6EE] rounded-md px-3 py-2 whitespace-pre-line">
                        {u.registrationNote}
                      </p>
                    )}
                    <div className="text-[11px] text-[#64748B]">
                      {a.registeredOn} {formatShortDate(u.createdAt)}
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button type="button" disabled={busy} onClick={() => approve(u)} className={btnPrimary}>
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {a.approve}
                    </button>
                    <button type="button" disabled={busy} onClick={() => reject(u)} className={btnDanger}>
                      {a.reject}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'students' && (
        <StudentsSection
          students={students}
          courses={courses}
          groupIndex={groupIndex}
          busy={busy}
          onEnroll={enroll}
          onMove={moveEnrollment}
          onRemove={removeEnrollment}
          onStatus={setStatus}
          onResetPassword={resetPassword}
          onDelete={deleteUser}
        />
      )}

      {section === 'groups' && (
        <GroupsSection
          token={token}
          courses={courses}
          professors={professors}
          users={users}
          busy={busy}
          run={run}
          onCourseUpdated={onCourseUpdated}
        />
      )}

      {section === 'courses' && (
        <CoursesSection
          token={token}
          courses={courses}
          busy={busy}
          run={run}
          onCourseUpdated={onCourseUpdated}
          onCourseDeleted={onCourseDeleted}
        />
      )}

      {section === 'team' && (
        <TeamSection
          me={user}
          token={token}
          team={team}
          groupIndex={groupIndex}
          busy={busy}
          run={run}
          onStatus={setStatus}
          onResetPassword={resetPassword}
          onDelete={deleteUser}
        />
      )}

      {section === 'messages' && (
        <div className={`${card} p-6`}>
          <h3 className="font-display text-base font-bold text-[#0F172A] mb-4">
            {a.messagesTitle} ({stats?.openInquiries ?? 0} {a.open})
          </h3>
          {inquiries.length === 0 ? (
            <Empty text={a.noMessages} />
          ) : (
            <div className="space-y-3">
              {inquiries.map((i) => (
                <div
                  key={i.id}
                  className={`p-4 border border-[#E2E6EE] rounded-lg text-xs ${i.resolvedAt ? 'opacity-60' : ''}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#0F172A]">{i.subject}</div>
                      <div className="font-mono text-[#475569] mt-0.5">
                        {i.name} · {i.email}
                        {i.phone ? ` · ${i.phone}` : ''} · {formatShortDate(i.createdAt)}
                      </div>
                    </div>
                    <button type="button" disabled={busy} onClick={() => toggleInquiry(i)} className={btnGhost}>
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {i.resolvedAt ? a.reopen : a.markHandled}
                    </button>
                  </div>
                  <p className="mt-2 text-[#334155] whitespace-pre-line">{i.message}</p>
                  {i.resolvedAt && (
                    <div className="mt-2 text-[11px] text-[#15803D]">
                      {a.handledBy} {i.resolvedBy} · {formatShortDate(i.resolvedAt)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ─── pieces ──────────────────────────────────────────────────────────────────

function Empty({ text }: { text: string }) {
  return (
    <div className="py-8 px-4 text-center text-xs text-[#475569] bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg">{text}</div>
  );
}

function StatusBadge({ status }: { status: DirectoryUser['status'] }) {
  const { t } = useI18n();
  const style =
    status === 'active'
      ? 'text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]'
      : status === 'disabled'
      ? 'text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]'
      : 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]';
  return (
    <span className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border rounded ${style}`}>
      {t.admin.status[status]}
    </span>
  );
}

/** Status toggle, password reset and delete: the same for students and staff. */
function AccountActions({
  u,
  busy,
  canModify,
  onStatus,
  onResetPassword,
  onDelete,
}: {
  u: DirectoryUser;
  busy: boolean;
  canModify: boolean;
  onStatus: (u: DirectoryUser, s: 'active' | 'disabled') => void;
  onResetPassword: (u: DirectoryUser, pw: string) => Promise<boolean>;
  onDelete: (u: DirectoryUser) => void;
}) {
  const { t } = useI18n();
  const a = t.admin;
  const [resetOpen, setResetOpen] = useState(false);
  const [pw, setPw] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-2">
      {resetOpen ? (
        <form
          className="flex items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onResetPassword(u, pw)) {
              setPw('');
              setResetOpen(false);
            }
          }}
        >
          <input
            type="text"
            required
            minLength={8}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder={a.newPasswordPlaceholder}
            aria-label={a.newPasswordPlaceholder}
            className={`${input} w-44`}
          />
          <button type="submit" disabled={busy} className={btnPrimary}>
            {a.save}
          </button>
          <button type="button" onClick={() => setResetOpen(false)} className={btnGhost}>
            {a.cancel}
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setResetOpen(true)} className={btnGhost}>
          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          {a.resetPassword}
        </button>
      )}
      {canModify && (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => onStatus(u, u.status === 'active' ? 'disabled' : 'active')}
            className={btnGhost}
          >
            {u.status === 'active' ? a.disable : a.enable}
          </button>
          <button type="button" disabled={busy} onClick={() => onDelete(u)} className={btnDanger} aria-label={`${a.delete} ${u.name}`}>
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}

function StudentsSection({
  students,
  courses,
  groupIndex,
  busy,
  onEnroll,
  onMove,
  onRemove,
  onStatus,
  onResetPassword,
  onDelete,
}: {
  students: DirectoryUser[];
  courses: Course[];
  groupIndex: Map<string, { course: Course; group: CourseGroup }>;
  busy: boolean;
  onEnroll: (u: DirectoryUser, groupId: string) => void;
  onMove: (enrollmentId: string, groupId: string) => void;
  onRemove: (enrollmentId: string, what: string) => void;
  onStatus: (u: DirectoryUser, s: 'active' | 'disabled') => void;
  onResetPassword: (u: DirectoryUser, pw: string) => Promise<boolean>;
  onDelete: (u: DirectoryUser) => void;
}) {
  const { t } = useI18n();
  const a = t.admin;
  const [query, setQuery] = useState('');
  const [onlyWithoutGroup, setOnlyWithoutGroup] = useState(false);
  const [pick, setPick] = useState<Record<string, string>>({});

  const visible = students.filter((s) => {
    const q = query.trim().toLowerCase();
    const match =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.username.includes(q) ||
      s.email.includes(q) ||
      (s.phone ?? '').includes(q) ||
      s.matriculationId.toLowerCase().includes(q);
    return match && (!onlyWithoutGroup || s.enrollments.length === 0);
  });

  return (
    <div className={`${card} p-6`}>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#0F172A]">{a.studentsTitle}</h3>
          <p className="text-xs text-[#475569] mt-0.5">{a.studentsDesc}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#334155] cursor-pointer">
            <input type="checkbox" checked={onlyWithoutGroup} onChange={(e) => setOnlyWithoutGroup(e.target.checked)} />
            {a.onlyWithoutGroup}
          </label>
          <div className="relative w-60">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute start-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={a.searchStudents}
              aria-label={a.searchStudents}
              className={`${input} ps-8`}
            />
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <Empty text={a.noStudents} />
      ) : (
        <div className="divide-y divide-[#E2E6EE] border border-[#E2E6EE] rounded-lg">
          {visible.map((s) => {
            const takenCourses = new Set(s.enrollments.map((e) => e.courseId));
            return (
              <div key={s.id} className="p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#0F172A]">{s.name}</span>
                      <StatusBadge status={s.status} />
                    </div>
                    <div className="font-mono text-[#475569] mt-0.5">
                      @{s.username} · {s.matriculationId} · {s.email} · {s.phone ?? '—'}
                    </div>
                  </div>
                  <AccountActions
                    u={s}
                    busy={busy}
                    canModify
                    onStatus={onStatus}
                    onResetPassword={onResetPassword}
                    onDelete={onDelete}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {s.enrollments.length === 0 && (
                    <span className="text-[11px] font-semibold text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded px-2 py-1">
                      {a.noGroupYet}
                    </span>
                  )}
                  {s.enrollments.map((e) => {
                    const info = groupIndex.get(e.groupId);
                    const siblings = info?.course.groups ?? [];
                    const what = `${info?.course.title ?? ''} · ${info?.group.name ?? ''}`;
                    return (
                      <div
                        key={e.id}
                        className="inline-flex items-center gap-2 text-[11px] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-2.5 py-1.5"
                      >
                        <span className="font-semibold text-[#1B4396]">{info?.course.title ?? e.courseId}</span>
                        <select
                          value={e.groupId}
                          disabled={busy || siblings.length < 2}
                          onChange={(ev) => onMove(e.id, ev.target.value)}
                          aria-label={a.moveToGroup}
                          className="text-[11px] bg-white border border-[#BFDBFE] rounded px-1 py-0.5"
                        >
                          {siblings.map((g) => (
                            <option key={g.id} value={g.id} disabled={g.id !== e.groupId && g.studentCount >= g.capacity}>
                              {g.name} ({g.studentCount}/{g.capacity})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onRemove(e.id, what)}
                          aria-label={`${a.removeFromGroup} ${what}`}
                          className="text-[#B91C1C] hover:text-[#7F1D1D] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {s.status === 'active' && (
                  <form
                    className="flex flex-wrap items-center gap-2"
                    onSubmit={(ev) => {
                      ev.preventDefault();
                      if (pick[s.id]) onEnroll(s, pick[s.id]!);
                    }}
                  >
                    <select
                      value={pick[s.id] ?? ''}
                      onChange={(ev) => setPick((prev) => ({ ...prev, [s.id]: ev.target.value }))}
                      aria-label={a.addToGroup}
                      className={`${input} w-auto min-w-64`}
                    >
                      <option value="">{a.chooseGroup}</option>
                      {courses
                        .filter((c) => !takenCourses.has(c.id) && c.groups.length > 0)
                        .map((c) => (
                          <optgroup key={c.id} label={c.title}>
                            {c.groups.map((g) => (
                              <option key={g.id} value={g.id} disabled={g.studentCount >= g.capacity}>
                                {g.name} · {g.schedule} · {g.professorName ?? a.noProfessor} ({g.studentCount}/{g.capacity})
                              </option>
                            ))}
                          </optgroup>
                        ))}
                    </select>
                    <button type="submit" disabled={busy || !pick[s.id]} className={btnPrimary}>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      {a.addToGroup}
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface GroupDraft {
  id?: string;
  courseId: string;
  name: string;
  professorId: string;
  schedule: string;
  room: string;
  capacity: string;
  startDate: string;
}

function GroupsSection({
  token,
  courses,
  professors,
  users,
  busy,
  run,
  onCourseUpdated,
}: {
  token: string;
  courses: Course[];
  professors: DirectoryUser[];
  users: DirectoryUser[];
  busy: boolean;
  run: (action: () => Promise<string | void>, reload?: boolean) => Promise<boolean>;
  onCourseUpdated: (course: Course) => void;
}) {
  const { t } = useI18n();
  const a = t.admin;
  const [draft, setDraft] = useState<GroupDraft | null>(null);
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);

  const studentsByGroup = useMemo(() => {
    const map = new Map<string, DirectoryUser[]>();
    for (const u of users) {
      for (const e of u.enrollments) map.set(e.groupId, [...(map.get(e.groupId) ?? []), u]);
    }
    return map;
  }, [users]);

  function edit(courseId: string, g?: CourseGroup) {
    setDraft({
      id: g?.id,
      courseId,
      name: g?.name ?? '',
      professorId: g?.professorId ?? '',
      schedule: g?.schedule ?? '',
      room: g?.room ?? '',
      capacity: String(g?.capacity ?? 15),
      startDate: g?.startDate ?? '',
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const body = {
      name: draft.name,
      professorId: draft.professorId || null,
      schedule: draft.schedule,
      room: draft.room,
      capacity: Number(draft.capacity),
      startDate: draft.startDate || null,
    };
    const ok = await run(async () => {
      const res = draft.id
        ? await apiRequest<{ course: Course }>(`/api/director/groups/${draft.id}`, { method: 'PATCH', token, body })
        : await apiRequest<{ course: Course }>('/api/director/groups', {
            method: 'POST',
            token,
            body: { ...body, courseId: draft.courseId },
          });
      onCourseUpdated(res.course);
      return `${draft.name} · ${a.savedMsg}`;
    });
    if (ok) setDraft(null);
  }

  function remove(g: CourseGroup) {
    if (!window.confirm(`${a.deleteGroupConfirm} ${g.name}?`)) return;
    run(async () => {
      const res = await apiRequest<{ course: Course }>(`/api/director/groups/${g.id}`, { method: 'DELETE', token });
      onCourseUpdated(res.course);
      return `${g.name} · ${a.deletedMsg}`;
    }, false);
  }

  return (
    <div className="space-y-4">
      {courses.map((course) => (
        <div key={course.id} className={`${card} p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">{course.title}</h3>
              <div className="text-[11px] text-[#475569]">
                {course.groups.length} {course.groups.length === 1 ? t.courseCard.group : t.courseCard.groups}
              </div>
            </div>
            <button type="button" onClick={() => edit(course.id)} className={btnGhost}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {a.newGroup}
            </button>
          </div>

          {draft && draft.courseId === course.id && (
            <form onSubmit={save} className="mb-4 p-4 bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className={label} htmlFor="g-name">{a.groupName}</label>
                <input id="g-name" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={a.groupNamePlaceholder} className={input} />
              </div>
              <div>
                <label className={label} htmlFor="g-prof">{a.professor}</label>
                <select id="g-prof" value={draft.professorId} onChange={(e) => setDraft({ ...draft, professorId: e.target.value })} className={input}>
                  <option value="">{a.noProfessor}</option>
                  {professors.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label} htmlFor="g-schedule">{a.schedule}</label>
                <input id="g-schedule" required value={draft.schedule} onChange={(e) => setDraft({ ...draft, schedule: e.target.value })} placeholder={a.schedulePlaceholder} className={input} />
              </div>
              <div>
                <label className={label} htmlFor="g-room">{a.room}</label>
                <input id="g-room" required value={draft.room} onChange={(e) => setDraft({ ...draft, room: e.target.value })} placeholder={a.roomPlaceholder} className={input} />
              </div>
              <div>
                <label className={label} htmlFor="g-cap">{a.capacity}</label>
                <input id="g-cap" type="number" min={1} max={200} required value={draft.capacity} onChange={(e) => setDraft({ ...draft, capacity: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label} htmlFor="g-start">{a.startDate}</label>
                <input id="g-start" type="date" value={draft.startDate} onChange={(e) => setDraft({ ...draft, startDate: e.target.value })} className={input} />
              </div>
              <div className="md:col-span-3 flex gap-2">
                <button type="submit" disabled={busy} className={btnPrimary}>{a.save}</button>
                <button type="button" onClick={() => setDraft(null)} className={btnGhost}>{a.cancel}</button>
              </div>
            </form>
          )}

          {course.groups.length === 0 ? (
            <Empty text={a.noGroups} />
          ) : (
            <div className="divide-y divide-[#E2E6EE] border border-[#E2E6EE] rounded-lg">
              {course.groups.map((g) => {
                const members = studentsByGroup.get(g.id) ?? [];
                return (
                  <div key={g.id} className="p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-[#0F172A]">{g.name}</div>
                        <div className="text-[#475569] mt-0.5">
                          {g.schedule} · {g.room} · {g.professorName ?? <span className="text-[#B45309]">{a.noProfessor}</span>}
                          {g.startDate ? ` · ${a.startDate} ${formatShortDate(g.startDate)}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOpenGroupId(openGroupId === g.id ? null : g.id)}
                          className={`${btnGhost} font-mono`}
                        >
                          <Users className="w-3.5 h-3.5" aria-hidden="true" />
                          {g.studentCount}/{g.capacity}
                        </button>
                        <button type="button" onClick={() => edit(course.id, g)} className={btnGhost} aria-label={`${a.edit} ${g.name}`}>
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button type="button" disabled={busy} onClick={() => remove(g)} className={btnDanger} aria-label={`${a.delete} ${g.name}`}>
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    {openGroupId === g.id && (
                      <ul className="mt-3 p-3 bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg space-y-1">
                        {members.length === 0 ? (
                          <li className="text-[#64748B]">{a.groupEmpty}</li>
                        ) : (
                          members.map((m) => (
                            <li key={m.id} className="font-mono text-[#334155]">
                              {m.name} · {m.phone ?? m.email}
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

interface CourseDraft {
  id?: string;
  code: string;
  title: string;
  subtitle: string;
  category: CourseCategory;
  level: string;
  priceMad: string;
  billingUnit: BillingUnit;
  durationLabel: string;
  hoursPerWeek: string;
  imageUrl: string;
  overview: string;
  outcomes: string;
  published: boolean;
}

function CoursesSection({
  token,
  courses,
  busy,
  run,
  onCourseUpdated,
  onCourseDeleted,
}: {
  token: string;
  courses: Course[];
  busy: boolean;
  run: (action: () => Promise<string | void>, reload?: boolean) => Promise<boolean>;
  onCourseUpdated: (course: Course) => void;
  onCourseDeleted: (courseId: string) => void;
}) {
  const { t } = useI18n();
  const a = t.admin;
  const [draft, setDraft] = useState<CourseDraft | null>(null);

  function edit(c?: Course) {
    setDraft({
      id: c?.id,
      code: c?.code ?? '',
      title: c?.title ?? '',
      subtitle: c?.subtitle ?? '',
      category: c?.category ?? 'Languages',
      level: c?.level ?? '',
      priceMad: c ? String(c.priceCents / 100) : '',
      billingUnit: c?.billingUnit ?? 'month',
      durationLabel: c?.durationLabel ?? '',
      hoursPerWeek: String(c?.hoursPerWeek ?? 4),
      imageUrl: c?.imageUrl ?? '',
      overview: c?.overview ?? '',
      outcomes: c?.outcomes.join('\n') ?? '',
      published: c?.published ?? true,
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const body = {
      code: draft.code,
      title: draft.title,
      subtitle: draft.subtitle,
      category: draft.category,
      level: draft.level,
      priceMad: Number(draft.priceMad.replace(',', '.')),
      billingUnit: draft.billingUnit,
      durationLabel: draft.durationLabel,
      hoursPerWeek: Number(draft.hoursPerWeek),
      imageUrl: draft.imageUrl,
      overview: draft.overview,
      outcomes: draft.outcomes.split('\n').map((l) => l.trim()).filter(Boolean),
      published: draft.published,
    };
    const ok = await run(async () => {
      const res = draft.id
        ? await apiRequest<{ course: Course }>(`/api/courses/${draft.id}`, { method: 'PATCH', token, body })
        : await apiRequest<{ course: Course }>('/api/courses', { method: 'POST', token, body });
      onCourseUpdated(res.course);
      return `${res.course.title} · ${a.savedMsg}`;
    }, false);
    if (ok) setDraft(null);
  }

  function remove(c: Course) {
    if (!window.confirm(`${a.deleteCourseConfirm} ${c.title}?`)) return;
    run(async () => {
      await apiRequest(`/api/courses/${c.id}`, { method: 'DELETE', token });
      onCourseDeleted(c.id);
      return `${c.title} · ${a.deletedMsg}`;
    }, false);
  }

  const set = <K extends keyof CourseDraft>(key: K, value: CourseDraft[K]) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d));

  return (
    <div className={`${card} p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#0F172A]">{a.coursesTitle}</h3>
          <p className="text-xs text-[#475569] mt-0.5">{a.coursesDesc}</p>
        </div>
        <button type="button" onClick={() => edit()} className={btnPrimary}>
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          {a.newCourse}
        </button>
      </div>

      {draft && (
        <form onSubmit={save} className="mb-5 p-4 bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className={label} htmlFor="c-code">{a.courseCode}</label>
            <input id="c-code" required value={draft.code} onChange={(e) => set('code', e.target.value)} placeholder="DEU-A1B2" className={input} />
          </div>
          <div className="md:col-span-3">
            <label className={label} htmlFor="c-title">{a.courseTitle}</label>
            <input id="c-title" required value={draft.title} onChange={(e) => set('title', e.target.value)} className={input} />
          </div>
          <div className="md:col-span-4">
            <label className={label} htmlFor="c-subtitle">{a.courseSubtitle}</label>
            <input id="c-subtitle" required value={draft.subtitle} onChange={(e) => set('subtitle', e.target.value)} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="c-cat">{a.category}</label>
            <select id="c-cat" value={draft.category} onChange={(e) => set('category', e.target.value as CourseCategory)} className={input}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{t.categories[c]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="c-level">{a.level}</label>
            <input id="c-level" required value={draft.level} onChange={(e) => set('level', e.target.value)} placeholder="A1 → B2" className={input} />
          </div>
          <div>
            <label className={label} htmlFor="c-price">{a.priceMad}</label>
            <input id="c-price" required inputMode="decimal" value={draft.priceMad} onChange={(e) => set('priceMad', e.target.value)} placeholder="300" className={input} />
          </div>
          <div>
            <label className={label} htmlFor="c-billing">{a.billingUnit}</label>
            <select id="c-billing" value={draft.billingUnit} onChange={(e) => set('billingUnit', e.target.value as BillingUnit)} className={input}>
              {BILLING.map((b) => (
                <option key={b} value={b}>{t.billing[b]}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={label} htmlFor="c-duration">{a.durationLabel}</label>
            <input id="c-duration" required value={draft.durationLabel} onChange={(e) => set('durationLabel', e.target.value)} placeholder={a.durationPlaceholder} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="c-hours">{a.hoursPerWeek}</label>
            <input id="c-hours" type="number" min={1} max={40} required value={draft.hoursPerWeek} onChange={(e) => set('hoursPerWeek', e.target.value)} className={input} />
          </div>
          <div className="flex items-end">
            <label className="inline-flex items-center gap-2 text-xs text-[#334155] cursor-pointer pb-2">
              <input type="checkbox" checked={draft.published} onChange={(e) => set('published', e.target.checked)} />
              {a.published}
            </label>
          </div>
          <div className="md:col-span-4">
            <label className={label} htmlFor="c-image">{a.imageUrl}</label>
            <input id="c-image" value={draft.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} placeholder="/images/courses/german.jpg" className={input} />
          </div>
          <div className="md:col-span-4">
            <label className={label} htmlFor="c-overview">{a.overview}</label>
            <textarea id="c-overview" required rows={3} value={draft.overview} onChange={(e) => set('overview', e.target.value)} className={input} />
          </div>
          <div className="md:col-span-4">
            <label className={label} htmlFor="c-outcomes">{a.outcomes}</label>
            <textarea id="c-outcomes" rows={3} value={draft.outcomes} onChange={(e) => set('outcomes', e.target.value)} className={input} />
          </div>
          <div className="md:col-span-4 flex gap-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{a.save}</button>
            <button type="button" onClick={() => setDraft(null)} className={btnGhost}>{a.cancel}</button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[#E2E6EE] border border-[#E2E6EE] rounded-lg">
        {courses.map((c) => (
          <div key={c.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 min-w-0">
              {c.imageUrl && <img src={c.imageUrl} alt="" className="w-14 h-10 object-cover rounded border border-[#E2E6EE]" />}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#0F172A] truncate">{c.title}</span>
                  {!c.published && (
                    <span className="px-2 py-0.5 text-[10px] font-semibold text-[#475569] bg-[#F1F4F9] border border-[#E2E6EE] rounded">
                      {a.hidden}
                    </span>
                  )}
                </div>
                <div className="font-mono text-[#475569]">
                  {c.code} · {c.level} · {formatMad(c.priceCents)} {t.billing[c.billingUnit]} · {c.groups.length}{' '}
                  {c.groups.length === 1 ? t.courseCard.group : t.courseCard.groups}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => edit(c)} className={btnGhost}>
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                {a.edit}
              </button>
              <button type="button" disabled={busy} onClick={() => remove(c)} className={btnDanger} aria-label={`${a.delete} ${c.title}`}>
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamSection({
  me,
  token,
  team,
  groupIndex,
  busy,
  run,
  onStatus,
  onResetPassword,
  onDelete,
}: {
  me: AuthUser;
  token: string;
  team: DirectoryUser[];
  groupIndex: Map<string, { course: Course; group: CourseGroup }>;
  busy: boolean;
  run: (action: () => Promise<string | void>, reload?: boolean) => Promise<boolean>;
  onStatus: (u: DirectoryUser, s: 'active' | 'disabled') => void;
  onResetPassword: (u: DirectoryUser, pw: string) => Promise<boolean>;
  onDelete: (u: DirectoryUser) => void;
}) {
  const { t } = useI18n();
  const a = t.admin;
  const empty = { name: '', username: '', email: '', phone: '', password: '', role: 'professor' as UserRole };
  const [form, setForm] = useState<typeof empty | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const ok = await run(async () => {
      await apiRequest('/api/director/users', { method: 'POST', token, body: form });
      return `${form.name} (@${form.username}) · ${a.createdMsg}`;
    });
    if (ok) setForm(null);
  }

  return (
    <div className={`${card} p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#0F172A]">{a.teamTitle}</h3>
          <p className="text-xs text-[#475569] mt-0.5">{a.teamDesc}</p>
        </div>
        <button type="button" onClick={() => setForm(empty)} className={btnPrimary}>
          <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
          {a.createAccount}
        </button>
      </div>

      {form && (
        <form onSubmit={create} className="mb-5 p-4 bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className={label} htmlFor="u-role">{a.role}</label>
            <select id="u-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} className={input}>
              <option value="professor">{a.roles.professor}</option>
              <option value="student">{a.roles.student}</option>
              <option value="director">{a.roles.director}</option>
            </select>
          </div>
          <div>
            <label className={label} htmlFor="u-name">{a.fullName}</label>
            <input id="u-name" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="u-username">{a.username}</label>
            <input id="u-username" required minLength={3} maxLength={32} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="u-email">{a.email}</label>
            <input id="u-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="u-phone">{a.phone}</label>
            <input id="u-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="u-password">{a.initialPassword}</label>
            <input id="u-password" type="text" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={input} />
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button type="submit" disabled={busy} className={btnPrimary}>{a.create}</button>
            <button type="button" onClick={() => setForm(null)} className={btnGhost}>{a.cancel}</button>
          </div>
        </form>
      )}

      <div className="divide-y divide-[#E2E6EE] border border-[#E2E6EE] rounded-lg">
        {team.map((u) => (
          <div key={u.id} className="p-4 flex flex-wrap items-start justify-between gap-3 text-xs">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[#0F172A]">{u.name}</span>
                <span className="px-2 py-0.5 text-[10px] font-semibold text-[#1B4396] bg-[#EFF6FF] border border-[#BFDBFE] rounded">
                  {a.roles[u.role]}
                </span>
                <StatusBadge status={u.status} />
              </div>
              <div className="font-mono text-[#475569] mt-0.5">
                @{u.username} · {u.email} · {u.phone ?? '—'}
              </div>
              {u.role === 'professor' && (
                <div className="text-[#334155] mt-1">
                  {u.teachingGroupIds.length === 0
                    ? a.noGroupsTaught
                    : u.teachingGroupIds
                        .map((id) => groupIndex.get(id))
                        .filter(Boolean)
                        .map((x) => `${x!.course.title} · ${x!.group.name}`)
                        .join(' | ')}
                </div>
              )}
            </div>
            <AccountActions
              u={u}
              busy={busy}
              canModify={u.id !== me.id}
              onStatus={onStatus}
              onResetPassword={onResetPassword}
              onDelete={onDelete}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
