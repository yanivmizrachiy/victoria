import React, { useMemo, useState } from 'react';
import {
  AuthorityKey,
  AuthoritySummary,
  BagrutRecord,
  QuestionnaireCode,
  SchoolProfile,
} from '../types/bagrut';
import {
  ALL_QUESTIONNAIRES,
  buildSchoolProfiles,
  FIRST_TIME_EXAM_STATUS,
  formatNum,
  formatPct,
  formatSigned,
  getAuthorityLabel,
  QUESTIONNAIRE_META,
} from '../utils/analytics';
import { ArrowUpLeft, FileSpreadsheet } from 'lucide-react';

interface OverviewViewProps {
  records: BagrutRecord[];
  activeAuthority: AuthorityKey;
  isCustomDataset: boolean;
  manhiSummary: AuthoritySummary;
  districtSummary: AuthoritySummary;
  onSelectSchool: (profile: SchoolProfile) => void;
  onNavigateTab: (tab: 'q371' | 'q471' | 'consolidated' | 'reports') => void;
  onExportAuthority: (authority: AuthorityKey) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  records,
  activeAuthority,
  isCustomDataset,
  manhiSummary,
  districtSummary,
  onSelectSchool,
  onNavigateTab,
  onExportAuthority,
}) => {
  const [scatterQ, setScatterQ] = useState<'35371' | '35471'>('35371');
  const [hoveredSchoolCode, setHoveredSchoolCode] = useState<string | null>(null);
  const [sim3to4Pct, setSim3to4Pct] = useState<number>(35);
  const [sim4to5Pct, setSim4to5Pct] = useState<number>(35);
  const [trendQ, setTrendQ] = useState<'35371' | '35471'>('35371');

  const activeSummary =
    activeAuthority === 'manhi' ? manhiSummary : districtSummary;

  const profiles = useMemo(
    () => buildSchoolProfiles(records, activeAuthority),
    [records, activeAuthority]
  );

  // Top 6 schools by 85-100 count in 371 and 471
  const top371 = useMemo(
    () =>
      profiles
        .filter((p) => p.byQ['35371'])
        .sort(
          (a, b) =>
            (b.byQ['35371']!.count85_100 - a.byQ['35371']!.count85_100) ||
            (b.byQ['35371']!.pct85_100 - a.byQ['35371']!.pct85_100)
        )
        .slice(0, 6),
    [profiles]
  );

  const top471 = useMemo(
    () =>
      profiles
        .filter((p) => p.byQ['35471'])
        .sort(
          (a, b) =>
            (b.byQ['35471']!.count85_100 - a.byQ['35471']!.count85_100) ||
            (b.byQ['35471']!.pct85_100 - a.byQ['35471']!.pct85_100)
        )
        .slice(0, 6),
    [profiles]
  );

  // Hidden potential: high excellence rate (>= 70%) in 371 where 471 cohort is smaller than 371-85+ count (or missing)
  const hidden3to4 = useMemo(
    () =>
      profiles
        .filter((p) => {
          const q3 = p.byQ['35371'];
          if (!q3 || q3.examinees < 5) return false;
          const n4 = p.byQ['35471']?.examinees ?? 0;
          return q3.pct85_100 >= 0.7 && (q3.count85_100 >= 10) && n4 <= q3.examinees;
        })
        .sort(
          (a, b) =>
            b.byQ['35371']!.count85_100 - a.byQ['35371']!.count85_100
        )
        .slice(0, 6),
    [profiles]
  );

  // High excellence in 471 (>= 65%, >= 12 achievers) with smaller 571 cohort
  const hidden4to5 = useMemo(
    () =>
      profiles
        .filter((p) => {
          const q4 = p.byQ['35471'];
          if (!q4 || q4.examinees < 5) return false;
          const n5 = p.byQ['35571']?.examinees ?? 0;
          return q4.pct85_100 >= 0.65 && q4.count85_100 >= 12 && n5 <= q4.examinees;
        })
        .sort(
          (a, b) =>
            b.byQ['35471']!.count85_100 - a.byQ['35471']!.count85_100
        )
        .slice(0, 6),
    [profiles]
  );

  // Multi-year leaps and magen-exam gap diagnostics (minimum 10 examinees for statistical stability)
  const topImproved = useMemo(
    () =>
      profiles
        .filter((p) => {
          const r = p.byQ[trendQ];
          return r && r.examinees >= 10 && r.examAvg !== null && r.multiYearExamAvg !== null;
        })
        .map((p) => {
          const r = p.byQ[trendQ]!;
          return {
            profile: p,
            rec: r,
            delta: r.examAvg! - r.multiYearExamAvg!,
          };
        })
        .sort((a, b) => b.delta - a.delta)
        .slice(0, 5),
    [profiles, trendQ]
  );

  const sharpestGaps = useMemo(
    () =>
      profiles
        .filter((p) => {
          const r = p.byQ[trendQ];
          return r && r.examinees >= 10 && r.examAnnualDiff !== null;
        })
        .map((p) => {
          const r = p.byQ[trendQ]!;
          return {
            profile: p,
            rec: r,
            gap: r.examAnnualDiff!,
          };
        })
        .sort((a, b) => a.gap - b.gap)
        .slice(0, 5),
    [profiles, trendQ]
  );

  // Scatter data for activeAuthority & selected questionnaire (371 or 471)
  const scatterPoints = useMemo(() => {
    return profiles
      .filter((p) => p.byQ[scatterQ] && p.byQ[scatterQ]!.examinees > 0)
      .map((p) => {
        const r = p.byQ[scatterQ]!;
        return {
          profile: p,
          schoolCode: p.schoolCode,
          schoolName: p.schoolName,
          city: p.city,
          sector: p.sector,
          examinees: r.examinees,
          pct85: r.pct85_100 * 100,
          count85: r.count85_100,
          examAvg: r.examAvg,
        };
      });
  }, [profiles, scatterQ]);

  const maxScatterX = useMemo(() => {
    const m = Math.max(40, ...scatterPoints.map((d) => d.examinees));
    return Math.ceil(m / 10) * 10;
  }, [scatterPoints]);

  const hoveredPoint = useMemo(
    () => scatterPoints.find((p) => p.schoolCode === hoveredSchoolCode) ?? null,
    [scatterPoints, hoveredSchoolCode]
  );

  const q371 = activeSummary.byQ['35371'];
  const q471 = activeSummary.byQ['35471'];
  const q571 = activeSummary.byQ['35571'];

  const share3 =
    activeSummary.total11Examinees > 0
      ? q371.totalExaminees / activeSummary.total11Examinees
      : 0;
  const share4 =
    activeSummary.total11Examinees > 0
      ? q471.totalExaminees / activeSummary.total11Examinees
      : 0;
  const share5 =
    activeSummary.total11Examinees > 0
      ? q571.totalExaminees / activeSummary.total11Examinees
      : 0;

  return (
    <div className="space-y-8">
      {/* Authority Header Banner */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            מועד קיץ 2026 · תצוגה נפרדת ל{getAuthorityLabel(activeAuthority)}
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            מחקר עומק — מצטיינים ופוטנציאל עליית רמה ({getAuthorityLabel(activeAuthority)})
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
            מיפוי מוסדי של נבחני כיתות י״א בשאלונים 371, 471 ו-571 לזיהוי תלמידים בעלי ציון בחינה 85–100%
            שמהווים פוטנציאל מובהק לקידום לרמת 4 או 5 יחידות לימוד. הנתונים מוצגים בנפרד ממחוזות אחרים.
          </p>
        </div>
        <div className="flex w-full shrink-0 items-center gap-3 sm:w-auto">
          <button
            type="button"
            onClick={() => onExportAuthority(activeAuthority)}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>ייצוא דוח {activeAuthority === 'manhi' ? 'מנח"י' : 'מחוז ירושלים'} (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            מצטייני 371 (85–100%) · פוטנציאל ל-4 יח״ל
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono-num text-3xl font-semibold text-slate-900">
              {q371.total85_100.toLocaleString('he-IL')}
            </span>
            <span className="font-mono-num text-sm font-medium text-blue-700">
              ({formatPct(q371.pct85_100)} מתוך {q371.totalExaminees.toLocaleString('he-IL')})
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>{q371.schoolCount} מוסדות · ממוצע בחינה {formatNum(q371.weightedExamAvg)}</span>
            <button
              type="button"
              onClick={() => onNavigateTab('q371')}
              className="inline-flex items-center gap-0.5 font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>לרשימת 371</span>
              <ArrowUpLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            מצטייני 471 (85–100%) · פוטנציאל ל-5 יח״ל
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono-num text-3xl font-semibold text-slate-900">
              {q471.total85_100.toLocaleString('he-IL')}
            </span>
            <span className="font-mono-num text-sm font-medium text-teal-700">
              ({formatPct(q471.pct85_100)} מתוך {q471.totalExaminees.toLocaleString('he-IL')})
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>{q471.schoolCount} מוסדות · ממוצע בחינה {formatNum(q471.weightedExamAvg)}</span>
            <button
              type="button"
              onClick={() => onNavigateTab('q471')}
              className="inline-flex items-center gap-0.5 font-medium text-teal-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>לרשימת 471</span>
              <ArrowUpLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            שאלון 571 (5 יח״ל י״א) · מאזן השכבה
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono-num text-3xl font-semibold text-slate-900">
              {q571.totalExaminees.toLocaleString('he-IL')}
            </span>
            <span className="font-mono-num text-sm font-medium text-slate-600">
              ({formatPct(share5)} משכבת י״א)
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            <span>
              {q571.total85_100.toLocaleString('he-IL')} מצטיינים ({formatPct(q571.pct85_100)}) · ממוצע {formatNum(q571.weightedExamAvg)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            סה״כ נבחני י״א · התפלגות רמות (3 / 4 / 5)
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono-num text-3xl font-semibold text-slate-900">
              {activeSummary.total11Examinees.toLocaleString('he-IL')}
            </span>
            <span className="font-mono-num text-xs text-slate-500">
              ב-{activeSummary.totalUniqueSchools} מוסדות
            </span>
          </div>
          <div className="mt-2.5">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                style={{ width: `${share3 * 100}%` }}
                className="bg-amber-500"
                title={`3 יח"ל: ${formatPct(share3)}`}
              />
              <div
                style={{ width: `${share4 * 100}%` }}
                className="bg-blue-600"
                title={`4 יח"ל: ${formatPct(share4)}`}
              />
              <div
                style={{ width: `${share5 * 100}%` }}
                className="bg-emerald-600"
                title={`5 יח"ל: ${formatPct(share5)}`}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-num text-slate-600">
              <span>3 יח״ל: {formatPct(share3, 0)}</span>
              <span>4 יח״ל: {formatPct(share4, 0)}</span>
              <span>5 יח״ל: {formatPct(share5, 0)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Analytical Split: Scatter Plot + Grade Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Scatter Plot: School Volume vs Excellence % */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                מפת מוסדות: היקף נבחנים מול שיעור מצטיינים (85–100%)
              </h2>
              <p className="text-xs text-slate-500">
                הרבע הימני-עליון מרכז בתי ספר גדולים עם שיעור הצטיינות גבוה. לחיצה על נקודה פותחת תיק מוסד מלא.
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
              <button
                type="button"
                onClick={() => setScatterQ('35371')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scatterQ === '35371'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                שאלון 371 (3 יח״ל)
              </button>
              <button
                type="button"
                onClick={() => setScatterQ('35471')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scatterQ === '35471'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                שאלון 471 (4 יח״ל)
              </button>
            </div>
          </div>

          <div className="relative mt-4">
            <svg
              viewBox="0 0 640 310"
              className="h-auto w-full overflow-visible"
              role="img"
              aria-label="תרשים פיזור של מוסדות לפי מספר נבחנים ואחוז מצטיינים"
            >
              {/* Grid lines */}
              {[0, 25, 50, 75, 100].map((pct) => {
                const y = 260 - (pct / 100) * 230;
                return (
                  <g key={pct}>
                    <line
                      x1={56}
                      x2={616}
                      y1={y}
                      y2={y}
                      stroke={pct === 70 ? '#cbd5e1' : '#f1f5f9'}
                      strokeDasharray={pct === 70 ? '4 4' : undefined}
                      strokeWidth={1}
                    />
                    <text
                      x={46}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px]"
                      style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                    >
                      {pct}%
                    </text>
                  </g>
                );
              })}

              {/* 70% threshold highlight line */}
              <line
                x1={56}
                x2={616}
                y1={260 - 0.7 * 230}
                y2={260 - 0.7 * 230}
                stroke="#0284c7"
                strokeDasharray="4 4"
                strokeOpacity={0.5}
              />
              <text
                x={614}
                y={260 - 0.7 * 230 - 5}
                textAnchor="end"
                className="fill-sky-700 text-[10px]"
              >
                סף 70% מצטיינים
              </text>

              {/* Vertical reference at 20 examinees */}
              {maxScatterX >= 20 && (
                <>
                  <line
                    x1={56 + (20 / maxScatterX) * 560}
                    x2={56 + (20 / maxScatterX) * 560}
                    y1={30}
                    y2={260}
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                    strokeOpacity={0.5}
                  />
                  <text
                    x={56 + (20 / maxScatterX) * 560 + 4}
                    y={40}
                    textAnchor="start"
                    className="fill-slate-500 text-[10px]"
                  >
                    20+ נבחנים
                  </text>
                </>
              )}

              {/* X-axis ticks */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const val = Math.round(maxScatterX * t);
                const x = 56 + t * 560;
                return (
                  <g key={t}>
                    <line x1={x} x2={x} y1={260} y2={265} stroke="#cbd5e1" />
                    <text
                      x={x}
                      y={280}
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px]"
                      style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              <text
                x={336}
                y={300}
                textAnchor="middle"
                className="fill-slate-500 text-[11px]"
              >
                מספר נבחנים בשאלון {scatterQ.slice(2)}
              </text>

              {/* Points */}
              {scatterPoints.map((pt) => {
                const cx = 56 + (pt.examinees / maxScatterX) * 560;
                const cy = 260 - (pt.pct85 / 100) * 230;
                const r = Math.min(11, Math.max(4, 3 + Math.sqrt(pt.count85) * 0.9));
                const isHighPotential = pt.pct85 >= 70 && pt.count85 >= 10;
                const isHovered = hoveredSchoolCode === pt.schoolCode;

                return (
                  <circle
                    key={pt.schoolCode}
                    cx={cx}
                    cy={cy}
                    r={isHovered ? r + 2.5 : r}
                    fill={
                      isHighPotential
                        ? activeAuthority === 'manhi'
                          ? '#1d4ed8'
                          : '#0f766e'
                        : '#64748b'
                    }
                    fillOpacity={isHovered ? 0.95 : isHighPotential ? 0.78 : 0.4}
                    stroke={isHovered ? '#0f172a' : '#ffffff'}
                    strokeWidth={isHovered ? 2 : 1}
                    className="cursor-pointer transition-opacity"
                    onMouseEnter={() => setHoveredSchoolCode(pt.schoolCode)}
                    onMouseLeave={() => setHoveredSchoolCode(null)}
                    onClick={() => onSelectSchool(pt.profile)}
                  />
                );
              })}
            </svg>

            {/* Hover Summary Footer */}
            <div className="mt-2 flex min-h-9 items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
              {hoveredPoint ? (
                <div className="flex flex-wrap items-center gap-2 text-slate-700">
                  <span className="font-semibold text-slate-900">{hoveredPoint.schoolName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{hoveredPoint.city}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    {hoveredPoint.count85} מצטיינים מתוך {hoveredPoint.examinees} ({hoveredPoint.pct85.toFixed(1)}%)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">ממוצע {formatNum(hoveredPoint.examAvg)}</span>
                </div>
              ) : (
                <span className="text-slate-400">
                  גודל העיגול משקף את מספר המצטיינים (85–100%). נקודות צבעוניות: 10+ מצטיינים ו-70%+ הצטיינות.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Stacked Grade Band Distribution Across Questionnaires */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            התפלגות טווחי ציונים לפי שאלון
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            השוואת ציוני בחינה ב-{getAuthorityLabel(activeAuthority)} (מועד קיץ 2026)
          </p>

          <div className="mt-5 space-y-4">
            {ALL_QUESTIONNAIRES.map((q) => {
              const s = activeSummary.byQ[q];
              const meta = QUESTIONNAIRE_META[q];
              return (
                <div key={q} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-semibold text-slate-900">
                        {meta.shortCode}
                      </span>
                      <span className="text-slate-500">
                        ({meta.units} יח״ל · {meta.gradeLevel})
                      </span>
                    </div>
                    <div className="font-mono-num text-slate-700">
                      <span className="font-semibold text-emerald-700">
                        {formatPct(s.pct85_100)}
                      </span>{' '}
                      מצטיינים · {s.totalExaminees.toLocaleString('he-IL')} נבחנים
                    </div>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-sm bg-slate-100">
                    <div
                      style={{ width: `${s.pct85_100 * 100}%` }}
                      className="bg-emerald-600"
                      title={`85-100%: ${formatPct(s.pct85_100)}`}
                    />
                    <div
                      style={{ width: `${s.pct55_84 * 100}%` }}
                      className="bg-sky-500"
                      title={`55-84%: ${formatPct(s.pct55_84)}`}
                    />
                    <div
                      style={{ width: `${s.pct41_54 * 100}%` }}
                      className="bg-amber-400"
                      title={`41-54%: ${formatPct(s.pct41_54)}`}
                    />
                    <div
                      style={{ width: `${s.pct0_40 * 100}%` }}
                      className="bg-rose-500"
                      title={`0-40%: ${formatPct(s.pct0_40)}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-600" />
              85–100% (מצטיינים)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-sky-500" />
              55–84%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-amber-400" />
              41–54%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-rose-500" />
              0–40%
            </span>
          </div>
        </div>
      </div>

      {/* Top High-Achiever Schools Side-by-Side (371 vs 471) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                מוקדי מצטיינים בשאלון 371 (פוטנציאל מ-3 ל-4 יח״ל)
              </h3>
              <p className="text-xs text-slate-500">
                מוסדות עם המספר הגבוה ביותר של נבחנים בציון 85–100% ב-371
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('q371')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              כל {q371.schoolCount} המוסדות ←
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {top371.map((p) => {
              const r = p.byQ['35371']!;
              const n4 = p.byQ['35471']?.examinees ?? 0;
              return (
                <button
                  key={p.schoolCode}
                  type="button"
                  onClick={() => onSelectSchool(p)}
                  className="flex w-full items-center justify-between gap-4 py-3 text-right transition-colors hover:bg-slate-50 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">
                      {p.schoolName}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {p.city} · {p.sector} · נבחני 471 בבית הספר: <span className="font-mono-num">{n4}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-left font-mono-num">
                    <div className="text-sm font-semibold text-slate-900">
                      {r.count85_100} מצטיינים
                    </div>
                    <div className="text-xs text-emerald-700">
                      {formatPct(r.pct85_100)} מתוך {r.examinees} · ממוצע {formatNum(r.examAvg)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                מוקדי מצטיינים בשאלון 471 (פוטנציאל מ-4 ל-5 יח״ל)
              </h3>
              <p className="text-xs text-slate-500">
                מוסדות עם המספר הגבוה ביותר של נבחנים בציון 85–100% ב-471
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('q471')}
              className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              כל {q471.schoolCount} המוסדות ←
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {top471.map((p) => {
              const r = p.byQ['35471']!;
              const n5 = p.byQ['35571']?.examinees ?? 0;
              return (
                <button
                  key={p.schoolCode}
                  type="button"
                  onClick={() => onSelectSchool(p)}
                  className="flex w-full items-center justify-between gap-4 py-3 text-right transition-colors hover:bg-slate-50 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900">
                      {p.schoolName}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {p.city} · {p.sector} · נבחני 571 בבית הספר: <span className="font-mono-num">{n5}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-left font-mono-num">
                    <div className="text-sm font-semibold text-slate-900">
                      {r.count85_100} מצטיינים
                    </div>
                    <div className="text-xs text-emerald-700">
                      {formatPct(r.pct85_100)} מתוך {r.examinees} · ממוצע {formatNum(r.examAvg)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Deep Research Diagnostics: Hidden Talent & Sector Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Potential Cohort Imbalance */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h3 className="font-display text-base font-semibold text-slate-900">
            איתור מוסדות עם פוטנציאל לא ממומש (שיעור הצטיינות ≥65–70% מול היקף רמה גבוהה)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            בתי ספר שבהם לפחות 10–12 תלמידים קיבלו 85+ ב-371 או 471 (בשיעור גבוה), בעוד מספר הניגשים לרמה שמעל נותר קטן יחסית
          </p>

          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <div className="border-b border-slate-200 pb-2 text-xs font-semibold text-slate-700">
                מעבר מ-371 ל-471 (≥70% מצטיינים, 10+ תלמידים)
              </div>
              {hidden3to4.length === 0 ? (
                <p className="py-4 text-xs text-slate-400">אין מוסדות העומדים בסינון זה.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {hidden3to4.map((p) => {
                    const r = p.byQ['35371']!;
                    const n4 = p.byQ['35471']?.examinees ?? 0;
                    return (
                      <button
                        key={p.schoolCode}
                        type="button"
                        onClick={() => onSelectSchool(p)}
                        className="flex w-full items-center justify-between gap-2 py-2.5 text-right hover:bg-slate-50 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-slate-900">
                            {p.schoolName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.city} · ב-471: {n4} נבחנים
                          </div>
                        </div>
                        <div className="shrink-0 text-left font-mono-num text-xs">
                          <span className="font-semibold text-blue-700">{r.count85_100}</span>
                          <span className="text-slate-500"> ({formatPct(r.pct85_100, 0)})</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <div className="border-b border-slate-200 pb-2 text-xs font-semibold text-slate-700">
                מעבר מ-471 ל-571 (≥65% מצטיינים, 12+ תלמידים)
              </div>
              {hidden4to5.length === 0 ? (
                <p className="py-4 text-xs text-slate-400">אין מוסדות העומדים בסינון זה.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {hidden4to5.map((p) => {
                    const r = p.byQ['35471']!;
                    const n5 = p.byQ['35571']?.examinees ?? 0;
                    return (
                      <button
                        key={p.schoolCode}
                        type="button"
                        onClick={() => onSelectSchool(p)}
                        className="flex w-full items-center justify-between gap-2 py-2.5 text-right hover:bg-slate-50 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-slate-900">
                            {p.schoolName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.city} · ב-571: {n5} נבחנים
                          </div>
                        </div>
                        <div className="shrink-0 text-left font-mono-num text-xs">
                          <span className="font-semibold text-teal-700">{r.count85_100}</span>
                          <span className="text-slate-500"> ({formatPct(r.pct85_100, 0)})</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sector & Affiliation Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h3 className="font-display text-base font-semibold text-slate-900">
            פילוח מגזרי ופיקוח ב{getAuthorityLabel(activeAuthority)}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            נבחנים ומצטיינים בשאלוני י״א לפי לאום (יהודי/ערבי) וזיקה (ממלכתי/ממ״ד)
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">קבוצה</th>
                  <th className="py-2 text-left font-medium">371 (85+)</th>
                  <th className="py-2 text-left font-medium">471 (85+)</th>
                  <th className="py-2 text-left font-medium">571 (85+)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono-num">
                {activeSummary.bySector.map((s) => (
                  <tr key={`sec-${s.label}`}>
                    <td className="py-2.5 font-sans font-medium text-slate-900">
                      לאום: {s.label}
                    </td>
                    <td className="py-2.5 text-left text-slate-700">
                      {s.count85_371}/{s.examinees371} ({formatPct(s.pct85_371, 0)})
                    </td>
                    <td className="py-2.5 text-left text-slate-700">
                      {s.count85_471}/{s.examinees471} ({formatPct(s.pct85_471, 0)})
                    </td>
                    <td className="py-2.5 text-left text-slate-700">
                      {s.count85_571}/{s.examinees571} ({formatPct(s.pct85_571, 0)})
                    </td>
                  </tr>
                ))}
                {activeSummary.byAffiliation.map((a) => (
                  <tr key={`aff-${a.label}`} className="bg-slate-50/60">
                    <td className="py-2.5 font-sans text-slate-700">
                      זיקה: {a.label}
                    </td>
                    <td className="py-2.5 text-left text-slate-700">
                      {a.count85_371}/{a.examinees371} ({formatPct(a.pct85_371, 0)})
                    </td>
                    <td className="py-2.5 text-left text-slate-700">
                      {a.count85_471}/{a.examinees471} ({formatPct(a.pct85_471, 0)})
                    </td>
                    <td className="py-2.5 text-left text-slate-700">
                      {a.count85_571}/{a.examinees571} ({formatPct(a.pct85_571, 0)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Deep Research Modules: Unit Upgrade Simulator + Multi-Year & Magen Gap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* What-If Level Mobility Simulator */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                סימולטור ניוד רמות — השפעת קידום מצטייני י״א
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                הדמיה כמותית של מעבר אחוז ממצטייני 85–100% מ-3 ל-4 יח״ל ומ-4 ל-5 יח״ל ב{getAuthorityLabel(activeAuthority)}
              </p>
            </div>
            {(sim3to4Pct !== 0 || sim4to5Pct !== 0) && (
              <button
                type="button"
                onClick={() => {
                  setSim3to4Pct(0);
                  setSim4to5Pct(0);
                }}
                className="shrink-0 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
              >
                איפוס הדמיה (0%)
              </button>
            )}
          </div>

          {(() => {
            const moved3to4 = Math.round((q371.total85_100 * sim3to4Pct) / 100);
            const moved4to5 = Math.round((q471.total85_100 * sim4to5Pct) / 100);
            const tot = activeSummary.total11Examinees || 1;
            const delta3 = -moved3to4;
            const delta4 = moved3to4 - moved4to5;
            const delta5 = moved4to5;
            const proj3 = Math.max(0, q371.totalExaminees + delta3);
            const proj4 = Math.max(0, q471.totalExaminees + delta4);
            const proj5 = q571.totalExaminees + delta5;

            return (
              <div className="mt-5 space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700">שיעור קידום ממצטייני 371 (מתוך {q371.total85_100}) ל-4 יח״ל</span>
                    <span className="font-mono-num font-semibold text-blue-700">
                      {sim3to4Pct}% ({moved3to4} תלמידים)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={sim3to4Pct}
                    onChange={(e) => setSim3to4Pct(Number(e.target.value))}
                    aria-label="אחוז קידום מצטייני 371 ל-4 יחידות"
                    className="h-2.5 w-full accent-blue-700 cursor-pointer sm:h-2"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700">שיעור קידום ממצטייני 471 (מתוך {q471.total85_100}) ל-5 יח״ל</span>
                    <span className="font-mono-num font-semibold text-teal-700">
                      {sim4to5Pct}% ({moved4to5} תלמידים)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={sim4to5Pct}
                    onChange={(e) => setSim4to5Pct(Number(e.target.value))}
                    aria-label="אחוז קידום מצטייני 471 ל-5 יחידות"
                    className="h-2.5 w-full accent-teal-700 cursor-pointer sm:h-2"
                  />
                </div>

                <div className="space-y-2 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>מצב קיים (3 / 4 / 5 יח״ל)</span>
                    <span className="font-mono-num">
                      {formatPct(share3, 1)} · {formatPct(share4, 1)} · {formatPct(share5, 1)}
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div style={{ width: `${share3 * 100}%` }} className="bg-amber-400" />
                    <div style={{ width: `${share4 * 100}%` }} className="bg-blue-500" />
                    <div style={{ width: `${share5 * 100}%` }} className="bg-emerald-500" />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs font-medium text-slate-900">
                    <span>תחזית לאחר ניוד</span>
                    <span className="font-mono-num">
                      {formatPct(proj3 / tot, 1)} · {formatPct(proj4 / tot, 1)} · {formatPct(proj5 / tot, 1)}
                    </span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div style={{ width: `${(proj3 / tot) * 100}%` }} className="bg-amber-500" />
                    <div style={{ width: `${(proj4 / tot) * 100}%` }} className="bg-blue-700" />
                    <div style={{ width: `${(proj5 / tot) * 100}%` }} className="bg-emerald-600" />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono-num text-[11px] text-slate-600">
                    <span>
                      3 יח״ל: {proj3.toLocaleString('he-IL')}
                      {delta3 !== 0 && (
                        <span className="text-slate-400"> ({delta3 > 0 ? `+${delta3}` : delta3})</span>
                      )}
                    </span>
                    <span>
                      4 יח״ל: {proj4.toLocaleString('he-IL')}
                      {delta4 !== 0 && (
                        <span className={delta4 > 0 ? 'text-blue-700' : 'text-slate-400'}>
                          {' '}({delta4 > 0 ? `+${delta4}` : delta4})
                        </span>
                      )}
                    </span>
                    <span>
                      5 יח״ל: {proj5.toLocaleString('he-IL')}
                      {delta5 !== 0 && (
                        <span className="text-emerald-700"> (+{delta5})</span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Multi-Year Leaps & Magen-Exam Gap */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                מגמות רב-שנתיות ופער בין ציון בחינה לציון שנתי (מגן)
              </h3>
              <p className="text-xs text-slate-500">
                מוסדות עם לפחות 10 נבחנים — זינוק חד מול ממוצע רב-שנתי לצד הפערים הבולטים ביותר בין המגן לבחינה
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
              <button
                type="button"
                onClick={() => setTrendQ('35371')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  trendQ === '35371'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                שאלון 371
              </button>
              <button
                type="button"
                onClick={() => setTrendQ('35471')}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  trendQ === '35471'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                שאלון 471
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <div className="border-b border-slate-200 pb-2 text-xs font-semibold text-emerald-800">
                זינוק חיובי בממוצע הבחינה מול רב-שנתי
              </div>
              <div className="divide-y divide-slate-100">
                {topImproved.map(({ profile, rec, delta }) => (
                  <button
                    key={profile.schoolCode}
                    type="button"
                    onClick={() => onSelectSchool(profile)}
                    className="flex w-full items-center justify-between gap-2 py-2.5 text-right hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-slate-900">
                        {profile.schoolName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono-num">
                        {rec.examinees} נבחנים · בחינה {formatNum(rec.examAvg)} (רב-שנתי {formatNum(rec.multiYearExamAvg)})
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 text-xs font-semibold text-emerald-700">
                      {formatSigned(delta)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="border-b border-slate-200 pb-2 text-xs font-semibold text-rose-800">
                פער חד בין ציון בחינה לציון שנתי (בחינה פחות שנתי)
              </div>
              <div className="divide-y divide-slate-100">
                {sharpestGaps.map(({ profile, rec, gap }) => (
                  <button
                    key={profile.schoolCode}
                    type="button"
                    onClick={() => onSelectSchool(profile)}
                    className="flex w-full items-center justify-between gap-2 py-2.5 text-right hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-slate-900">
                        {profile.schoolName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono-num">
                        {rec.examinees} נבחנים · בחינה {formatNum(rec.examAvg)} מול שנתי {formatNum(rec.annualAvg)}
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 text-xs font-semibold text-rose-700">
                      {formatSigned(gap)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Macro Side-by-Side Benchmark Table (Manhi vs Jerusalem District) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              השוואת מדדי מאקרו: מנח״י (העיר ירושלים) מול מחוז ירושלים
            </h3>
            <p className="text-xs text-slate-500">
              {isCustomDataset
                ? 'טבלת השוואה מסכמת בין שתי היחידות ללא ערבוב רשומות המוסדות'
                : 'טבלת השוואה מסכמת בין שתי היחידות ללא ערבוב רשומות המוסדות — כולל שיעור הנבחנים לראשונה מתוך גיליון ״תמונה מחוזית״'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="self-start text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer sm:self-auto"
          >
            למרכז ייצוא הדוחות הנפרדים ←
          </button>
        </div>

        {/* Mobile Macro Comparison Cards */}
        <div className="mt-4 divide-y divide-slate-200 md:hidden">
          {ALL_QUESTIONNAIRES.map((q: QuestionnaireCode) => {
            const m = manhiSummary.byQ[q];
            const d = districtSummary.byQ[q];
            const mStatus = FIRST_TIME_EXAM_STATUS.manhi[q];
            const dStatus = FIRST_TIME_EXAM_STATUS.jerusalem_district[q];
            const meta = QUESTIONNAIRE_META[q];
            return (
              <div key={q} className="py-3.5 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">
                    שאלון {meta.shortCode} ({meta.units} יח״ל · {meta.gradeLevel})
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-500">
                    מנח״י {m.schoolCount} מוסדות · מחוז {d.schoolCount}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs font-mono-num">
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <div className="font-sans text-[11px] font-medium text-slate-500">מנח״י (העיר י-ם)</div>
                    <div className="mt-1 font-semibold text-blue-700">
                      {m.total85_100.toLocaleString('he-IL')} ({formatPct(m.pct85_100)})
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600">
                      נבחנים: {m.totalExaminees.toLocaleString('he-IL')}
                      {!isCustomDataset && ` · ${mStatus.firstTimePct}%`}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      ממוצע {formatNum(m.weightedExamAvg)} ({formatSigned(m.weightedGap)})
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <div className="font-sans text-[11px] font-medium text-slate-500">מחוז ירושלים</div>
                    <div className="mt-1 font-semibold text-teal-700">
                      {d.total85_100.toLocaleString('he-IL')} ({formatPct(d.pct85_100)})
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600">
                      נבחנים: {d.totalExaminees.toLocaleString('he-IL')}
                      {!isCustomDataset && ` · ${dStatus.firstTimePct}%`}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      ממוצע {formatNum(d.weightedExamAvg)} ({formatSigned(d.weightedGap)})
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Macro Table */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 font-medium">שאלון</th>
                <th className="py-2.5 text-left font-medium">מנח״י: מוסדות</th>
                <th className="py-2.5 text-left font-medium">
                  {isCustomDataset ? 'מנח״י: נבחנים' : 'מנח״י: נבחנים (% לראשונה)'}
                </th>
                <th className="py-2.5 text-left font-medium">מנח״י: מצטיינים 85+</th>
                <th className="py-2.5 text-left font-medium">מנח״י: ממוצע (פער)</th>
                <th className="py-2.5 text-left font-medium border-r border-slate-200 pr-4">מחוז י-ם: מוסדות</th>
                <th className="py-2.5 text-left font-medium">
                  {isCustomDataset ? 'מחוז י-ם: נבחנים' : 'מחוז י-ם: נבחנים (% לראשונה)'}
                </th>
                <th className="py-2.5 text-left font-medium">מחוז י-ם: מצטיינים 85+</th>
                <th className="py-2.5 text-left font-medium">מחוז י-ם: ממוצע (פער)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono-num">
              {ALL_QUESTIONNAIRES.map((q: QuestionnaireCode) => {
                const m = manhiSummary.byQ[q];
                const d = districtSummary.byQ[q];
                const mStatus = FIRST_TIME_EXAM_STATUS.manhi[q];
                const dStatus = FIRST_TIME_EXAM_STATUS.jerusalem_district[q];
                const meta = QUESTIONNAIRE_META[q];
                const isGrade11 = meta.gradeLevel === 'יא';
                return (
                  <tr
                    key={q}
                    className={isGrade11 ? 'bg-white' : 'bg-slate-50/50 text-slate-600'}
                  >
                    <td className="py-2.5 font-sans font-semibold text-slate-900">
                      {meta.shortCode}{' '}
                      <span className="font-normal text-slate-500">
                        ({meta.units} יח״ל · {meta.gradeLevel})
                      </span>
                    </td>
                    <td className="py-2.5 text-left">{m.schoolCount}</td>
                    <td className="py-2.5 text-left">
                      {m.totalExaminees.toLocaleString('he-IL')}
                      {!isCustomDataset && (
                        <span className="text-[11px] text-slate-400"> ({mStatus.firstTimePct}%)</span>
                      )}
                    </td>
                    <td className="py-2.5 text-left font-semibold text-blue-700">
                      {m.total85_100.toLocaleString('he-IL')} ({formatPct(m.pct85_100)})
                    </td>
                    <td className="py-2.5 text-left">
                      {formatNum(m.weightedExamAvg)}{' '}
                      <span className="text-slate-400">({formatSigned(m.weightedGap)})</span>
                    </td>
                    <td className="py-2.5 text-left border-r border-slate-200 pr-4">{d.schoolCount}</td>
                    <td className="py-2.5 text-left">
                      {d.totalExaminees.toLocaleString('he-IL')}
                      {!isCustomDataset && (
                        <span className="text-[11px] text-slate-400"> ({dStatus.firstTimePct}%)</span>
                      )}
                    </td>
                    <td className="py-2.5 text-left font-semibold text-teal-700">
                      {d.total85_100.toLocaleString('he-IL')} ({formatPct(d.pct85_100)})
                    </td>
                    <td className="py-2.5 text-left">
                      {formatNum(d.weightedExamAvg)}{' '}
                      <span className="text-slate-400">({formatSigned(d.weightedGap)})</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
