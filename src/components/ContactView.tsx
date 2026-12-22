import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { apiRequest } from '../lib/format';

export const ContactView: React.FC = () => {
  const { t } = useI18n();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ inquiryId: string }>('/api/contact', {
        method: 'POST',
        body: { name, email, phone, subject, message },
      });
      setConfirmedId(res.inquiryId);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send inquiry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="bg-white pb-16">
      {/* Dark Slate Hero Banner with Right Advisor Photography (modeled on reference PNG) */}
      <section className="relative bg-[#1E2B3B] text-white overflow-hidden">
        {/* Background Image + Directional Contrast Scrim */}
        {!heroImgFailed && (
          <div className="absolute inset-0">
            <img
              src="/images/contact_advisor_desk_1796032814292.jpg"
              alt="Hadouch Academy academic advisor ready to assist students"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover object-center opacity-75"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-[#1E2B3B] via-[#1E2B3B]/92 to-[#1E2B3B]/35"
            />
          </div>
        )}

        <div className="relative max-w-[1280px] mx-auto px-6 pt-14 pb-28 md:pt-20 md:pb-32">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold tracking-wider text-slate-200 mb-5">
              <MessageCircle className="w-3.5 h-3.5 text-[#F4B932]" aria-hidden="true" />
              <span>{t.contact.eyebrow}</span>
            </div>

            <h1
              className="font-display font-bold tracking-tight text-white leading-[1.08] mb-4"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.5rem)' }}
            >
              {t.contact.title}
            </h1>

            <p className="text-base md:text-lg text-slate-200/95 leading-relaxed mb-4">
              {t.contact.subtitle}
            </p>

            {/* WhatsApp number directly under the subtitle */}
            <div className="mb-6">
              <a
                href={t.contact.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-emerald-100 bg-emerald-600/25 border border-emerald-400/40 rounded-lg hover:bg-emerald-600/40 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                <span>{t.contact.whatsappLabel}:</span>
                <span dir="ltr" className="font-mono font-bold tabular-nums text-white">
                  {t.contact.whatsappNumber}
                </span>
              </a>
            </div>

            <a
              href="tel:+496519824100"
              dir="ltr"
              className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-bold text-[#0F172A] bg-[#F4B932] rounded-lg hover:bg-[#eab026] transition-colors shadow-sm"
            >
              <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{t.contact.phoneNumber}</span>
            </a>
          </div>
        </div>
      </section>

      {/* 4 Overlapping Info Cards Straddling the Hero Bottom Edge */}
      <section className="relative z-10 max-w-[1280px] mx-auto px-6 -mt-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1: Email */}
          <a
            href={`mailto:${t.contact.cards.emailValue}`}
            className="bg-white border border-[#E2E6EE] border-t-[3px] border-t-[#0284C7] rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow block"
          >
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#0284C7] flex items-center justify-center mb-4">
              <Mail className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase mb-1.5">
              {t.contact.cards.emailLabel}
            </div>
            <div className="text-sm font-bold text-[#0F172A] break-all">
              {t.contact.cards.emailValue}
            </div>
            <div className="text-xs text-[#64748B] mt-1">
              {t.contact.cards.emailHint}
            </div>
          </a>

          {/* Card 2: Phone */}
          <a
            href="tel:+496519824100"
            className="bg-white border border-[#E2E6EE] border-t-[3px] border-t-[#0284C7] rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow block"
          >
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#0284C7] flex items-center justify-center mb-4">
              <Phone className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase mb-1.5">
              {t.contact.cards.phoneLabel}
            </div>
            <div dir="ltr" className="text-sm font-bold text-[#0F172A] tabular-nums rtl:text-right">
              {t.contact.cards.phoneValue}
            </div>
            <div className="text-xs text-[#64748B] mt-1">
              {t.contact.cards.phoneHint}
            </div>
          </a>

          {/* Card 3: Campus Office */}
          <div className="bg-white border border-[#E2E6EE] border-t-[3px] border-t-[#0284C7] rounded-xl p-6 shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#0284C7] flex items-center justify-center mb-4">
              <MapPin className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase mb-1.5">
              {t.contact.cards.officeLabel}
            </div>
            <div className="text-sm font-bold text-[#0F172A] leading-snug">
              {t.contact.cards.officeValue}
            </div>
            <div className="text-xs text-[#64748B] mt-1">
              {t.contact.cards.officeHint}
            </div>
          </div>

          {/* Card 4: Support Hours */}
          <div className="bg-white border border-[#E2E6EE] border-t-[3px] border-t-[#0284C7] rounded-xl p-6 shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#0284C7] flex items-center justify-center mb-4">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase mb-1.5">
              {t.contact.cards.hoursLabel}
            </div>
            <div className="text-sm font-bold text-[#0F172A]">
              {t.contact.cards.hoursValue}
            </div>
            <div className="text-xs text-[#64748B] mt-1">
              {t.contact.cards.hoursHint}
            </div>
          </div>
        </div>
      </section>

      {/* Direct Inquiry Form & Campus Info */}
      <section className="max-w-[1280px] mx-auto px-6 pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-[#F8F9FB] border border-[#E2E6EE] rounded-xl p-6 md:p-8">
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">
              {t.contact.formTitle}
            </h2>
            <p className="text-sm text-[#475569] mt-1.5 mb-6">
              {t.contact.formSubtitle}
            </p>

            {confirmedId ? (
              <div className="bg-white border border-[#BBF7D0] rounded-xl p-6 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-[#15803D] mx-auto" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  {t.contact.successTitle}
                </h3>
                <p className="text-sm text-[#475569] max-w-md mx-auto">
                  {t.contact.successBody}
                </p>
                <div className="font-mono text-xs text-[#1B4396] font-semibold">
                  {t.contact.refPrefix}: {confirmedId}
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmedId(null)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] cursor-pointer"
                  >
                    {t.contact.sendAnother}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="px-4 py-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg"
                  >
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                      {t.contact.nameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t.contact.namePlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                      {t.contact.emailLabel}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.contact.emailPlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                      {t.contact.phoneLabel}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t.contact.phonePlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                      {t.contact.subjectLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={t.contact.subjectPlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    {t.contact.messageLabel}
                  </label>
                  <textarea
                    required
                    minLength={10}
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={t.contact.messagePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
                  />
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    {submitting ? t.contact.submittingBtn : t.contact.submitBtn}
                  </button>
                </div>
              </form>
            )}
          </div>

          <aside className="lg:col-span-4 bg-white border border-[#E2E6EE] rounded-xl p-6 space-y-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                {t.contact.sidebarTitle}
              </h3>
              <p className="text-xs text-[#475569] leading-relaxed mt-2">
                {t.contact.sidebarDesc}
              </p>
            </div>

            <div className="pt-4 border-t border-[#E2E6EE] space-y-3">
              <a
                href="https://www.instagram.com/hadouchacademy/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F172A] bg-[#F8F9FB] border border-[#D8DFE9] rounded-lg hover:bg-[#EFF2F7] transition-colors"
              >
                <span>{t.contact.instagramBtn}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#1B4396]" aria-hidden="true" />
              </a>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
};
