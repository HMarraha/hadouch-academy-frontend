import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Clock, Users } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { formatMad } from '../lib/format';
import type { Course } from '../types/academy';

interface CourseCardProps {
  course: Course;
  isEnrolled: boolean;
  isSignedIn: boolean;
  onInspect: (course: Course) => void;
  /** visitors: open the registration form; signed-in students: contact the academy */
  onEnroll: (course: Course) => void;
  onOpenPortalCourse: (course: Course) => void;
}

export const CourseCard: React.FC<CourseCardProps> = ({
  course,
  isEnrolled,
  isSignedIn,
  onInspect,
  onEnroll,
  onOpenPortalCourse,
}) => {
  const { t } = useI18n();
  const [imgError, setImgError] = useState(false);

  return (
    <article className="flex flex-col bg-white border border-[#E2E6EE] rounded-xl overflow-hidden transition-colors hover:border-[#C7D0DF]">
      <div className="relative aspect-[4/3] bg-[#EFF2F7] border-b border-[#E2E6EE] overflow-hidden">
        {course.imageUrl && !imgError ? (
          <img
            src={course.imageUrl}
            alt={course.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full p-6 flex flex-col justify-between bg-gradient-to-br from-[#F1F4F9] via-[#E8EDF6] to-[#DCE4F2]">
            <div className="text-xs font-mono text-[#1B4396]">{course.code}</div>
            <p className="font-display text-xl font-semibold text-[#0F172A] leading-snug line-clamp-2">
              {course.title}
            </p>
            <BookOpen className="w-5 h-5 text-[#1B4396]" aria-hidden="true" />
          </div>
        )}
        <span className="absolute top-3 start-3 px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] bg-white/95 rounded-md shadow-xs">
          {t.categories[course.category]}
        </span>
      </div>

      <div className="flex-1 p-6 flex flex-col">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-[#475569] mb-2">
          <span className="text-[#1B4396] font-medium">{course.level}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" aria-hidden="true" />
            {course.hoursPerWeek} {t.courseCard.hoursPerWeek}
          </span>
        </div>

        <h3 className="font-display text-xl font-semibold text-[#0F172A] leading-snug mb-2">
          {course.title}
        </h3>

        <p className="text-sm text-[#475569] leading-relaxed mb-5 flex-1">{course.subtitle}</p>

        <div className="pt-4 border-t border-[#E2E6EE] flex items-center justify-between gap-3 text-xs text-[#475569] mb-5">
          <span className="truncate">{course.durationLabel}</span>
          {course.groups.length > 0 && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              <Users className="w-3.5 h-3.5 text-[#1B4396]" aria-hidden="true" />
              {course.groups.length} {course.groups.length === 1 ? t.courseCard.group : t.courseCard.groups}
            </span>
          )}
        </div>

        <div className="flex items-end justify-between gap-4 pt-4 border-t border-[#E2E6EE]">
          <div>
            <div className="text-[12px] text-[#64748B]">{t.courseCard.price}</div>
            <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
              {formatMad(course.priceCents)}
              <span className="text-xs font-sans font-medium text-[#64748B]"> {t.billing[course.billingUnit]}</span>
            </div>
            {isEnrolled && (
              <div className="text-xs mt-0.5 inline-flex items-center gap-1 text-[#15803D] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {t.courseCard.enrolled}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onInspect(course)}
              className="px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#D8DFE9] rounded-lg hover:bg-[#F1F4F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4396]"
            >
              {t.courseCard.details}
            </button>

            {isEnrolled ? (
              <button
                type="button"
                onClick={() => onOpenPortalCourse(course)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
              >
                {t.courseCard.openCourse}
                <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onEnroll(course)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4396]"
              >
                {isSignedIn ? t.courseCard.askToJoin : t.courseCard.register}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
