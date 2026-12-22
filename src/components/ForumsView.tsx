import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUp,
  CheckCircle2,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { apiRequest, formatRelativeTime } from '../lib/format';
import type {
  AuthUser,
  Course,
  ForumCategory,
  ForumThread,
} from '../types/academy';

interface ForumsViewProps {
  threads: ForumThread[];
  courses: Course[];
  enrolledCourseIds?: Set<string>;
  teachingCourseIds?: Set<string>;
  user: AuthUser | null;
  token: string | null;
  embedded?: boolean;
  onThreadCreated: (thread: ForumThread) => void;
  onThreadUpdated: (thread: ForumThread) => void;
  onRequireAuth: () => void;
}

export const ForumsView: React.FC<ForumsViewProps> = ({
  threads,
  courses,
  enrolledCourseIds,
  teachingCourseIds,
  user,
  token,
  embedded = false,
  onThreadCreated,
  onThreadUpdated,
  onRequireAuth,
}) => {
  const { t } = useI18n();
  const isDirector = user?.role === 'director';
  const isProfessor = user?.role === 'professor';
  const allowedCourseIds = useMemo(() => {
    if (isDirector) return null;
    if (isProfessor) return teachingCourseIds ?? new Set<string>();
    return enrolledCourseIds ?? new Set<string>();
  }, [isDirector, isProfessor, teachingCourseIds, enrolledCourseIds]);

  const scopedCourses = useMemo(() => {
    if (allowedCourseIds) {
      return courses.filter((c) => allowedCourseIds.has(c.id));
    }
    return courses;
  }, [courses, allowedCourseIds]);

  const [boardFilter, setBoardFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    threads[0]?.id ?? null
  );

  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCourseId, setNewCourseId] = useState('');
  const [newCategory, setNewCategory] = useState<ForumCategory>('Question');
  const [newBody, setNewBody] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isDirector) {
      if (scopedCourses.length > 0 && !scopedCourses.some((c) => c.id === newCourseId)) {
        setNewCourseId(scopedCourses[0]!.id);
      } else if (scopedCourses.length === 0) {
        setNewCourseId('');
      }
      if (boardFilter !== 'ALL' && !scopedCourses.some((c) => c.code === boardFilter)) {
        setBoardFilter('ALL');
      }
    }
  }, [isDirector, scopedCourses, newCourseId, boardFilter]);

  const visibleThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (allowedCourseIds) {
        if (!t.courseId || !allowedCourseIds.has(t.courseId)) {
          return false;
        }
      }
      const matchesBoard =
        boardFilter === 'ALL' || t.courseCode === boardFilter;
      const matchesQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.body.toLowerCase().includes(q) ||
        t.authorName.toLowerCase().includes(q);
      return matchesBoard && matchesQuery;
    });
  }, [threads, boardFilter, searchQuery, allowedCourseIds]);

  const activeThread = useMemo(() => {
    return (
      visibleThreads.find((t) => t.id === selectedThreadId) ??
      visibleThreads[0] ??
      null
    );
  }, [visibleThreads, selectedThreadId]);

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ thread: ForumThread }>('/api/forums', {
        method: 'POST',
        token,
        body: {
          title: newTitle,
          courseId: newCourseId || (!isDirector ? scopedCourses[0]?.id ?? null : null),
          category: newCategory,
          body: newBody,
        },
      });
      onThreadCreated(res.thread);
      setSelectedThreadId(res.thread.id);
      setNewTitle('');
      setNewBody('');
      setShowNewForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish thread.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThread) return;
    if (!token) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ thread: ForumThread }>(
        `/api/forums/${activeThread.id}/replies`,
        {
          method: 'POST',
          token,
          body: { body: replyBody },
        }
      );
      onThreadUpdated(res.thread);
      setReplyBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post reply.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpvote(threadId: string) {
    if (!token) {
      onRequireAuth();
      return;
    }
    try {
      const res = await apiRequest<{ thread: ForumThread }>(
        `/api/forums/${threadId}/upvote`,
        {
          method: 'POST',
          token,
        }
      );
      onThreadUpdated(res.thread);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record upvote.');
    }
  }

  return (
    <section className={embedded ? 'w-full' : 'max-w-[1280px] mx-auto px-6 py-8'}>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-mono text-[#1B4396] mb-1">
            {t.forums.kicker}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]">
            {t.forums.title}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!user) {
              onRequireAuth();
              return;
            }
            setShowNewForm((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] transition-colors cursor-pointer self-start md:self-auto"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          New Discussion Thread
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 px-4 py-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg"
        >
          {error}
        </div>
      )}

      {/* New Thread Composer */}
      {showNewForm && (
        <form
          onSubmit={handleCreateThread}
          className="mb-6 bg-white border border-[#E2E6EE] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Start a Course Discussion
            </h2>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Course Board
              </label>
              <select
                value={newCourseId}
                onChange={(e) => setNewCourseId(e.target.value)}
                required={!isDirector}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
              >
                {isDirector && <option value="">GENERAL — Study Hall</option>}
                {scopedCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as ForumCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
              >
                <option value="Question">Question</option>
                <option value="Study Group">Study Group</option>
                <option value="Resource">Resource</option>
                {(user?.role === 'professor' || user?.role === 'director') && (
                  <option value="Announcement">Announcement</option>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Thread Title
              </label>
              <input
                type="text"
                required
                minLength={4}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Question on Module 01 problem set..."
                className="w-full px-3 py-2 text-sm border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Details &amp; Context
            </label>
            <textarea
              required
              minLength={8}
              rows={4}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Share your question, proof attempt, or study group schedule..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish Thread'}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F7] border border-[#E2E6EE] rounded-lg">
          <button
            type="button"
            onClick={() => setBoardFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              boardFilter === 'ALL'
                ? 'bg-white text-[#0F172A] font-semibold shadow-xs'
                : 'text-[#475569]'
            }`}
          >
            {isDirector
              ? 'All Boards'
              : isProfessor
              ? 'My Taught Course Boards'
              : 'My Enrolled Boards'}
          </button>
          {scopedCourses.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setBoardFilter(c.code)}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md cursor-pointer ${
                boardFilter === c.code
                  ? 'bg-white text-[#1B4396] font-semibold shadow-xs'
                  : 'text-[#475569]'
              }`}
            >
              {c.code}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search discussions..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
          />
        </div>
      </div>

      {/* Two-Pane Forum Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Thread List */}
        <div className="lg:col-span-5 bg-white border border-[#E2E6EE] rounded-xl divide-y divide-[#E2E6EE] overflow-hidden">
          {visibleThreads.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-[#0F172A]">No threads match this filter</p>
              <p className="text-xs text-[#475569] mt-1">
                Try clearing the search query or starting a new topic.
              </p>
            </div>
          ) : (
            visibleThreads.map((thread) => {
              const isSelected = activeThread?.id === thread.id;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setSelectedThreadId(thread.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#EFF6FF]' : 'bg-white hover:bg-[#F8F9FB]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#475569] mb-1">
                    <div className="flex items-center gap-1.5">
                      {thread.pinned && (
                        <Pin className="w-3 h-3 text-[#1B4396]" aria-hidden="true" />
                      )}
                      <span className="text-[#1B4396] font-semibold">
                        {thread.courseCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{thread.category}</span>
                    </div>
                    <span className="tabular-nums">
                      {formatRelativeTime(thread.createdAt)}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-[#0F172A] leading-snug mb-2">
                    {thread.title}
                  </h3>

                  <div className="flex items-center justify-between text-xs text-[#475569]">
                    <span>
                      {thread.authorName} · {thread.authorRole}
                    </span>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span>{thread.upvotes} votes</span>
                      <span>{thread.replies.length} replies</span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Thread Reader & Replies */}
        <div className="lg:col-span-7 bg-white border border-[#E2E6EE] rounded-xl overflow-hidden">
          {activeThread ? (
            <div>
              <div className="p-6 border-b border-[#E2E6EE]">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#475569]">
                    <span className="text-[#1B4396] font-semibold">
                      {activeThread.courseCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeThread.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(activeThread.createdAt)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUpvote(activeThread.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium border rounded-lg transition-colors cursor-pointer ${
                      user && activeThread.upvotedBy.includes(user.id)
                        ? 'bg-[#1B4396] text-white border-[#1B4396]'
                        : 'bg-white text-[#0F172A] border-[#D8DFE9] hover:bg-[#F1F4F9]'
                    }`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{activeThread.upvotes}</span>
                  </button>
                </div>

                <h2 className="font-display text-xl font-bold text-[#0F172A] mb-3">
                  {activeThread.title}
                </h2>

                <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">
                  {activeThread.body}
                </p>

                <div className="mt-4 pt-4 border-t border-[#E2E6EE] text-xs text-[#475569]">
                  Posted by <span className="font-semibold text-[#0F172A]">{activeThread.authorName}</span> ({activeThread.authorRole})
                </div>
              </div>

              {/* Replies */}
              <div className="p-6 space-y-4 bg-[#FAFBFD] border-b border-[#E2E6EE]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                  <MessageSquare className="w-4 h-4 text-[#1B4396]" aria-hidden="true" />
                  <span>{activeThread.replies.length} Replies</span>
                </div>

                {activeThread.replies.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No replies yet. Share the first explanation or study link below.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activeThread.replies.map((reply) => (
                      <div
                        key={reply.id}
                        className="p-4 bg-white border border-[#E2E6EE] rounded-lg"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#0F172A]">
                              {reply.authorName}
                            </span>
                            <span className="text-[#64748B]">· {reply.authorRole}</span>
                            {reply.endorsed && (
                              <span className="inline-flex items-center gap-1 text-[#15803D] font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Faculty Verified
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-[#64748B]">
                            {formatRelativeTime(reply.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">
                          {reply.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Reply Input */}
              <form onSubmit={handleAddReply} className="p-5 bg-white">
                <label className="block text-xs font-semibold text-[#0F172A] mb-2">
                  Add Reply
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    required
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder={
                      user
                        ? 'Write a helpful response or follow-up question...'
                        : 'Sign in to reply to this thread...'
                    }
                    className="flex-1 px-3.5 py-2.5 text-sm border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    Post Reply
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="p-10 text-center text-sm text-[#475569]">
              Select a discussion thread to read replies.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
