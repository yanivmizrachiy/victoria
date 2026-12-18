import React, { useEffect, useState } from 'react';
import {
  AuthoritySummary,
  QuestionnaireCode,
  SchoolProfile,
} from '../types/bagrut';
import {
  ALL_QUESTIONNAIRES,
  formatNum,
  formatPct,
  formatSigned,
  getAuthorityLabel,
  QUESTIONNAIRE_META,
} from '../utils/analytics';
import { Bookmark, Check, Copy, X } from 'lucide-react';

interface SchoolDrawerProps {
  profile: SchoolProfile | null;
  authoritySummary: AuthoritySummary;
  isWatchlisted: boolean;
  onToggleWatchlist: (schoolCode: string) => void;
  onClose: () => void;
}

export const SchoolDrawer: React.FC<SchoolDrawerProps> = ({
  profile,
  authoritySummary,
  isWatchlisted,
  onToggleWatchlist,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setCopied(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profile, onClose]);

  if (!profile) return null;

  const q371 = profile.byQ['35371'];
  const q471 = profile.byQ['35471'];
  const q571 = profile.byQ['35571'];

  const handleCopySummary = async () => {
    const lines = [
      `${profile.schoolName} (סמל ${profile.schoolCode}) — ${profile.city} · ${getAuthorityLabel(profile.authority)}`,
      `לאום: ${profile.sector} · זיקה: ${profile.affiliation} · פיקוח: ${profile.supervision}`,
      `נבחני י"א: ${profile.total11Examinees} (371: ${q371?.examinees ?? 0}, 471: ${q471?.examinees ?? 0}, 571: ${q571?.examinees ?? 0})`,
      q371
        ? `• שאלון 371 (3 יח"ל): ${q371.count85_100} מצטיינים 85+ (${formatPct(q371.pct85_100)} מתוך ${q371.examinees}), ממוצע בחינה ${formatNum(q371.examAvg)}`
        : `• שאלון 371: אין נבחנים`,
      q471
        ? `• שאלון 471 (4 יח"ל): ${q471.count85_100} מצטיינים 85+ (${formatPct(q471.pct85_100)} מתוך ${q471.examinees}), ממוצע בחינה ${formatNum(q471.examAvg)}`
        : `• שאלון 471: אין נבחנים`,
      q571
        ? `• שאלון 571 (5 יח"ל): ${q571.count85_100} מצטיינים 85+ (${formatPct(q571.pct85_100)} מתוך ${q571.examinees}), ממוצע בחינה ${formatNum(q571.examAvg)}`
        : `• שאלון 571: אין נבחנים`,
    ];
    const text = lines.join('\n');
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`תיק מוסד ${profile.schoolName}`}
    >
      <div
        className="flex h-dvh w-full max-w-3xl flex-col overflow-y-auto bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-slate-200 bg-white/95 px-4 py-4 backdrop-blur-xs sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-5">
          <div>
            <div className="text-xs font-medium text-slate-500">
              סמל מוסד <span className="font-mono-num">{profile.schoolCode}</span> · {getAuthorityLabel(profile.authority)} · מחוז במקור: {profile.district}
            </div>
            <h2 className="font-display mt-1 text-lg font-bold text-slate-900 sm:text-xl">
              {profile.schoolName}
            </h2>
            <div className="mt-1 text-xs text-slate-600">
              יישוב: {profile.city} · לאום: {profile.sector} · זיקה: {profile.affiliation} · פיקוח: {profile.supervision}
              {profile.cluster !== null ? ` · אשכול ${profile.cluster}` : ''}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleWatchlist(profile.schoolCode)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isWatchlisted
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" fill={isWatchlisted ? 'currentColor' : 'none'} />
              <span>{isWatchlisted ? 'במעקב' : 'שמור למעקב'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="text-emerald-700">הועתק</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>העתק סיכום</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="סגירת תיק מוסד"
              className="min-h-10 min-w-10 mr-auto flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer sm:mr-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 p-4 sm:p-6">
          {/* Pedagogical Upgrade Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="rounded-lg border border-slate-200 p-4">
              <div className="text-[11px] font-medium text-slate-500">סה״כ נבחני י״א</div>
              <div className="font-mono-num mt-1 text-2xl font-semibold text-slate-900">
                {profile.total11Examinees}
              </div>
              <div className="mt-1 font-mono-num text-[11px] text-slate-500">
                3 יח״ל: {formatPct(profile.share371, 0)} · 4: {formatPct(profile.share471, 0)} · 5: {formatPct(profile.share571, 0)}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <div className="text-[11px] font-medium text-slate-500">מצטייני 371 (פוטנציאל ל-4)</div>
              <div className="font-mono-num mt-1 text-2xl font-semibold text-blue-700">
                {q371 ? q371.count85_100 : '—'}
              </div>
              <div className="mt-1 font-mono-num text-[11px] text-slate-500">
                {q371 ? `${formatPct(q371.pct85_100)} מתוך ${q371.examinees} נבחנים` : 'אין נבחנים ב-371'}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <div className="text-[11px] font-medium text-slate-500">מצטייני 471 (פוטנציאל ל-5)</div>
              <div className="font-mono-num mt-1 text-2xl font-semibold text-teal-700">
                {q471 ? q471.count85_100 : '—'}
              </div>
              <div className="mt-1 font-mono-num text-[11px] text-slate-500">
                {q471 ? `${formatPct(q471.pct85_100)} מתוך ${q471.examinees} נבחנים` : 'אין נבחנים ב-471'}
              </div>
            </div>
          </div>

          {/* All 6 Questionnaires Breakdown */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              פירוט מלא לפי שאלונים והשוואה לממוצע הרשות ({getAuthorityLabel(profile.authority)})
            </h3>

            {/* Mobile Cards */}
            <div className="mt-3 space-y-2.5 sm:hidden">
              {ALL_QUESTIONNAIRES.map((q: QuestionnaireCode) => {
                const r = profile.byQ[q];
                const meta = QUESTIONNAIRE_META[q];
                const authAvg = authoritySummary.byQ[q].weightedExamAvg;
                if (!r) {
                  return (
                    <div
                      key={q}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs text-slate-400"
                    >
                      <span>{meta.shortCode} ({meta.units} יח״ל · {meta.gradeLevel})</span>
                      <span>אין נבחנים</span>
                    </div>
                  );
                }
                const vsAuth = r.examAvg !== null && authAvg !== null ? r.examAvg - authAvg : null;
                const cnt55 = Math.round(r.examinees * r.pct55_84);
                const cnt0_54 = Math.round(r.examinees * r.pct0_54);

                return (
                  <div key={q} className="rounded-lg border border-slate-200 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {meta.shortCode} <span className="font-normal text-slate-500">({meta.units} יח״ל · {meta.gradeLevel})</span>
                      </span>
                      <span className="font-mono-num text-slate-700">{r.examinees} נבחנים</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 font-mono-num">
                      <div>
                        <div className="font-sans text-[11px] text-slate-500">מצטיינים 85+</div>
                        <div className="font-semibold text-emerald-700">
                          {r.count85_100} ({formatPct(r.pct85_100, 0)})
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[11px] text-slate-500">ממוצע בחינה</div>
                        <div className="font-semibold text-slate-900">{formatNum(r.examAvg)}</div>
                        {vsAuth !== null && (
                          <div className={`text-[10px] ${vsAuth >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                            {formatSigned(vsAuth)} מול רשות
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="font-sans text-[11px] text-slate-500">שנתי (פער)</div>
                        <div className="text-slate-800">{formatNum(r.annualAvg)}</div>
                        <div className="text-[10px] text-slate-400">({formatSigned(r.examAnnualDiff)})</div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex h-2 w-full overflow-hidden rounded-xs bg-slate-100">
                        <div style={{ width: `${r.pct85_100 * 100}%` }} className="bg-emerald-600" />
                        <div style={{ width: `${r.pct55_84 * 100}%` }} className="bg-sky-500" />
                        <div style={{ width: `${r.pct0_54 * 100}%` }} className="bg-amber-500" />
                      </div>
                      <div className="flex justify-between font-mono-num text-[10px] text-slate-500">
                        <span>התפלגות תלמידים: {r.count85_100} / {cnt55} / {cnt0_54}</span>
                        <span>רב-שנתי {formatNum(r.multiYearExamAvg)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="mt-3 hidden overflow-x-auto rounded-lg border border-slate-200 sm:block">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2.5 font-medium">שאלון</th>
                    <th className="px-3 py-2.5 text-left font-medium">נבחנים</th>
                    <th className="px-3 py-2.5 text-left font-medium">מצטיינים 85+</th>
                    <th className="px-3 py-2.5 text-left font-medium">ממוצע בחינה (מול רשות)</th>
                    <th className="px-3 py-2.5 text-left font-medium">רב-שנתי</th>
                    <th className="px-3 py-2.5 text-left font-medium">שנתי (פער)</th>
                    <th className="px-3 py-2.5 font-medium">התפלגות (תלמידים)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono-num">
                  {ALL_QUESTIONNAIRES.map((q: QuestionnaireCode) => {
                    const r = profile.byQ[q];
                    const meta = QUESTIONNAIRE_META[q];
                    const authAvg = authoritySummary.byQ[q].weightedExamAvg;
                    if (!r) {
                      return (
                        <tr key={q} className="text-slate-400">
                          <td className="px-3 py-2.5 font-sans">
                            {meta.shortCode} ({meta.units} יח״ל · {meta.gradeLevel})
                          </td>
                          <td colSpan={6} className="px-3 py-2.5 text-center font-sans">
                            אין נבחנים בשאלון זה
                          </td>
                        </tr>
                      );
                    }
                    const vsAuth =
                      r.examAvg !== null && authAvg !== null ? r.examAvg - authAvg : null;
                    const cnt55 = Math.round(r.examinees * r.pct55_84);
                    const cnt0_54 = Math.round(r.examinees * r.pct0_54);

                    return (
                      <tr key={q}>
                        <td className="px-3 py-2.5 font-sans font-medium text-slate-900">
                          {meta.shortCode}{' '}
                          <span className="text-slate-500 font-normal">
                            ({meta.units} יח״ל · {meta.gradeLevel})
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-left text-slate-900">{r.examinees}</td>
                        <td className="px-3 py-2.5 text-left font-semibold text-emerald-700">
                          {r.count85_100} ({formatPct(r.pct85_100, 0)})
                        </td>
                        <td className="px-3 py-2.5 text-left text-slate-900">
                          <div>{formatNum(r.examAvg)}</div>
                          {vsAuth !== null && (
                            <div
                              className={`text-[10px] ${
                                vsAuth >= 0 ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {formatSigned(vsAuth)} מול הרשות
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-left text-slate-500">
                          {formatNum(r.multiYearExamAvg)}
                        </td>
                        <td className="px-3 py-2.5 text-left">
                          {formatNum(r.annualAvg)}{' '}
                          <span
                            className={
                              r.examAnnualDiff !== null && r.examAnnualDiff < -15
                                ? 'text-rose-700'
                                : 'text-slate-400'
                            }
                          >
                            ({formatSigned(r.examAnnualDiff)})
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="w-32 space-y-1">
                            <div className="flex h-2 w-full overflow-hidden rounded-xs bg-slate-100">
                              <div
                                style={{ width: `${r.pct85_100 * 100}%` }}
                                className="bg-emerald-600"
                                title={`85-100%: ${r.count85_100} תלמידים (${formatPct(r.pct85_100)})`}
                              />
                              <div
                                style={{ width: `${r.pct55_84 * 100}%` }}
                                className="bg-sky-500"
                                title={`55-84%: ${cnt55} תלמידים (${formatPct(r.pct55_84)})`}
                              />
                              <div
                                style={{ width: `${r.pct0_54 * 100}%` }}
                                className="bg-amber-500"
                                title={`0-54%: ${cnt0_54} תלמידים (${formatPct(r.pct0_54)})`}
                              />
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {r.count85_100} / {cnt55} / {cnt0_54}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Diagnostic Notes */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 space-y-2">
            <div className="font-semibold text-slate-900">תמצית פדגוגית למוסד:</div>
            {q371 && q371.count85_100 >= 10 ? (
              <p>
                בשכבת י״א 3 יח״ל (371) ישנם <strong className="font-mono-num">{q371.count85_100}</strong> מצטיינים
                ({formatPct(q371.pct85_100)} מתוך {q371.examinees} נבחנים), לעומת{' '}
                <strong className="font-mono-num">{q471?.examinees ?? 0}</strong> נבחנים בשאלון 471 (4 יח״ל).
              </p>
            ) : (
              <p>בשכבת י״א 3 יח״ל (371): {q371 ? `${q371.count85_100} מצטיינים מתוך ${q371.examinees}.` : 'לא נבחנו.'}</p>
            )}
            {q471 && q471.count85_100 >= 10 ? (
              <p>
                בשכבת י״א 4 יח״ל (471) ישנם <strong className="font-mono-num">{q471.count85_100}</strong> מצטיינים
                ({formatPct(q471.pct85_100)} מתוך {q471.examinees} נבחנים), לעומת{' '}
                <strong className="font-mono-num">{q571?.examinees ?? 0}</strong> נבחנים בשאלון 571 (5 יח״ל).
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
