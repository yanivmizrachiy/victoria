import React from 'react';
import {
  AuthorityKey,
  AuthoritySummary,
  BagrutRecord,
  QuestionnaireCode,
} from '../types/bagrut';
import {
  buildSchoolProfiles,
  formatNum,
  formatPct,
} from '../utils/analytics';
import {
  exportAuthorityWorkbook,
  exportRowsToCsv,
  exportWatchlistWorkbook,
} from '../utils/excelService';
import { Bookmark, Download, FileSpreadsheet, Printer } from 'lucide-react';

interface ReportsHubViewProps {
  records: BagrutRecord[];
  manhiSummary: AuthoritySummary;
  districtSummary: AuthoritySummary;
  manhiWatchlist: string[];
  districtWatchlist: string[];
  onClearWatchlist: (authority: AuthorityKey) => void;
}

export const ReportsHubView: React.FC<ReportsHubViewProps> = ({
  records,
  manhiSummary,
  districtSummary,
  manhiWatchlist,
  districtWatchlist,
  onClearWatchlist,
}) => {
  const handleCsvExport = (
    authority: AuthorityKey,
    q: '35371' | '35471' | 'consolidated'
  ) => {
    const profiles = buildSchoolProfiles(records, authority);
    const slug = authority === 'manhi' ? 'מנחי_העיר_ירושלים' : 'מחוז_ירושלים';

    if (q === 'consolidated') {
      const rows = profiles
        .filter((p) => p.total11Examinees > 0)
        .sort((a, b) => b.total11HighAchievers371_471 - a.total11HighAchievers371_471)
        .map((p) => ({
          'סמל מוסד': p.schoolCode,
          'שם מוסד': p.schoolName,
          'יישוב': p.city,
          'מחוז': p.district,
          'לאום': p.sector,
          'זיקה': p.affiliation,
          'סה"כ נבחני י"א': p.total11Examinees,
          'מצטייני 371+471': p.total11HighAchievers371_471,
          '371 נבחנים': p.byQ['35371']?.examinees ?? 0,
          '371 מצטיינים (85+)': p.byQ['35371']?.count85_100 ?? 0,
          '371 % מצטיינים': p.byQ['35371'] ? Number((p.byQ['35371'].pct85_100 * 100).toFixed(1)) : '',
          '471 נבחנים': p.byQ['35471']?.examinees ?? 0,
          '471 מצטיינים (85+)': p.byQ['35471']?.count85_100 ?? 0,
          '471 % מצטיינים': p.byQ['35471'] ? Number((p.byQ['35471'].pct85_100 * 100).toFixed(1)) : '',
          '571 נבחנים': p.byQ['35571']?.examinees ?? 0,
          '571 מצטיינים (85+)': p.byQ['35571']?.count85_100 ?? 0,
          '571 % מצטיינים': p.byQ['35571'] ? Number((p.byQ['35571'].pct85_100 * 100).toFixed(1)) : '',
        }));
      exportRowsToCsv(rows, `דוח_משולב_יא_${slug}.csv`);
      return;
    }

    const qCode: QuestionnaireCode = q;
    const short = q === '35371' ? '371' : '471';
    const nextQ: QuestionnaireCode = q === '35371' ? '35471' : '35571';
    const nextShort = q === '35371' ? '471' : '571';

    const rows = profiles
      .filter((p) => p.byQ[qCode])
      .sort((a, b) => b.byQ[qCode]!.count85_100 - a.byQ[qCode]!.count85_100)
      .map((p) => {
        const r = p.byQ[qCode]!;
        return {
          'סמל מוסד': r.schoolCode,
          'שם מוסד': r.schoolName,
          'יישוב': r.city,
          'מחוז': r.district,
          'לאום': r.sector,
          'זיקה': r.affiliation,
          'פיקוח': r.supervision,
          [`נבחנים ${short}`]: r.examinees,
          'מצטיינים (85-100%)': r.count85_100,
          '% מצטיינים (85-100%)': Number((r.pct85_100 * 100).toFixed(1)),
          'ממוצע בחינה': r.examAvg !== null ? Number(r.examAvg.toFixed(1)) : '',
          'ממוצע שנתי': r.annualAvg !== null ? Number(r.annualAvg.toFixed(1)) : '',
          'הפרש בחינה-שנתי': r.examAnnualDiff !== null ? Number(r.examAnnualDiff.toFixed(1)) : '',
          [`נבחנים ${nextShort} (הקשר)`]: p.byQ[nextQ]?.examinees ?? 0,
        };
      });
    exportRowsToCsv(rows, `דוח_${short}_${slug}.csv`);
  };

  const renderAuthorityCard = (
    authority: AuthorityKey,
    summary: AuthoritySummary,
    title: string,
    subtitle: string,
    accentClass: string
  ) => {
    const q371 = summary.byQ['35371'];
    const q471 = summary.byQ['35471'];
    const q571 = summary.byQ['35571'];

    return (
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <div>
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                סינון מחוז בקובץ: &quot;{summary.districtValue}&quot;
              </p>
              <h2 className="font-display mt-1 text-xl font-bold text-slate-900">
                {title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{subtitle}</p>
            </div>
          </div>

          {/* Summary Metrics */}
          <div className="mt-5 grid grid-cols-1 gap-3 border-b border-slate-100 pb-5 font-mono-num sm:grid-cols-3 sm:gap-4">
            <div>
              <div className="font-sans text-[11px] text-slate-500">שאלון 371 (85+)</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {q371.total85_100.toLocaleString('he-IL')}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({formatPct(q371.pct85_100, 0)})
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                מתוך {q371.totalExaminees.toLocaleString('he-IL')} ({q371.schoolCount} מוסדות)
              </div>
            </div>

            <div>
              <div className="font-sans text-[11px] text-slate-500">שאלון 471 (85+)</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {q471.total85_100.toLocaleString('he-IL')}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({formatPct(q471.pct85_100, 0)})
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                מתוך {q471.totalExaminees.toLocaleString('he-IL')} ({q471.schoolCount} מוסדות)
              </div>
            </div>

            <div>
              <div className="font-sans text-[11px] text-slate-500">שאלון 571 (85+)</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {q571.total85_100.toLocaleString('he-IL')}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({formatPct(q571.pct85_100, 0)})
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                מתוך {q571.totalExaminees.toLocaleString('he-IL')} · ממוצע {formatNum(q571.weightedExamAvg)}
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-1.5 text-xs text-slate-600">
            <div className="font-medium text-slate-800">החוברת (.xlsx) כוללת 6 גיליונות נפרדים:</div>
            <p className="leading-relaxed text-slate-500">
              סיכום כללי · מצטייני 371 (כולל הקשר 471/571) · מצטייני 471 (כולל הקשר 571) · שאלון 571 · מבט מוסדי משולב י״א · שאלוני י״ב (372–572).
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={() => exportAuthorityWorkbook(records, authority)}
            className={`flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer ${accentClass}`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>הורד דוח אקסל מלא — {title} (.xlsx)</span>
          </button>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => handleCsvExport(authority, '35371')}
              className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV 371</span>
            </button>
            <button
              type="button"
              onClick={() => handleCsvExport(authority, '35471')}
              className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV 471</span>
            </button>
            <button
              type="button"
              onClick={() => handleCsvExport(authority, 'consolidated')}
              className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV משולב</span>
            </button>
          </div>

          {(() => {
            const list = authority === 'manhi' ? manhiWatchlist : districtWatchlist;
            const listSet = new Set(list);
            const selectedNames = list.length > 0
              ? buildSchoolProfiles(records, authority)
                  .filter((p) => listSet.has(p.schoolCode))
                  .map((p) => p.schoolName)
              : [];
            const previewNames = selectedNames.slice(0, 4).join(' · ');
            const remaining = Math.max(0, selectedNames.length - 4);
            return (
              <div className="space-y-1.5">
                <button
                  type="button"
                  disabled={list.length === 0}
                  onClick={() => exportWatchlistWorkbook(records, authority, list)}
                  className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition-colors ${
                    list.length > 0
                      ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 cursor-pointer'
                      : 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>
                    {list.length > 0
                      ? `הורד רשימת מוסדות נבחרים למעקב (${list.length} מוסדות · .xlsx)`
                      : 'אין מוסדות מסומנים למעקב ברשות זו (ניתן לסמן בטבלאות)'}
                  </span>
                </button>
                {list.length > 0 && (
                  <div className="flex items-center justify-between gap-3 px-1 text-[11px] text-slate-500">
                    <span className="truncate">
                      {previewNames}
                      {remaining > 0 ? ` (+${remaining} נוספים)` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onClearWatchlist(authority)}
                      className="shrink-0 font-medium text-rose-700 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      נקה רשימה
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            הפרדה מלאה בין רשויות · מוכן להפצה ולהדפסה
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            מרכז דוחות נפרדים — מנח״י ומחוז ירושלים
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            כל קובץ מיוצא בנפרד וללא איחוד בין העיר ירושלים למחוז ירושלים, כך שניתן להעביר דוח נקי לכל גורם.{' '}
            <a
              href="https://drive.google.com/drive/folders/1iucanmLBX-bmp7h0FDM5rFUBtNyspRh3?usp=sharing"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline"
            >
              פתיחת תיקיית קבצי המקור ב-Google Drive
            </a>
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer sm:w-auto"
        >
          <Printer className="h-4 w-4" />
          <span>הדפסה / שמירה כ-PDF</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {renderAuthorityCard(
          'manhi',
          manhiSummary,
          'מנח״י — העיר ירושלים',
          'כולל את כלל המוסדות המשויכים ל"העיר ירושלים" בחינוך היהודי והערבי.',
          'bg-blue-700 hover:bg-blue-800'
        )}
        {renderAuthorityCard(
          'jerusalem_district',
          districtSummary,
          'מחוז ירושלים',
          'כולל את כלל מוסדות מחוז ירושלים (מודיעין, מעלה אדומים, מבשרת ציון, בית שמש, מטה יהודה, בנימין וגוש עציון).',
          'bg-teal-700 hover:bg-teal-800'
        )}
      </div>
    </div>
  );
};
