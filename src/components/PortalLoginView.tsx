import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  GraduationCap,
  LogIn,
  MessageSquare,
  UserPlus,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { apiRequest, formatMad } from '../lib/format';
import type { AuthUser, Course } from '../types/academy';

interface PortalLoginViewProps {
  courses: Course[];
  /** set when the visitor clicked "Register" on a course: opens the sign-up form with it selected */
  requestedCourseId?: string | null;
  onAuthenticated: (token: string, user: AuthUser) => void;
  onBackToOverview: () => void;
}

const inputClass =
  'w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]';
const labelClass = 'block text-xs font-semibold text-[#0F172A] mb-1.5';

export const PortalLoginView: React.FC<PortalLoginViewProps> = ({
  courses,
  requestedCourseId,
  onAuthenticated,
  onBackToOverview,
}) => {
  const { t } = useI18n();
  const p = t.portalLogin;
  const [mode, setMode] = useState<'login' | 'register' | 'registered'>(
    requestedCourseId ? 'register' : 'login'
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // sign in
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // register
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [username, setUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [courseId, setCourseId] = useState(requestedCourseId ?? '');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (requestedCourseId) {
      setCourseId(requestedCourseId);
      setMode('register');
    }
  }, [requestedCourseId]);

  function switchMode(next: 'login' | 'register') {
    setMode(next);
    setError(null);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : p.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (regPassword !== regConfirm) {
      setError(p.passwordMismatch);
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { name, email, phone, username, password: regPassword, requestedCourseId: courseId, note },
      });
      setMode('registered');
      setIdentifier(username);
      setRegPassword('');
      setRegConfirm('');
    } catch (err) {
      setError(err instanceof Error ? err.message : p.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-12">
      <div className="mb-6">
        <button
          type="button"
          onClick={onBackToOverview}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#1B4396] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
          {p.backToOverview}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5 bg-[#1B4396] text-white rounded-xl p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono text-blue-100 mb-4">
              <GraduationCap className="w-4 h-4" aria-hidden="true" />
              <span>{p.kicker}</span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white mb-4">{p.title}</h1>
            <p className="text-sm text-blue-100 leading-relaxed mb-8">{p.subtitle}</p>

            <div className="space-y-5 pt-6 border-t border-white/15">
              {[
                { icon: BookOpen, title: p.feature1Title, desc: p.feature1Desc },
                { icon: Calendar, title: p.feature2Title, desc: p.feature2Desc },
                { icon: MessageSquare, title: p.feature3Title, desc: p.feature3Desc },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex items-start gap-3.5">
                  <Icon className="w-5 h-5 text-blue-200 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-semibold text-white">{title}</div>
                    <div className="text-xs text-blue-100/90 mt-0.5">{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-8 pt-4 border-t border-white/15 text-[11px] text-blue-100/80">{p.approvalNote}</p>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E2E6EE] rounded-xl p-8 lg:p-10">
          {mode === 'registered' ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-8">
              <CheckCircle2 className="w-12 h-12 text-[#15803D] mb-4" aria-hidden="true" />
              <h2 className="font-display text-2xl font-bold text-[#0F172A]">{p.successTitle}</h2>
              <p className="text-sm text-[#475569] mt-2 max-w-md leading-relaxed">{p.successBody}</p>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] cursor-pointer"
              >
                {p.successBackToLogin}
              </button>
            </div>
          ) : (
            <>
              <div
                role="tablist"
                aria-label={p.title}
                className="grid grid-cols-2 gap-1 p-1 bg-[#EFF2F7] border border-[#E2E6EE] rounded-lg mb-7"
              >
                {(['login', 'register'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => switchMode(m)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs rounded-md transition-colors cursor-pointer ${
                      mode === m
                        ? 'bg-white text-[#0F172A] font-semibold shadow-xs'
                        : 'font-medium text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {m === 'login' ? (
                      <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {m === 'login' ? p.tabSignIn : p.tabRegister}
                  </button>
                ))}
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-5 px-4 py-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg"
                >
                  {error}
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-5">
                  <div>
                    <label htmlFor="login-identifier" className={labelClass}>
                      {p.usernameOrEmailLabel}
                    </label>
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={p.usernameOrEmailPlaceholder}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="login-password" className={labelClass}>
                      {p.passwordLabel}
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className={inputClass}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    {submitting ? p.verifying : p.signInBtn}
                  </button>
                  <p className="text-xs text-[#475569] text-center">
                    {p.noAccount}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-semibold text-[#1B4396] hover:underline cursor-pointer"
                    >
                      {p.createAccountLink}
                    </button>
                  </p>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F172A]">{p.registerTitle}</h2>
                    <p className="text-xs text-[#475569] mt-1">{p.registerDesc}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-name" className={labelClass}>
                        {p.fullNameLabel}
                      </label>
                      <input
                        id="reg-name"
                        required
                        minLength={3}
                        maxLength={100}
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={p.fullNamePlaceholder}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-email" className={labelClass}>
                        {p.emailLabel}
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={p.emailPlaceholder}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-phone" className={labelClass}>
                        {p.phoneLabel}
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        required
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={p.phonePlaceholder}
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-username" className={labelClass}>
                        {p.usernameLabel}
                      </label>
                      <input
                        id="reg-username"
                        required
                        minLength={3}
                        maxLength={32}
                        pattern="[A-Za-z0-9._\-]+"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={p.usernamePlaceholder}
                        className={inputClass}
                      />
                      <p className="text-[11px] text-[#64748B] mt-1">{p.usernameHint}</p>
                    </div>
                    <div>
                      <label htmlFor="reg-password" className={labelClass}>
                        {p.passwordLabel} <span className="font-normal text-[#64748B]">{p.min8}</span>
                      </label>
                      <input
                        id="reg-password"
                        type="password"
                        required
                        minLength={8}
                        maxLength={128}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-confirm" className={labelClass}>
                        {p.confirmPasswordLabel}
                      </label>
                      <input
                        id="reg-confirm"
                        type="password"
                        required
                        minLength={8}
                        maxLength={128}
                        autoComplete="new-password"
                        value={regConfirm}
                        onChange={(e) => setRegConfirm(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-course" className={labelClass}>
                        {p.courseLabel}
                      </label>
                      <select
                        id="reg-course"
                        value={courseId}
                        onChange={(e) => setCourseId(e.target.value)}
                        className={inputClass}
                      >
                        <option value="">{p.courseNone}</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} · {formatMad(c.priceCents)} {t.billing[c.billingUnit]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-note" className={labelClass}>
                        {p.noteLabel}
                      </label>
                      <textarea
                        id="reg-note"
                        rows={3}
                        maxLength={500}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={p.notePlaceholder}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    {submitting ? p.registering : p.registerBtn}
                  </button>
                  <p className="text-xs text-[#475569] text-center">
                    {p.haveAccount}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#1B4396] hover:underline cursor-pointer"
                    >
                      {p.tabSignIn}
                    </button>
                  </p>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};
