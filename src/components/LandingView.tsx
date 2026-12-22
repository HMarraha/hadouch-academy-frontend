import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react';
import { ACADEMY } from '../config/academy';
import { useI18n } from '../i18n/translations';
import { formatMad } from '../lib/format';
import type { Course, CourseCategory } from '../types/academy';
import { CourseCard } from './CourseCard';
import type { MainView } from './TopBar';

// the Google Maps bundle loads after the hero, not with it
const AcademyLocationMap = React.lazy(() =>
  import('./AcademyLocationMap').then((m) => ({ default: m.AcademyLocationMap }))
);

interface LandingViewProps {
  courses: Course[];
  enrolledCourseIds: Set<string>;
  isSignedIn: boolean;
  onNavigate: (view: MainView) => void;
  onInspectCourse: (course: Course) => void;
  onEnrollCourse: (course: Course) => void;
  onOpenPortalCourse: (course: Course) => void;
}

const CATEGORIES: ('All' | CourseCategory)[] = ['All', 'Languages', 'Technology', 'Business'];

// Illustrative classroom photos. TODO: replace with real photos of the center.
const ROOM_IMAGES = [
  { id: 'room-languages', courseId: 'deutsch-a1-b2', imageUrl: '/images/room_ai_seminar_1796031802131.jpg' },
  { id: 'room-computer', courseId: 'web-development', imageUrl: '/images/room_web_studio_1796031801551.jpg' },
  { id: 'room-economics', courseId: 'economie', imageUrl: '/images/room_math_auditorium_1796031801964.jpg' },
  { id: 'room-study', courseId: 'english-a1-b2', imageUrl: '/images/room_systems_lab_1796031802257.jpg' },
];

