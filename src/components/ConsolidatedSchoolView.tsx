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
  getAuthorityLabel,
} from '../utils/analytics';
import { exportFilteredTableToXlsx, exportRowsToCsv } from '../utils/excelService';
import { ArrowDownUp, Bookmark, Download, FileSpreadsheet, Search } from 'lucide-react';

interface ConsolidatedSchoolViewProps {
  records: BagrutRecord[];
  activeAuthority: AuthorityKey;
  watchlistCodes: string[];
  onToggleWatchlist: (schoolCode: string) => void;
  onSelectSchool: (profile: SchoolProfile) => void;
  onExportAuthority: (authority: AuthorityKey) => void;
}

type SortKey =
  | 'potentialPool'
  | 'total11Examinees'
  | 'q371Count85'
  | 'q471Count85'
  | 'q571Count85'
  | 'schoolName';

export const ConsolidatedSchoolView: React.FC<ConsolidatedSchoolViewProps> = ({
  records,
  activeAuthority,
  watchlistCodes,
  onToggleWatchlist,
  onSelectSchool,
  onExportAuthority,
}) => {
  const [search, setSearch] = useState('');
  const [sectorFilter, setSectorFilter] = useState<string>('all');
  const [affiliationFilter, setAffiliationFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [onlyWatchlist, setOnlyWatchlist] = useState<boolean>(false);
  const [includeGrade12, setIncludeGrade12] = useState<boolean>(false);
  const [sortKey, setSortKey] = useState<SortKey>('potentialPool');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const watchlistSet = useMemo(() => new Set(watchlistCodes), [watchlistCodes]);

  const profiles = useMemo(
    () => buildSchoolProfiles(records, activeAuthority),
    [records, activeAuthority]
  );

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const p of profiles) {
      if (p.city) set.add(p.city);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'he'));
  }, [profiles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles
      .filter((p) => {
        if (!includeGrade12 && p.total11Examinees === 0) return false;
        if (q) {
          const hay = `${p.schoolName} ${p.schoolCode} ${p.city}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (sectorFilter !== 'all' && p.sector !== sectorFilter) return false;
        if (affiliationFilter !== 'all' && p.affiliation !== affiliationFilter) return false;
        if (cityFilter !== 'all' && p.city !== cityFilter) return false;
        if (onlyWatchlist && !watchlistSet.has(p.schoolCode)) return false;
        return true;
      })
      .sort((a, b) => {
        const dir = sortAsc ? 1 : -1;
        switch (sortKey) {
          case 'potentialPool':
            return (a.total11HighAchievers371_471 - b.total11HighAchievers371_471) * dir;
          case 'total11Examinees':
            return (a.total11Examinees - b.total11Examinees) * dir;
          case 'q371Count85':
            return ((a.byQ['35371']?.count85_100 ?? 0) - (b.byQ['35371']?.count85_100 ?? 0)) * dir;
          case 'q471Count85':
            return ((a.byQ['35471']?.count85_100 ?? 0) - (b.byQ['35471']?.count85_100 ?? 0)) * dir;
          case 'q571Count85':
            return ((a.byQ['35571']?.count85_100 ?? 0) - (b.byQ['35571']?.count85_100 ?? 0)) * dir;
          case 'schoolName':
            return a.schoolName.localeCompare(b.schoolName, 'he') * dir;
        }
      });
  }, [
    profiles,
    search,
    sectorFilter,
    affiliationFilter,
    cityFilter,
    onlyWatchlist,
    watchlistSet,
    includeGrade12,
    sortKey,
    sortAsc,
  ]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'schoolName');
    }
  };

  const buildExportRows = () =>
    filtered.map((p) => {
      const base: Record<string, string | number> = {
        'סמל מוסד': p.schoolCode,
        'שם מוסד': p.schoolName,
        'יישוב': p.city,
        'מחוז': p.district,
        'לאום': p.sector,
        'זיקה': p.affiliation,
        'סה"כ נבחני י"א': p.total11Examinees,
        'מצטייני 371+471 (פוטנציאל עלייה)': p.total11HighAchievers371_471,
        '371 נבחנים': p.byQ['35371']?.examinees ?? 0,
        '371 מצטיינים': p.byQ['35371']?.count85_100 ?? 0,
        '371 % מצטיינים': p.byQ['35371'] ? Number((p.byQ['35371'].pct85_100 * 100).toFixed(1)) : '',
        '471 נבחנים': p.byQ['35471']?.examinees ?? 0,
        '471 מצטיינים': p.byQ['35471']?.count85_100 ?? 0,
        '471 % מצטיינים': p.byQ['35471'] ? Number((p.byQ['35471'].pct85_100 * 100).toFixed(1)) : '',
        '571 נבחנים': p.byQ['35571']?.examinees ?? 0,
        '571 מצטיינים': p.byQ['35571']?.count85_100 ?? 0,
        '571 % מצטיינים': p.byQ['35571'] ? Number((p.byQ['35571'].pct85_100 * 100).toFixed(1)) : '',
      };
      if (includeGrade12) {
        base['372 נבחנים'] = p.byQ['35372']?.examinees ?? 0;
        base['372 מצטיינים'] = p.byQ['35372']?.count85_100 ?? 0;
        base['472 נבחנים'] = p.byQ['35472']?.examinees ?? 0;
        base['472 מצטיינים'] = p.byQ['35472']?.count85_100 ?? 0;
        base['572 נבחנים'] = p.byQ['35572']?.examinees ?? 0;
        base['572 מצטיינים'] = p.byQ['35572']?.count85_100 ?? 0;
      }
      return base;
    });

  const handleExportCsv = () => {
    const slug = activeAuthority === 'manhi' ? 'מנחי' : 'מחוז_ירושלים';
    exportRowsToCsv(buildExportRows(), `מבט_מוסדי_משולב_${slug}.csv`);
  };

  const handleExportFilteredXlsx = () => {
    const slug = activeAuthority === 'manhi' ? 'מנחי' : 'מחוז_ירושלים';
    exportFilteredTableToXlsx(
      buildExportRows(),
      'מבט מוסדי משולב',
      `מבט_מוסדי_משולב_${slug}.xlsx`
    );
  };

  const hasActiveFilters =
    search !== '' ||
    sectorFilter !== 'all' ||
    affiliationFilter !== 'all' ||
    cityFilter !== 'all' ||
    onlyWatchlist ||
    includeGrade12;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {getAuthorityLabel(activeAuthority)} · חתך מוסדי רב-שאלוני
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            מבט מוסדי משולב — שאלוני 371, 471 ו-571 ({getAuthorityLabel(activeAuthority)})
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            הצלבת כל רמות הלימוד של כל מוסד בשורה אחת: היקף תלמידים ב-3, 4 ו-5 יח״ל ומוקדי פוטנציאל הקידום המצטבר.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
            <span className="font-medium text-slate-500">מקרא תמהיל רמות:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-amber-500" />3 יח״ל (371)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-blue-600" />4 יח״ל (471)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-emerald-600" />5 יח״ל (571)
            </span>
          </div>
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

      {/* Filter Bar */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="חיפוש מוסד, סמל או יישוב..."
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setOnlyWatchlist((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                onlyWatchlist
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Bookmark className="h-3 w-3" />
              <span>נבחרים למעקב ({watchlistCodes.length})</span>
            </button>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeGrade12}
                onChange={(e) => setIncludeGrade12(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              <span>הצג גם עמודות י״ב (372 / 472 / 572)</span>
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSectorFilter('all');
                  setAffiliationFilter('all');
                  setCityFilter('all');
                  setOnlyWatchlist(false);
                  setIncludeGrade12(false);
                }}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                איפוס כל המסננים
              </button>
            )}
          </div>

          <div className="font-mono-num text-xs text-slate-500">
            {filtered.length} מוסדות מוצגים
          </div>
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
            aria-label="מיון מבט מוסדי"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            <option value="potentialPool">פוטנציאל מצטבר (371+471)</option>
            <option value="total11Examinees">סה״כ נבחני י״א</option>
            <option value="q371Count85">מצטייני 371</option>
            <option value="q471Count85">מצטייני 471</option>
            <option value="q571Count85">מצטייני 571</option>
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
            לא נמצאו מוסדות התואמים את הסינון הנוכחי. נסו לאפס מסננים או לבחור יישוב אחר.
          </div>
        ) : (
          filtered.map((p) => {
            const q3 = p.byQ['35371'];
            const q4 = p.byQ['35471'];
            const q5 = p.byQ['35571'];
            const isSaved = watchlistSet.has(p.schoolCode);
            return (
              <div
                key={p.schoolCode}
                onClick={() => onSelectSchool(p)}
                className="rounded-xl border border-slate-200 bg-white p-4 transition-colors active:bg-blue-50/40 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">{p.schoolName}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      <span className="font-mono-num">{p.schoolCode}</span> · {p.city} · {p.district} · {p.sector}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={isSaved ? 'הסר מרשימת מעקב' : 'הוסף לרשימת מעקב'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWatchlist(p.schoolCode);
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

                <div className="mt-2.5 flex items-center justify-between text-xs font-mono-num">
                  <span className="text-slate-600">סה״כ י״א: <strong className="text-slate-900">{p.total11Examinees}</strong></span>
                  <span className="font-semibold text-blue-700">פוטנציאל 371+471: {p.total11HighAchievers371_471}</span>
                </div>

                {p.total11Examinees > 0 && (
                  <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div style={{ width: `${p.share371 * 100}%` }} className="bg-amber-500" />
                    <div style={{ width: `${p.share471 * 100}%` }} className="bg-blue-600" />
                    <div style={{ width: `${p.share571 * 100}%` }} className="bg-emerald-600" />
                  </div>
                )}

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 font-mono-num text-[11px]">
                  <div>
                    <div className="font-sans text-slate-500">371 (3 יח״ל)</div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {q3 ? `${q3.count85_100}/${q3.examinees} (${formatPct(q3.pct85_100, 0)})` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-slate-500">471 (4 יח״ל)</div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {q4 ? `${q4.count85_100}/${q4.examinees} (${formatPct(q4.pct85_100, 0)})` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-slate-500">571 (5 יח״ל)</div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {q5 ? `${q5.count85_100}/${q5.examinees} (${formatPct(q5.pct85_100, 0)})` : '—'}
                    </div>
                  </div>
                </div>

                {includeGrade12 && (
                  <div className="mt-2 border-t border-slate-100 pt-2 font-mono-num text-[11px] text-slate-500 flex flex-wrap gap-3">
                    <span>372: {p.byQ['35372'] ? `${p.byQ['35372'].count85_100}/${p.byQ['35372'].examinees}` : '—'}</span>
                    <span>472: {p.byQ['35472'] ? `${p.byQ['35472'].count85_100}/${p.byQ['35472'].examinees}` : '—'}</span>
                    <span>572: {p.byQ['35572'] ? `${p.byQ['35572'].count85_100}/${p.byQ['35572'].examinees}` : '—'}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Table (Tablet/Desktop) */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="w-10 px-3 py-3 font-medium text-center">מעקב</th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('schoolName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>מוסד ומחוז</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('total11Examinees')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>סה״כ י״א</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">תמהיל רמות (3/4/5)</th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('potentialPool')}
                    className="inline-flex items-center gap-1 font-semibold text-slate-900 cursor-pointer"
                  >
                    <span>פוטנציאל 371+471</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('q371Count85')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>371: מצטיינים / נבחנים</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('q471Count85')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>471: מצטיינים / נבחנים</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => handleSort('q571Count85')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                  >
                    <span>571: מצטיינים / נבחנים</span>
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                {includeGrade12 && (
                  <th className="px-4 py-3 text-left font-medium border-r border-slate-200">
                    י״ב (372 / 472 / 572)
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={includeGrade12 ? 9 : 8}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    לא נמצאו מוסדות התואמים את הסינון הנוכחי. נסו לאפס מסננים או לבחור יישוב אחר.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const q3 = p.byQ['35371'];
                  const q4 = p.byQ['35471'];
                  const q5 = p.byQ['35571'];
                  const isSaved = watchlistSet.has(p.schoolCode);
                  return (
                    <tr
                      key={p.schoolCode}
                      onClick={() => onSelectSchool(p)}
                      className="cursor-pointer transition-colors hover:bg-blue-50/40"
                    >
                      <td
                        className="px-3 py-3 text-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatchlist(p.schoolCode);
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
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{p.schoolName}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {p.schoolCode} · {p.city} · {p.district} · {p.sector} · {p.affiliation}
                        </div>
                      </td>
                    <td className="px-4 py-3 text-left font-mono-num text-slate-900">
                      {p.total11Examinees}
                    </td>
                    <td className="px-4 py-3">
                      {p.total11Examinees > 0 ? (
                        <div className="w-28 space-y-1">
                          <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              style={{ width: `${p.share371 * 100}%` }}
                              className="bg-amber-500"
                            />
                            <div
                              style={{ width: `${p.share471 * 100}%` }}
                              className="bg-blue-600"
                            />
                            <div
                              style={{ width: `${p.share571 * 100}%` }}
                              className="bg-emerald-600"
                            />
                          </div>
                          <div className="font-mono-num text-[10px] text-slate-500">
                            {formatPct(p.share371, 0)} / {formatPct(p.share471, 0)} / {formatPct(p.share571, 0)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-left font-mono-num font-semibold text-blue-700">
                      {p.total11HighAchievers371_471}
                    </td>
                    <td className="px-4 py-3 text-left font-mono-num">
                      {q3 ? (
                        <div>
                          <span className="font-semibold text-slate-900">
                            {q3.count85_100}/{q3.examinees}
                          </span>{' '}
                          <span className="text-[11px] text-emerald-700">
                            ({formatPct(q3.pct85_100, 0)})
                          </span>
                          <div className="text-[11px] text-slate-400">
                            ממוצע {formatNum(q3.examAvg)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-left font-mono-num">
                      {q4 ? (
                        <div>
                          <span className="font-semibold text-slate-900">
                            {q4.count85_100}/{q4.examinees}
                          </span>{' '}
                          <span className="text-[11px] text-emerald-700">
                            ({formatPct(q4.pct85_100, 0)})
                          </span>
                          <div className="text-[11px] text-slate-400">
                            ממוצע {formatNum(q4.examAvg)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-left font-mono-num">
                      {q5 ? (
                        <div>
                          <span className="font-semibold text-slate-900">
                            {q5.count85_100}/{q5.examinees}
                          </span>{' '}
                          <span className="text-[11px] text-emerald-700">
                            ({formatPct(q5.pct85_100, 0)})
                          </span>
                          <div className="text-[11px] text-slate-400">
                            ממוצע {formatNum(q5.examAvg)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    {includeGrade12 && (
                      <td className="px-4 py-3 text-left font-mono-num text-[11px] text-slate-600 border-r border-slate-200">
                        <div>372: {p.byQ['35372'] ? `${p.byQ['35372'].count85_100}/${p.byQ['35372'].examinees}` : '—'}</div>
                        <div>472: {p.byQ['35472'] ? `${p.byQ['35472'].count85_100}/${p.byQ['35472'].examinees}` : '—'}</div>
                        <div>572: {p.byQ['35572'] ? `${p.byQ['35572'].count85_100}/${p.byQ['35572'].examinees}` : '—'}</div>
                      </td>
                    )}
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
