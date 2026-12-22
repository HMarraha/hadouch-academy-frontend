import React, { useEffect } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Clock, MapPin, Users, X } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { formatMad, formatShortDate } from '../lib/format';
import type { Course } from '../types/academy';

interface CourseDetailModalProps {
  course: Course | null;
  isEnrolled: boolean;
  isSignedIn: boolean;
  onClose: () => void;
  onEnroll: (course: Course) => void;
  onOpenPortalCourse: (course: Course) => void;
}

export const CourseDetailModal: React.FC<CourseDetailModalProps> = ({
  course,
  isEnrolled,
  isSignedIn,
  onClose,
  onEnroll,
  onOpenPortalCourse,
}) => {
  const { t } = useI18n();
  const d = t.detail;

  useEffect(() => {
    if (!course) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [course, onClose]);

  if (!course) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-xs"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white border border-[#E2E6EE] rounded-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E2E6EE] flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#475569] mb-1.5">
              <span className="text-[#1B4396] font-semibold">{t.categories[course.category]}</span>
              <span aria-hidden="true">·</span>
              <span>{course.level}</span>
              <span aria-hidden="true">·</span>
              <span>
                {course.hoursPerWeek} {t.courseCard.hoursPerWeek}
              </span>
            </div>
            <h2 id="course-detail-title" className="font-display text-2xl font-bold text-[#0F172A] leading-tight">
              {course.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={d.close}
            className="p-2 text-[#475569] hover:text-[#0F172A] rounded-lg hover:bg-[#F1F4F9] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-6 border-b border-[#E2E6EE]">
            <div className="md:col-span-2">
              <h3 className="text-sm font-semibold text-[#0F172A] mb-2">{d.overview}</h3>
              <p className="text-sm text-[#475569] leading-relaxed">{course.overview}</p>
            </div>
            <div className="bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg p-4 space-y-3 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">{d.level}</span>
                <span className="font-semibold text-[#0F172A] text-end">{course.level}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">{d.duration}</span>
                <span className="text-[#0F172A] text-end">{course.durationLabel}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#64748B]">{d.rhythm}</span>
                <span className="text-[#0F172A] text-end">
                  {course.hoursPerWeek} {t.courseCard.hoursPerWeek}
                </span>
              </div>
              {course.instructor && (
                <div className="pt-2 border-t border-[#E2E6EE]">
                  <div className="text-[#64748B]">{d.teachers}</div>
                  <div className="font-semibold text-[#0F172A] mt-0.5">{course.instructor}</div>
                </div>
              )}
            </div>
          </div>

          {course.outcomes.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A] mb-3">{d.outcomes}</h3>
              <ul className="space-y-2">
                {course.outcomes.map((outcome) => (
                  <li key={outcome} className="flex items-start gap-2.5 text-sm text-[#334155]">
                    <CheckCircle2 className="w-4 h-4 text-[#1B4396] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{outcome}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold text-[#0F172A] mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1B4396]" aria-hidden="true" />
              {d.groups}
            </h3>
            {course.groups.length === 0 ? (
              <p className="text-xs text-[#475569] bg-[#F8F9FB] border border-[#E2E6EE] rounded-lg px-4 py-3">
                {d.noGroups}
              </p>
            ) : (
              <div className="border border-[#E2E6EE] rounded-lg divide-y divide-[#E2E6EE]">
                {course.groups.map((g) => {
                  const full = g.studentCount >= g.capacity;
                  return (
                    <div key={g.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-semibold text-[#0F172A]">{g.name}</div>
                        <div className="text-[#475569] mt-0.5 inline-flex flex-wrap items-center gap-x-2">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            {g.schedule}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" aria-hidden="true" />
                            {g.room}
                          </span>
                          {g.professorName && <span>· {g.professorName}</span>}
                        </div>
                      </div>
                      <div className="text-end">
                        {g.startDate && (
                          <div className="font-mono text-[#475569]">
                            {d.starts} {formatShortDate(g.startDate)}
                          </div>
                        )}
                        <div className={full ? 'font-semibold text-[#B45309]' : 'text-[#15803D] font-medium'}>
                          {full ? d.full : `${g.capacity - g.studentCount} ${d.placesLeft}`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {course.modules.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A] mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#1B4396]" aria-hidden="true" />
                {d.program}
              </h3>
              <div className="border border-[#E2E6EE] rounded-lg divide-y divide-[#E2E6EE]">
                {course.modules.map((mod) => (
                  <div key={mod.id} className="px-4 py-3">
                    <div className="text-sm font-semibold text-[#0F172A]">{mod.title}</div>
                    {mod.description && <div className="text-xs text-[#475569] mt-0.5">{mod.description}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F8F9FB] border-t border-[#E2E6EE] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#475569]">{t.courseCard.price}</div>
            <div className="font-mono text-xl font-bold text-[#0F172A] tabular-nums">
              {formatMad(course.priceCents)}
              <span className="text-xs font-sans font-medium text-[#64748B]"> {t.billing[course.billingUnit]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              {d.close}
            </button>
            {isEnrolled ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPortalCourse(course);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors cursor-pointer"
              >
                {t.courseCard.openCourse}
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEnroll(course);
                }}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] transition-colors cursor-pointer"
              >
                {isSignedIn ? t.courseCard.askToJoin : d.registerCta}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
