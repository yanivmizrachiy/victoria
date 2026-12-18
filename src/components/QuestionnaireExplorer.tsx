import React, { useMemo, useState } from 'react';
import {
  AuthorityKey,
  BagrutRecord,
  SchoolProfile,
} from '../types/bagrut';
import {
  buildSchoolProfiles,
  formatNum,
  formatPct,
  formatSigned,
  getAuthorityLabel,
} from '../utils/analytics';
import { exportFilteredTableToXlsx, exportRowsToCsv } from '../utils/excelService';
import { ArrowDownUp, Bookmark, Download, FileSpreadsheet, Search } from 'lucide-react';

interface QuestionnaireExplorerProps {
  records: BagrutRecord[];
  activeAuthority: AuthorityKey;
  questionnaire: '35371' | '35471';
  watchlistCodes: string[];
  onToggleWatchlist: (schoolCode: string) => void;
  onSelectSchool: (profile: SchoolProfile) => void;
  onExportAuthority: (authority: AuthorityKey) => void;
}

type SortKey =
  | 'count85_100'
  | 'pct85_100'
  | 'examinees'
  | 'examAvg'
  | 'annualAvg'
  | 'examAnnualDiff'
  | 'nextTrackCount'
  | 'schoolName';

export const QuestionnaireExplorer: React.FC<QuestionnaireExplorerProps> = ({
  records,
  activeAuthority,
  questionnaire,
  watchlistCodes,
  onToggleWatchlist,
  onSelectSchool,
  onExportAuthority,
}) => {
  const [search, setSearch] = useState('');
  const [sectorFilter, setSectorFilter] = useState<string>('all');
  const [affiliationFilter, setAffiliationFilter] = useState<string>('all');
  const [supervisionFilter, setSupervisionFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [minCount85, setMinCount85] = useState<number>(0);
  const [minPct85, setMinPct85] = useState<number>(0);
  const [onlyWatchlist, setOnlyWatchlist] = useState<boolean>(false);
  const [sortKey, setSortKey] = useState<SortKey>('count85_100');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const watchlistSet = useMemo(() => new Set(watchlistCodes), [watchlistCodes]);

  const is371 = questionnaire === '35371';
  const shortCode = is371 ? '371' : '471';
  const nextShortCode = is371 ? '471' : '571';

  const profiles = useMemo(
    () => buildSchoolProfiles(records, activeAuthority),
    [records, activeAuthority]
  );

  const rowsWithQ = useMemo(() => {
    return profiles
      .filter((p) => Boolean(p.byQ[questionnaire]))
      .map((p) => {
        const rec = p.byQ[questionnaire]!;
        const nextRec = is371 ? p.byQ['35471'] : p.byQ['35571'];
        const topRec = p.byQ['35571'];
        return {
          profile: p,
          rec,
          nextTrackCount: nextRec?.examinees ?? 0,
          nextTrackPct85: nextRec?.pct85_100 ?? null,
          topTrackCount: topRec?.examinees ?? 0,
        };
      });
  }, [profiles, questionnaire, is371]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const r of rowsWithQ) {
      if (r.rec.city) set.add(r.rec.city);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'he'));
  }, [rowsWithQ]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rowsWithQ
      .filter(({ rec }) => {
        if (q) {
          const hay = `${rec.schoolName} ${rec.schoolCode} ${rec.city}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (sectorFilter !== 'all' && rec.sector !== sectorFilter) return false;
        if (affiliationFilter !== 'all' && rec.affiliation !== affiliationFilter) return false;
        if (supervisionFilter !== 'all' && rec.supervision !== supervisionFilter) return false;
        if (cityFilter !== 'all' && rec.city !== cityFilter) return false;
        if (rec.count85_100 < minCount85) return false;
        if (rec.pct85_100 * 100 < minPct85) return false;
        if (onlyWatchlist && !watchlistSet.has(rec.schoolCode)) return false;
        return true;
      })
      .sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        switch (sortKey) {
          case 'count85_100':
            return (a.rec.count85_100 - b.rec.count85_100) * dir ||
              (b.rec.pct85_100 - a.rec.pct85_100);
          case 'pct85_100':
            return (a.rec.pct85_100 - b.rec.pct85_100) * dir ||
              (b.rec.count85_100 - a.rec.count85_100);
          case 'examinees':
            return (a.rec.examinees - b.rec.examinees) * dir;
          case 'examAvg':
            return ((a.rec.examAvg ?? -1) - (b.rec.examAvg ?? -1)) * dir;
          case 'annualAvg':
            return ((a.rec.annualAvg ?? -1) - (b.rec.annualAvg ?? -1)) * dir;
          case 'examAnnualDiff':
            return ((a.rec.examAnnualDiff ?? -999) - (b.rec.examAnnualDiff ?? -999)) * dir;
          case 'nextTrackCount':
            return (a.nextTrackCount - b.nextTrackCount) * dir;
          case 'schoolName':
            return a.rec.schoolName.localeCompare(b.rec.schoolName, 'he') * dir;
        }
      });
  }, [
    rowsWithQ,
    search,
    sectorFilter,
    affiliationFilter,
    supervisionFilter,
    cityFilter,
    minCount85,
    minPct85,
    onlyWatchlist,
    watchlistSet,
    sortKey,
    sortAsc,
  ]);

  const totals = useMemo(() => {
    let examinees = 0;
    let count85 = 0;
    for (const item of filtered) {
      examinees += item.rec.examinees;
      count85 += item.rec.count85_100;
    }
    return {
      schools: filtered.length,
      examinees,
      count85,
      pct85: examinees > 0 ? count85 / examinees : 0,
    };
  }, [filtered]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'schoolName');
    }
  };

  const applyPreset = (countMin: number, pctMin: number) => {
    setMinCount85(countMin);
    setMinPct85(pctMin);
  };

  const buildExportRows = () =>
    filtered.map(({ rec, nextTrackCount, topTrackCount }) => {
      const base: Record<string, string | number> = {
        'סמל מוסד': rec.schoolCode,
        'שם מוסד': rec.schoolName,
        'יישוב': rec.city,
        'מחוז': rec.district,
        'לאום': rec.sector,
        'זיקה': rec.affiliation,
        'פיקוח': rec.supervision,
        [`נבחנים ${shortCode}`]: rec.examinees,
        [`מצטיינים 85-100 (מס')`]: rec.count85_100,
        [`% מצטיינים 85-100`]: Number((rec.pct85_100 * 100).toFixed(1)),
        'ממוצע בחינה': rec.examAvg !== null ? Number(rec.examAvg.toFixed(1)) : '',
        'חציון בחינה': rec.examMedian !== null ? Number(rec.examMedian.toFixed(1)) : '',
        'ממוצע רב-שנתי': rec.multiYearExamAvg !== null ? Number(rec.multiYearExamAvg.toFixed(1)) : '',
        'ממוצע שנתי': rec.annualAvg !== null ? Number(rec.annualAvg.toFixed(1)) : '',
        'הפרש בחינה-שנתי': rec.examAnnualDiff !== null ? Number(rec.examAnnualDiff.toFixed(1)) : '',
        [`נבחנים ${nextShortCode}`]: nextTrackCount,
      };
      if (is371) {
        base['נבחנים 571'] = topTrackCount;
      }
      return base;
    });

  const handleExportCsv = () => {
    const slug = activeAuthority === 'manhi' ? 'מנחי' : 'מחוז_ירושלים';
    exportRowsToCsv(buildExportRows(), `רשימת_מוסדות_${shortCode}_${slug}.csv`);
  };

  const handleExportFilteredXlsx = () => {
    const slug = activeAuthority === 'manhi' ? 'מנחי' : 'מחוז_ירושלים';
    exportFilteredTableToXlsx(
      buildExportRows(),
      `רשימת ${shortCode} מסוננת`,
      `רשימת_מוסדות_${shortCode}_מסוננת_${slug}.xlsx`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {getAuthorityLabel(activeAuthority)} · שאלון {questionnaire}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {is371
              ? 'רשימת מוסדות בשאלון 371 (3 יח״ל י״א) — פוטנציאל עלייה ל-4 יח״ל'
              : 'רשימת מוסדות בשאלון 471 (4 יח״ל י״א) — פוטנציאל עלייה ל-5 יח״ל'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {is371
              ? 'רשימת כל בתי הספר שבהם נבחנו תלמידי י״א בשאלון 371, עם חישוב מדויק של כמות ואחוז המצטיינים (85–100%) והקשר של כמות הנבחנים ב-471 ו-571.'
              : 'רשימת כל בתי הספר שבהם נבחנו תלמידי י״א בשאלון 471, עם חישוב מדויק של כמות ואחוז המצטיינים (85–100%) והקשר של כמות הנבחנים ב-571.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>ייצוא מסונן (.csv)</span>
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportFilteredXlsx}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span>ייצוא מסונן (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => onExportAuthority(activeAuthority)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>דוח {activeAuthority === 'manhi' ? 'מנח"י' : 'מחוז ירושלים'} המלא (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Presets & Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="ml-2 text-xs font-medium text-slate-500">סינון מהיר:</span>
            <button
              type="button"
              onClick={() => applyPreset(0, 0)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                minCount85 === 0 && minPct85 === 0
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              כל הרשימה ({rowsWithQ.length})
            </button>
            <button
              type="button"
              onClick={() => applyPreset(10, 0)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                minCount85 === 10 && minPct85 === 0
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              10+ מצטיינים (85+)
            </button>
            <button
              type="button"
              onClick={() => applyPreset(20, 0)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                minCount85 === 20 && minPct85 === 0
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              20+ מצטיינים (85+)
            </button>
            <button
              type="button"
              onClick={() => applyPreset(10, 70)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                minCount85 === 10 && minPct85 === 70
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              מוקד קידום (10+ וגם ≥70%)
            </button>
            <button
              type="button"
              onClick={() => setOnlyWatchlist((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlyWatchlist
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Bookmark className="h-3 w-3" />
              <span>נבחרים למעקב ({watchlistCodes.length})</span>
            </button>
          </div>

          <div className="font-mono-num text-xs text-slate-600">
            מציג <strong className="text-slate-900">{totals.schools}</strong> מוסדות ·{' '}
            <strong className="text-slate-900">{totals.count85.toLocaleString('he-IL')}</strong> מצטיינים מתוך{' '}
            <strong className="text-slate-900">{totals.examinees.toLocaleString('he-IL')}</strong> נבחנים ({formatPct(totals.pct85)})
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="חיפוש שם מוסד, סמל מוסד או יישוב..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-9 pl-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            aria-label="סינון לפי לאום"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">לאום: הכל</option>
            <option value="יהודי">יהודי</option>
            <option value="ערבי">ערבי</option>
          </select>

          <select
            value={affiliationFilter}
            onChange={(e) => setAffiliationFilter(e.target.value)}
            aria-label="סינון לפי זיקה"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">זיקה: הכל</option>
            <option value="ממלכתי">ממלכתי</option>
            <option value="ממלכתי-דתי">ממלכתי-דתי</option>
          </select>

          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="סינון לפי יישוב"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">יישוב: הכל ({cities.length})</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={supervisionFilter}
            onChange={(e) => setSupervisionFilter(e.target.value)}
            aria-label="סינון לפי פיקוח"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">פיקוח: הכל</option>
            <option value="רשמי">רשמי</option>
            <option value="מוכר שאינו רשמי">מוכר שאינו רשמי</option>
            <option value="לא מוכר">לא מוכר</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-6 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <label className="flex items-center gap-2">
            <span>מינ׳ מספר מצטיינים (85+):</span>
            <input
              type="number"
              min={0}
              max={150}
              value={minCount85}
              onChange={(e) => setMinCount85(Math.max(0, Number(e.target.value) || 0))}
              className="font-mono-num w-16 rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-900"
            />
          </label>
          <label className="flex items-center gap-2">
            <span>מינ׳ אחוז מצטיינים (%):</span>
            <input
              type="number"
              min={0}
              max={100}
              value={minPct85}
              onChange={(e) => setMinPct85(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
              className="font-mono-num w-16 rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-900"
            />
          </label>
          {(search || sectorFilter !== 'all' || affiliationFilter !== 'all' || supervisionFilter !== 'all' || cityFilter !== 'all' || minCount85 > 0 || minPct85 > 0 || onlyWatchlist) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSectorFilter('all');
                setAffiliationFilter('all');
                setSupervisionFilter('all');
                setCityFilter('all');
                setMinCount85(0);
                setMinPct85(0);
                setOnlyWatchlist(false);
              }}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              איפוס כל המסננים
            </button>
          )}
        </div>
      </div>

      {/* Mobile Sort Bar */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 md:hidden">
        <label className="flex flex-1 items-center gap-2 text-xs text-slate-600">
          <span className="shrink-0">מיון:</span>
          <select
            value={sortKey}
            onChange={(e) => {
              const next = e.target.value as SortKey;
              setSortKey(next);
              setSortAsc(next === 'schoolName');
            }}
            aria-label="מיון רשימת מוסדות"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            <option value="count85_100">מס׳ מצטיינים (85–100%)</option>
            <option value="pct85_100">שיעור הצטיינות (%)</option>
            <option value="examinees">מס׳ נבחנים ב-{shortCode}</option>
            <option value="examAvg">ממוצע בחינה</option>
            <option value="examAnnualDiff">פער בחינה-שנתי</option>
            <option value="nextTrackCount">נבחני {nextShortCode}</option>
            <option value="schoolName">שם מוסד (א-ת)</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => setSortAsc((v) => !v)}
          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
        >
          <ArrowDownUp className="h-3.5 w-3.5" />
          <span>{sortAsc ? 'עולה' : 'יורד'}</span>
        </button>
      </div>

      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
            לא נמצאו מוסדות התואמים את הסינון הנוכחי. נסו להנמיך את סף המצטיינים או לאפס מסננים.
          </div>
        ) : (
          filtered.map(({ profile, rec, nextTrackCount, nextTrackPct85, topTrackCount }) => {
            const highPct = rec.pct85_100 >= 0.7;
            const isSaved = watchlistSet.has(rec.schoolCode);
            return (
              <div
                key={rec.schoolCode}
                onClick={() => onSelectSchool(profile)}
                className="rounded-xl border border-slate-200 bg-white p-4 transition-colors active:bg-blue-50/40 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">
                      {rec.schoolName}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      <span className="font-mono-num">{rec.schoolCode}</span> · {rec.city} · {rec.district}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {rec.sector} · {rec.affiliation} · {rec.supervision}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={isSaved ? 'הסר מרשימת מעקב' : 'הוסף לרשימת מעקב'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWatchlist(rec.schoolCode);
                    }}
                    className={`min-h-10 min-w-10 flex shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                      isSaved
                        ? 'bg-amber-50 text-amber-600'
                        : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600'
                    }`}
                  >
                    <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 font-mono-num text-xs">
                  <div>
                    <div className="font-sans text-[11px] text-slate-500">מצטיינים 85+</div>
                    <div className={`mt-0.5 text-sm font-semibold ${highPct ? 'text-emerald-700' : 'text-blue-700'}`}>
                      {rec.count85_100} ({formatPct(rec.pct85_100, 0)})
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] text-slate-500">נבחני {shortCode}</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900">
                      {rec.examinees}
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] text-slate-500">ממוצע בחינה</div>
                    <div className="mt-0.5 text-sm font-semibold text-slate-900">
                      {formatNum(rec.examAvg)}
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono-num text-slate-500">
                  <span>
                    שנתי {formatNum(rec.annualAvg)} ({formatSigned(rec.examAnnualDiff)})
                  </span>
                  <span>
                    ב-{nextShortCode}: {nextTrackCount}
                    {nextTrackPct85 !== null ? ` (${formatPct(nextTrackPct85, 0)})` : ''}
                    {is371 && topTrackCount > 0 ? ` · 571: ${topTrackCount}` : ''}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* High-Density Data Table (Tablet/Desktop) */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="w-10 px-3 py-3 font-medium text-center">מעקב</th>
                <th className="px-4 py-3 font-medium">סמל מוסד</th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('schoolName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>מוסד ומאפיינים</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">מחוז (מקור)</th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('examinees')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>נבחני {shortCode}</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('count85_100')}
                    className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
                  >
                    <span>מצטיינים 85–100%</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('pct85_100')}
                    className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
                  >
                    <span>שיעור הצטיינות</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('examAvg')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>ממוצע בחינה (רב-שנתי)</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('examAnnualDiff')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>שנתי (פער)</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('nextTrackCount')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>הקשר: נבחני {nextShortCode}</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-sm text-slate-500">
                    לא נמצאו מוסדות התואמים את הסינון הנוכחי. נסו להנמיך את סף המצטיינים או לאפס מסננים.
                  </td>
                </tr>
              ) : (
                filtered.map(({ profile, rec, nextTrackCount, nextTrackPct85, topTrackCount }) => {
                  const highPct = rec.pct85_100 >= 0.7;
                  const isSaved = watchlistSet.has(rec.schoolCode);
                  const multiDelta =
                    rec.examAvg !== null && rec.multiYearExamAvg !== null
                      ? rec.examAvg - rec.multiYearExamAvg
                      : null;
                  return (
                    <tr
                      key={rec.schoolCode}
                      onClick={() => onSelectSchool(profile)}
                      className="cursor-pointer transition-colors hover:bg-blue-50/40"
                    >
                      <td
                        className="px-3 py-3 text-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatchlist(rec.schoolCode);
                        }}
                      >
                        <button
                          type="button"
                          aria-label={isSaved ? 'הסר מרשימת מעקב' : 'הוסף לרשימת מעקב'}
                          className={`rounded-md p-1 transition-colors cursor-pointer ${
                            isSaved
                              ? 'text-amber-600 hover:bg-amber-50'
                              : 'text-slate-300 hover:bg-slate-100 hover:text-slate-600'
                          }`}
                        >
                          <Bookmark
                            className="h-4 w-4"
                            fill={isSaved ? 'currentColor' : 'none'}
                          />
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-slate-500">
                        {rec.schoolCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{rec.schoolName}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {rec.city} · {rec.sector} · {rec.affiliation} · {rec.supervision}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {rec.district}
                      </td>
                      <td className="px-4 py-3 text-left font-mono-num text-slate-900">
                        {rec.examinees}
                      </td>
                      <td className="px-4 py-3 text-left font-mono-num">
                        <span
                          className={`font-semibold ${
                            rec.count85_100 >= 20
                              ? 'text-blue-700'
                              : rec.count85_100 >= 10
                              ? 'text-slate-900'
                              : 'text-slate-600'
                          }`}
                        >
                          {rec.count85_100}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-left font-mono-num">
                        <div className="flex items-center justify-end gap-2">
                          <span
                            className={`font-semibold ${
                              highPct ? 'text-emerald-700' : 'text-slate-800'
                            }`}
                          >
                            {formatPct(rec.pct85_100)}
                          </span>
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
                            <div
                              style={{ width: `${Math.min(100, rec.pct85_100 * 100)}%` }}
                              className={highPct ? 'h-full bg-emerald-600' : 'h-full bg-blue-600'}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-left font-mono-num text-slate-800">
                        <span>{formatNum(rec.examAvg)}</span>{' '}
                        <span className="text-[11px] text-slate-400">
                          ({formatNum(rec.multiYearExamAvg)})
                        </span>
                        {multiDelta !== null && Math.abs(multiDelta) >= 3 && (
                          <div
                            className={`text-[10px] ${
                              multiDelta > 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {formatSigned(multiDelta)} מול רב-שנתי
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-left font-mono-num">
                        <span className="text-slate-700">{formatNum(rec.annualAvg)}</span>{' '}
                        <span
                          className={`text-[11px] ${
                            rec.examAnnualDiff !== null && rec.examAnnualDiff < -15
                              ? 'font-semibold text-rose-700'
                              : 'text-slate-400'
                          }`}
                        >
                          ({formatSigned(rec.examAnnualDiff)})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-left font-mono-num text-slate-700">
                        {nextTrackCount > 0 ? (
                          <span>
                            {nextTrackCount}
                            {nextTrackPct85 !== null && (
                              <span className="text-[11px] text-slate-400">
                                {' '}({formatPct(nextTrackPct85, 0)})
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                        {is371 && topTrackCount > 0 && (
                          <span className="mr-1.5 text-[11px] text-slate-400">
                            · 571: {topTrackCount}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