export const LandingView: React.FC<LandingViewProps> = ({
  courses,
  enrolledCourseIds,
  isSignedIn,
  onNavigate,
  onInspectCourse,
  onEnrollCourse,
  onOpenPortalCourse,
}) => {
  const { t } = useI18n();
  const [selectedCategory, setSelectedCategory] = useState<'All' | CourseCategory>('All');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [activeRoomIndex, setActiveRoomIndex] = useState(0);
  const [isPlayingReel, setIsPlayingReel] = useState(true);

  // the numbers in the strip under the hero come from the real catalog
  const stats = useMemo(() => {
    const prices = courses.map((c) => c.priceCents).filter((p) => p > 0);
    return {
      languages: courses.filter((c) => c.category === 'Languages').length,
      groups: courses.reduce((sum, c) => sum + c.groups.length, 0),
      minPrice: prices.length ? Math.min(...prices) : null,
    };
  }, [courses]);

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'All') return courses;
    return courses.filter((c) => c.category === selectedCategory);
  }, [courses, selectedCategory]);

  // Overview strictly displays at most 6 courses
  const overviewCourses = useMemo(
    () => filteredCourses.slice(0, 6),
    [filteredCourses]
  );

  useEffect(() => {
    if (!isPlayingReel) return;
    const timer = window.setInterval(() => {
      setActiveRoomIndex((prev) => (prev + 1) % ROOM_IMAGES.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, [isPlayingReel]);

  const roomMeta = ROOM_IMAGES[activeRoomIndex] ?? ROOM_IMAGES[0]!;
  const roomCopy = t.rooms.items[activeRoomIndex] ?? t.rooms.items[0]!;
  const activeRoomCourse = courses.find((c) => c.id === roomMeta.courseId) ?? null;

  return (
    <main>
      {/* 1. Hero Split Section */}
      <section className="max-w-[1280px] mx-auto px-6 pt-12 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column: Academic Value Proposition */}
          <div className="lg:col-span-6 flex flex-col justify-center bg-white border border-[#E2E6EE] rounded-xl p-8 lg:p-10">
            <div>
              <p className="text-xs font-mono text-[#1B4396] tracking-wide mb-4">
                {t.hero.kicker}
              </p>

              <h1
                className="font-display font-bold tracking-tight text-[#0F172A] leading-[1.08] mb-5"
                style={{
                  fontSize: 'clamp(2.25rem, 3.8vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                {t.hero.title}
              </h1>

              <p className="text-base text-[#475569] leading-relaxed max-w-xl">
                {t.hero.subtitle}
              </p>
            </div>
          </div>

          {/* Right Column: Full-height Campus Photography */}
          <div className="lg:col-span-6 bg-white border border-[#E2E6EE] rounded-xl overflow-hidden flex flex-col">
            <div className="relative flex-1 min-h-[300px] lg:min-h-[420px] bg-[#E8EDF6]">
              {!heroImgFailed ? (
                <img
                  src="/images/hero_hadouch_campus_1796030228009.jpg"
                  alt={t.hero.imgAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover lg:absolute lg:inset-0"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-10 bg-gradient-to-br from-[#1B4396] to-[#0F172A] text-white">
                  <div className="max-w-sm">
                    <div className="font-display text-2xl font-bold">{t.hero.imgCaption}</div>
                  </div>
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none"
              />
              <div className="absolute inset-x-0 bottom-0 p-6 flex flex-wrap items-center justify-between gap-2 text-white">
                <span className="text-sm font-medium">{t.hero.imgCaption}</span>
                <span className="text-xs font-mono text-white/90">{t.hero.imgBadge}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Key facts, computed from the catalog */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E6EE] rounded-xl divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-[#E2E6EE]">
          <div className="p-5">
            <div className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {courses.length} {t.hero.statCoursesLabel}
            </div>
            <div className="text-xs text-[#475569] mt-1">{t.hero.statCoursesSub}</div>
          </div>
          <div className="p-5">
            <div className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {stats.languages} {t.hero.statLanguagesLabel}
            </div>
            <div className="text-xs text-[#475569] mt-1">{t.hero.statLanguagesSub}</div>
          </div>
          <div className="p-5">
            <div className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {stats.minPrice !== null ? `${t.hero.statPriceFrom} ${formatMad(stats.minPrice)}` : '—'}
            </div>
            <div className="text-xs text-[#475569] mt-1">{t.hero.statPriceSub}</div>
          </div>
          <div className="p-5">
            <div className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
              {stats.groups} {t.hero.statGroupsLabel}
            </div>
            <div className="text-xs text-[#475569] mt-1">{t.hero.statGroupsSub}</div>
          </div>
        </div>
      </section>

      {/* 2. Course Catalog Preview (6 Courses) + Show All Courses Button */}
      <section className="max-w-[1280px] mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-mono text-[#1B4396] mb-2">{t.featured.kicker}</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]">
              {t.featured.title}
            </h2>
            <p className="text-sm text-[#475569] mt-2 max-w-2xl">
              {t.featured.descPrefix} {overviewCourses.length} {t.featured.descSuffix}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t.catalog.filterLabel}
            className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F7] border border-[#E2E6EE] rounded-lg"
          >
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-xs font-semibold'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {t.categories[category]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {overviewCourses.map((course) => (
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

        <div className="mt-8 flex items-center justify-center">
          <button
            type="button"
            onClick={() => onNavigate('courses')}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0F172A] bg-white border border-[#D8DFE9] rounded-lg hover:bg-[#EFF2F7] hover:border-[#1B4396] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4396]"
          >
            {t.featured.showAllCourses} ({courses.length})
            <ArrowRight className="w-4 h-4 text-[#1B4396] rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 3. How registration works */}
      <section className="max-w-[1280px] mx-auto px-6 py-8">
        <div className="bg-white border border-[#E2E6EE] rounded-xl p-6 lg:p-8">
          <p className="text-xs font-mono text-[#1B4396] mb-1.5">{t.steps.kicker}</p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] mb-6">{t.steps.title}</h2>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {t.steps.items.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="w-9 h-9 shrink-0 rounded-full bg-[#1B4396] text-white font-mono font-semibold flex items-center justify-center">
                  {index + 1}
                </span>
                <div>
                  <div className="text-sm font-semibold text-[#0F172A]">{step.title}</div>
                  <p className="text-xs text-[#475569] mt-1 leading-relaxed">{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-6 pt-5 border-t border-[#E2E6EE] flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578] cursor-pointer"
            >
              {t.steps.cta}
              <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="px-5 py-2.5 text-xs font-semibold text-[#0F172A] bg-white border border-[#D8DFE9] rounded-lg hover:bg-[#EFF2F7] cursor-pointer"
            >
              {t.steps.contactCta}
            </button>
          </div>
        </div>
      </section>

      {/* 4. Academy Google Maps Localization */}
      <React.Suspense
        fallback={<div className="max-w-[1280px] mx-auto px-6 py-12"><div className="h-96 bg-white border border-[#E2E6EE] rounded-xl animate-pulse" /></div>}
      >
        <AcademyLocationMap />
      </React.Suspense>

      {/* 5. Animated Classroom & Seminar Room Gallery */}
      <section className="max-w-[1280px] mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-mono text-[#1B4396] mb-1.5">{t.rooms.kicker}</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F172A]">
              {t.rooms.title}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlayingReel((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#D8DFE9] rounded-lg hover:bg-[#EFF2F7] cursor-pointer"
            >
              {isPlayingReel ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#1B4396]" aria-hidden="true" />
                  {t.rooms.pauseReel}
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-[#1B4396]" aria-hidden="true" />
                  {t.rooms.playReel}
                </>
              )}
            </button>

            <button
              type="button"
              aria-label={t.rooms.previous}
              onClick={() =>
                setActiveRoomIndex(
                  (prev) => (prev - 1 + ROOM_IMAGES.length) % ROOM_IMAGES.length
                )
              }
              className="p-2 bg-white border border-[#D8DFE9] rounded-lg hover:bg-[#EFF2F7] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            </button>

            <button
              type="button"
              aria-label={t.rooms.next}
              onClick={() =>
                setActiveRoomIndex((prev) => (prev + 1) % ROOM_IMAGES.length)
              }
              className="p-2 bg-white border border-[#D8DFE9] rounded-lg hover:bg-[#EFF2F7] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E2E6EE] rounded-xl overflow-hidden">
          <div className="relative aspect-[16/9] max-h-[520px] w-full bg-[#0F172A] overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={roomMeta.id}
                initial={{ opacity: 0.25, scale: 1.0 }}
                animate={{ opacity: 1, scale: isPlayingReel ? 1.045 : 1.0 }}
                exit={{ opacity: 0.2 }}
                transition={{
                  opacity: { duration: 0.5 },
                  scale: { duration: 4.0, ease: 'linear' },
                }}
                className="absolute inset-0"
              >
                <img
                  src={roomMeta.imageUrl}
                  alt={`${roomCopy.roomName} — ${roomCopy.title}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </motion.div>
            </AnimatePresence>

            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none"
            />

            <div className="absolute inset-x-0 bottom-0 p-6 md:p-8 flex flex-col md:flex-row md:items-end justify-between gap-4 text-white">
              <div className="max-w-2xl">
                <div className="font-mono text-xs text-[#93C5FD] mb-1">{roomCopy.roomName}</div>
                <h3 className="font-display text-xl md:text-2xl font-bold">
                  {roomCopy.title}
                </h3>
                <p className="text-xs md:text-sm text-slate-200 mt-1">
                  {roomCopy.caption}
                </p>
              </div>

              {activeRoomCourse && (
                <button
                  type="button"
                  onClick={() => onInspectCourse(activeRoomCourse)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F172A] bg-white rounded-lg hover:bg-slate-100 shrink-0 cursor-pointer"
                >
                  {t.rooms.viewCourse}
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-[#E2E6EE] border-t border-[#E2E6EE]">
            {ROOM_IMAGES.map((room, idx) => {
              const copy = t.rooms.items[idx] ?? roomCopy;
              const isSelected = idx === activeRoomIndex;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    setActiveRoomIndex(idx);
                    setIsPlayingReel(false);
                  }}
                  className={`p-3.5 text-start flex items-center gap-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#EFF6FF]' : 'bg-white hover:bg-[#F8F9FB]'
                  }`}
                >
                  <img
                    src={room.imageUrl}
                    alt={copy.roomName}
                    referrerPolicy="no-referrer"
                    className="w-16 h-11 object-cover rounded border border-[#E2E6EE] shrink-0"
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-xs truncate ${
                        isSelected ? 'text-[#1B4396] font-semibold' : 'font-semibold text-[#0F172A]'
                      }`}
                    >
                      {copy.roomName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Institutional Footer (Only Public Landing Pages + Portal Link) */}
      <footer className="border-t border-[#E2E6EE] bg-white mt-8">
        <div className="max-w-[1280px] mx-auto px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-[#475569]">
          <div>
            <div className="font-display text-base font-bold text-[#0F172A] mb-1">
              Hadouch Academy
            </div>
            <p>{t.footer.tagline}</p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a
              href={ACADEMY.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#1B4396] font-medium transition-colors"
            >
              {t.footer.instagram}
            </a>
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="hover:text-[#0F172A] cursor-pointer"
            >
              {t.footer.catalog}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="hover:text-[#0F172A] cursor-pointer"
            >
              {t.footer.contact}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="hover:text-[#0F172A] cursor-pointer"
            >
              {t.footer.portal}
            </button>
            <span>
              © {new Date().getFullYear()} {t.footer.rights}
            </span>
          </div>
        </div>
      </footer>
    </main>
  );
};
