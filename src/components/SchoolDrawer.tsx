import React from 'react';
import { QuestionnaireCode, SchoolProfile } from '../types/bagrut';
import {
  ALL_QUESTIONNAIRES,
  formatNum,
  formatPct,
  formatSigned,
  getAuthorityLabel,
  QUESTIONNAIRE_META,
} from '../utils/analytics';
import { X } from 'lucide-react';

interface SchoolDrawerProps {
  profile: SchoolProfile | null;
  onClose: () => void;
}

export const SchoolDrawer: React.FC<SchoolDrawerProps> = ({ profile, onClose }) => {
  if (!profile) return null;

  const q371 = profile.byQ['35371'];
  const q471 = profile.byQ['35471'];
  const q571 = profile.byQ['35571'];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`תיק מוסד ${profile.schoolName}`}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <div className="text-xs font-medium text-slate-500">
              סמל מוסד <span className="font-mono-num">{profile.schoolCode}</span> · {getAuthorityLabel(profile.authority)} · מחוז במקור: {profile.district}
            </div>
            <h2 className="font-display mt-1 text-xl font-bold text-slate-900">
              {profile.schoolName}
            </h2>
            <div className="mt-1 text-xs text-slate-600">
              יישוב: {profile.city} · לאום: {profile.sector} · זיקה: {profile.affiliation} · פיקוח: {profile.supervision}
              {profile.cluster !== null ? ` · אשכול ${profile.cluster}` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירת תיק מוסד"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 p-6">
          {/* Pedagogical Upgrade Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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

          {/* All 6 Questionnaires Table */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              פירוט מלא לפי שאלונים (י״א ו-י״ב)
            </h3>
            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2.5 font-medium">שאלון</th>
                    <th className="px-3 py-2.5 text-left font-medium">נבחנים</th>
                    <th className="px-3 py-2.5 text-left font-medium">מצטיינים 85+</th>
                    <th className="px-3 py-2.5 text-left font-medium">ממוצע בחינה</th>
                    <th className="px-3 py-2.5 text-left font-medium">רב-שנתי</th>
                    <th className="px-3 py-2.5 text-left font-medium">שנתי (פער)</th>
                    <th className="px-3 py-2.5 font-medium">התפלגות (0-54 / 55-84 / 85-100)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono-num">
                  {ALL_QUESTIONNAIRES.map((q: QuestionnaireCode) => {
                    const r = profile.byQ[q];
                    const meta = QUESTIONNAIRE_META[q];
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
                          {formatNum(r.examAvg)}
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
                          <div className="flex h-2 w-32 overflow-hidden rounded-xs bg-slate-100">
                            <div
                              style={{ width: `${r.pct85_100 * 100}%` }}
                              className="bg-emerald-600"
                              title={`85-100%: ${formatPct(r.pct85_100)}`}
                            />
                            <div
                              style={{ width: `${r.pct55_84 * 100}%` }}
                              className="bg-sky-500"
                              title={`55-84%: ${formatPct(r.pct55_84)}`}
                            />
                            <div
                              style={{ width: `${r.pct0_54 * 100}%` }}
                              className="bg-amber-500"
                              title={`0-54%: ${formatPct(r.pct0_54)}`}
                            />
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
