import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import { formatMad } from '../lib/format';
import type { Course, CourseCategory } from '../types/academy';
import { CourseCard } from './CourseCard';

interface CatalogViewProps {
  courses: Course[];
  enrolledCourseIds: Set<string>;
  isSignedIn: boolean;
  onInspectCourse: (course: Course) => void;
  onEnrollCourse: (course: Course) => void;
  onOpenPortalCourse: (course: Course) => void;
}

const CATEGORIES: ('All' | CourseCategory)[] = ['All', 'Languages', 'Technology', 'Business'];

export const CatalogView: React.FC<CatalogViewProps> = ({
  courses,
  enrolledCourseIds,
  isSignedIn,
  onInspectCourse,
  onEnrollCourse,
  onOpenPortalCourse,
}) => {
  const { t } = useI18n();
  const [selectedCategory, setSelectedCategory] = useState<'All' | CourseCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      const catOk = selectedCategory === 'All' || c.category === selectedCategory;
      const qOk =
        !q ||
        c.level.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.instructor.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [courses, selectedCategory, searchQuery]);

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10 space-y-10">
      <div>
        <p className="text-xs font-mono text-[#1B4396] mb-1">{t.catalog.kicker}</p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]">
          {t.catalog.title}
        </h1>
        <p className="text-sm text-[#475569] mt-2 max-w-2xl">{t.catalog.subtitle}</p>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label={t.catalog.filterLabel}
          className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F7] border border-[#E2E6EE] rounded-lg"
        >
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                selectedCategory === category
                  ? 'bg-white text-[#0F172A] font-semibold shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {t.categories[category]}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-4 h-4 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.catalog.searchPlaceholder}
            className="w-full ps-9 pe-3 py-2 text-xs bg-white border border-[#D8DFE9] rounded-lg focus:outline-none focus:border-[#1B4396]"
          />
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 bg-white border border-[#E2E6EE] rounded-xl text-center">
          <p className="text-sm font-semibold text-[#0F172A]">{t.catalog.emptyTitle}</p>
          <p className="text-xs text-[#475569] mt-1">{t.catalog.emptySub}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              isEnrolled={enrolledCourseIds.has(course.id)}
              isSignedIn={isSignedIn}
              onInspect={onInspectCourse}
              onEnroll={onEnrollCourse}
              onOpenPortalCourse={onOpenPortalCourse}
            />
          ))}
        </div>
      )}

      {/* Transparent Tuition Comparison Matrix */}
      <div className="bg-white border border-[#E2E6EE] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6EE] bg-[#F8F9FB]">
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            {t.catalog.matrixTitle}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E6EE] font-mono text-[#475569] bg-[#FAFBFD]">
                <th className="py-3 px-5">{t.catalog.colCourse}</th>
                <th className="py-3 px-5">{t.catalog.colLevel}</th>
                <th className="py-3 px-5">{t.catalog.colRhythm}</th>
                <th className="py-3 px-5">{t.catalog.colGroups}</th>
                <th className="py-3 px-5 text-end">{t.catalog.colPrice}</th>
                <th className="py-3 px-5 text-end">{t.catalog.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EE]">
              {courses.map((course) => {
                const enrolled = enrolledCourseIds.has(course.id);
                return (
                  <tr key={course.id} className="hover:bg-[#FAFBFD]">
                    <td className="py-3.5 px-5 font-semibold text-[#0F172A]">{course.title}</td>
                    <td className="py-3.5 px-5 font-mono text-[#1B4396]">{course.level}</td>
                    <td className="py-3.5 px-5 text-[#475569]">
                      {course.hoursPerWeek} {t.courseCard.hoursPerWeek}
                    </td>
                    <td className="py-3.5 px-5 font-mono tabular-nums">{course.groups.length}</td>
                    <td className="py-3.5 px-5 font-mono font-semibold text-end tabular-nums whitespace-nowrap">
                      {formatMad(course.priceCents)}{' '}
                      <span className="font-sans font-normal text-[#64748B]">{t.billing[course.billingUnit]}</span>
                    </td>
                    <td className="py-3.5 px-5 text-end">
                      {enrolled ? (
                        <button
                          type="button"
                          onClick={() => onOpenPortalCourse(course)}
                          className="text-xs font-semibold text-[#15803D] hover:underline cursor-pointer"
                        >
                          {t.catalog.openPortal}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onEnrollCourse(course)}
                          className="text-xs font-semibold text-[#1B4396] hover:underline cursor-pointer"
                        >
                          {isSignedIn ? t.courseCard.askToJoin : t.courseCard.register}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
