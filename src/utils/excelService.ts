import * as XLSX from 'xlsx';
import {
  AuthorityKey,
  BagrutRecord,
  QuestionnaireCode,
} from '../types/bagrut';
import {
  ALL_QUESTIONNAIRES,
  buildSchoolProfiles,
  computeAuthoritySummary,
  getAuthorityLabel,
  QUESTIONNAIRE_META,
} from './analytics';

function detectQuestionnaireFromText(text: string): QuestionnaireCode | null {
  const match = text.match(/35(371|372|471|472|571|572)/);
  if (match) {
    return `35${match[1]}` as QuestionnaireCode;
  }
  const shortMatch = text.match(/\b(371|372|471|472|571|572)\b/);
  if (shortMatch) {
    return `35${shortMatch[1]}` as QuestionnaireCode;
  }
  return null;
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  return Number.isFinite(n) ? n : null;
}

export async function parseUploadedExcelFiles(
  fileList: FileList
): Promise<{ records: BagrutRecord[]; filesProcessed: number; warnings: string[] }> {
  const records: BagrutRecord[] = [];
  const warnings: string[] = [];
  let filesProcessed = 0;

  for (const file of Array.from(fileList)) {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });

    let detectedQ: QuestionnaireCode | null = detectQuestionnaireFromText(file.name);

    // Fallback: scan footer metadata rows for Semel_Shelon
    if (!detectedQ) {
      for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
          defval: '',
        });
        for (const row of rows) {
          const firstVal = String(Object.values(row)[0] ?? '');
          if (firstVal.includes('Semel_Shelon') || firstVal.includes('מסננים שהוחלו')) {
            detectedQ = detectQuestionnaireFromText(firstVal);
            if (detectedQ) break;
          }
        }
        if (detectedQ) break;
      }
    }

    if (!detectedQ) {
      warnings.push(`לא ניתן לזהות מספר שאלון בקובץ "${file.name}". יש לוודא ששם הקובץ מכיל 35371/35372/35471/35472/35571/35572.`);
      continue;
    }

    let fileRowCount = 0;
    for (const sheetName of wb.SheetNames) {
      if (sheetName.includes('תמונה מחוזית')) continue;
      const ws = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
        defval: '',
      });

      for (const row of rows) {
        const district = String(row['מחוז'] ?? '').trim();
        if (!district) continue;
        const schoolName = String(row['מוסד'] ?? '').trim();
        if (!schoolName) continue;

        const rawCode = toNum(row['סמל מוסד']);
        const schoolCode =
          rawCode !== null ? String(Math.round(rawCode)) : String(row['סמל מוסד'] ?? '').trim();

        const examinees = Math.round(toNum(row["מס' הנבחנים"]) ?? 0);
        const pct85_100 = toNum(row['85-100%  (ציון בחינה)'] ?? row['85-100% (ציון בחינה)']) ?? 0;
        const pct55_84 = toNum(row['55-84%  (ציון בחינה)'] ?? row['55-84% (ציון בחינה)']) ?? 0;
        const pct0_54 = toNum(row['0-54% (ציון בחינה)']) ?? 0;
        const pct0_40 = toNum(row['0-40% (ציון בחינה)']) ?? 0;

        const authority: AuthorityKey =
          district === 'העיר ירושלים' ? 'manhi' : 'jerusalem_district';

        records.push({
          questionnaire: detectedQ,
          schoolCode,
          schoolName,
          city: String(row['יישוב'] ?? '').trim(),
          district,
          authority,
          examinees,
          examineesShare: toNum(row['אחוז הנבחנים']),
          multiYearExamineesAvg: toNum(row["ממוצע רב שנתי מס' נבחנים"]),
          examAvg: toNum(row['ממוצע ציון בחינה']),
          multiYearExamAvg: toNum(
            row['ממוצע ציון בחינה רב שנתי'] ?? row[' ממוצע ציון בחינה רב שנתי ']
          ),
          examMedian: toNum(row['חציון ציון בחינה']),
          examStd: toNum(row['סטיית תקן ציון בחינה']),
          pct0_40,
          pct0_54,
          pct55_84,
          pct85_100,
          count85_100: Math.round(examinees * pct85_100),
          annualCount: toNum(row['בעלי ציון שנתי']) !== null ? Math.round(toNum(row['בעלי ציון שנתי'])!) : null,
          annualAvg: toNum(row['ממוצע ציון שנתי']),
          multiYearAnnualAvg: toNum(
            row['ממוצע ציון שנתי רב שנתי'] ?? row['ממוצע ציון שנתי רב שנתי ']
          ),
          examAnnualDiff: toNum(row['הפרש בין ציון בחינה לציון שנתי']),
          correlation: toNum(row['קורלציה בין ציון בחינה לציון שנתי']),
          sector: String(row['לאום'] ?? sheetName).trim(),
          affiliation: String(row['זיקה'] ?? '').trim(),
          supervision: String(row['סוג פיקוח'] ?? '').trim(),
          cluster: toNum(row['אשכול']) !== null ? Math.round(toNum(row['אשכול'])!) : null,
        });
        fileRowCount++;
      }
    }

    if (fileRowCount > 0) {
      filesProcessed++;
    } else {
      warnings.push(`בקובץ "${file.name}" לא נמצאו שורות מוסדות תקינות.`);
    }
  }

  return { records, filesProcessed, warnings };
}

function roundOrBlank(val: number | null | undefined, digits = 1): number | string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  return Number(val.toFixed(digits));
}

function pctOrBlank(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  return `${(val * 100).toFixed(1)}%`;
}

export function exportAuthorityWorkbook(
  allRecords: BagrutRecord[],
  authority: AuthorityKey
): void {
  const authRecords = allRecords.filter((r) => r.authority === authority);
  const summary = computeAuthoritySummary(allRecords, authority);
  const profiles = buildSchoolProfiles(authRecords, authority);

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  // Sheet 1: Executive Summary
  const summaryRows = ALL_QUESTIONNAIRES.map((q) => {
    const s = summary.byQ[q];
    return {
      'שאלון': q,
      'שם מקוצר': s.shortCode,
      'יח"ל': s.units,
      'שכבה': s.gradeLevel,
      'מוסדות': s.schoolCount,
      'סה"כ נבחנים': s.totalExaminees,
      'מצטיינים (85-100%)': s.total85_100,
      'אחוז מצטיינים (85-100%)': pctOrBlank(s.pct85_100),
      'אחוז 55-84%': pctOrBlank(s.pct55_84),
      'אחוז 0-54%': pctOrBlank(s.pct0_54),
      'ממוצע בחינה משוקלל': roundOrBlank(s.weightedExamAvg),
      'ממוצע בחינה רב-שנתי': roundOrBlank(s.weightedMultiYearExamAvg),
      'ממוצע שנתי משוקלל': roundOrBlank(s.weightedAnnualAvg),
      'פער בחינה-שנתי': roundOrBlank(s.weightedGap),
    };
  });
  const formatSheet = (
    rows: Record<string, string | number | null | undefined>[]
  ): XLSX.WorkSheet => {
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!views'] = [{ rightToLeft: true }];
    if (rows.length > 0) {
      const keys = Object.keys(rows[0]);
      ws['!cols'] = keys.map((k) => {
        let maxLen = k.length;
        for (const row of rows) {
          const v = row[k];
          if (v !== null && v !== undefined) {
            maxLen = Math.max(maxLen, String(v).length);
          }
        }
        return { wch: Math.min(38, Math.max(10, maxLen + 3)) };
      });
    }
    return ws;
  };

  const wsSummary = formatSheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'סיכום כללי');

  // Helper to build Questionnaire Sheet with cross-references
  const buildQSheet = (q: QuestionnaireCode) => {
    const rows = profiles
      .filter((p) => p.byQ[q])
      .sort((a, b) => {
        const ra = a.byQ[q]!;
        const rb = b.byQ[q]!;
        return rb.count85_100 - ra.count85_100 || rb.pct85_100 - ra.pct85_100;
      })
      .map((p) => {
        const r = p.byQ[q]!;
        const base: Record<string, string | number> = {
          'סמל מוסד': r.schoolCode,
          'שם מוסד': r.schoolName,
          'יישוב': r.city,
          'מחוז (קובץ מקור)': r.district,
          'לאום': r.sector,
          'זיקה': r.affiliation,
          'פיקוח': r.supervision,
          'אשכול': r.cluster ?? '',
          "מס' נבחנים": r.examinees,
          'מספר מצטיינים (85-100%)': r.count85_100,
          'אחוז מצטיינים (85-100%)': roundOrBlank(r.pct85_100 * 100, 1),
          'ממוצע ציון בחינה': roundOrBlank(r.examAvg, 1),
          'חציון ציון בחינה': roundOrBlank(r.examMedian, 1),
          'ממוצע בחינה רב-שנתי': roundOrBlank(r.multiYearExamAvg, 1),
          'ממוצע ציון שנתי': roundOrBlank(r.annualAvg, 1),
          'הפרש בחינה-שנתי': roundOrBlank(r.examAnnualDiff, 1),
          'אחוז 55-84%': roundOrBlank(r.pct55_84 * 100, 1),
          'אחוז 0-54%': roundOrBlank(r.pct0_54 * 100, 1),
          'אחוז 0-40%': roundOrBlank(r.pct0_40 * 100, 1),
        };
        if (q === '35371') {
          base['נבחנים ב-471 (הקשר מוסדי)'] = p.byQ['35471']?.examinees ?? 0;
          base['נבחנים ב-571 (הקשר מוסדי)'] = p.byQ['35571']?.examinees ?? 0;
        } else if (q === '35471') {
          base['נבחנים ב-571 (הקשר מוסדי)'] = p.byQ['35571']?.examinees ?? 0;
          base['% מצטיינים ב-571'] = p.byQ['35571']
            ? roundOrBlank(p.byQ['35571'].pct85_100 * 100, 1)
            : '';
        }
        return base;
      });
    return formatSheet(rows);
  };

  XLSX.utils.book_append_sheet(wb, buildQSheet('35371'), 'מצטייני 371 (3 יחל יא)');
  XLSX.utils.book_append_sheet(wb, buildQSheet('35471'), 'מצטייני 471 (4 יחל יא)');
  XLSX.utils.book_append_sheet(wb, buildQSheet('35571'), 'שאלון 571 (5 יחל יא)');

  // Sheet 5: Consolidated 11th grade view
  const consolidatedRows = profiles
    .filter((p) => p.total11Examinees > 0)
    .sort((a, b) => b.total11HighAchievers371_471 - a.total11HighAchievers371_471)
    .map((p) => {
      const r3 = p.byQ['35371'];
      const r4 = p.byQ['35471'];
      const r5 = p.byQ['35571'];
      return {
        'סמל מוסד': p.schoolCode,
        'שם מוסד': p.schoolName,
        'יישוב': p.city,
        'מחוז': p.district,
        'לאום': p.sector,
        'זיקה': p.affiliation,
        'סה"כ נבחני י"א': p.total11Examinees,
        'מצטייני 371+471 (פוטנציאל עלייה)': p.total11HighAchievers371_471,
        '371 נבחנים': r3?.examinees ?? 0,
        '371 מצטיינים (85+)': r3?.count85_100 ?? 0,
        '371 % מצטיינים': r3 ? roundOrBlank(r3.pct85_100 * 100, 1) : '',
        '371 ממוצע בחינה': r3 ? roundOrBlank(r3.examAvg, 1) : '',
        '471 נבחנים': r4?.examinees ?? 0,
        '471 מצטיינים (85+)': r4?.count85_100 ?? 0,
        '471 % מצטיינים': r4 ? roundOrBlank(r4.pct85_100 * 100, 1) : '',
        '471 ממוצע בחינה': r4 ? roundOrBlank(r4.examAvg, 1) : '',
        '571 נבחנים': r5?.examinees ?? 0,
        '571 מצטיינים (85+)': r5?.count85_100 ?? 0,
        '571 % מצטיינים': r5 ? roundOrBlank(r5.pct85_100 * 100, 1) : '',
        '571 ממוצע בחינה': r5 ? roundOrBlank(r5.examAvg, 1) : '',
      };
    });
  XLSX.utils.book_append_sheet(
    wb,
    formatSheet(consolidatedRows),
    'מבט מוסדי משולב יא'
  );

  // Sheet 6: Grade 12 reference
  const g12Rows = authRecords
    .filter((r) => QUESTIONNAIRE_META[r.questionnaire].gradeLevel === 'יב')
    .sort((a, b) => a.questionnaire.localeCompare(b.questionnaire) || b.count85_100 - a.count85_100)
    .map((r) => ({
      'שאלון': r.questionnaire,
      'סמל מוסד': r.schoolCode,
      'שם מוסד': r.schoolName,
      'יישוב': r.city,
      'מחוז': r.district,
      'לאום': r.sector,
      'זיקה': r.affiliation,
      "מס' נבחנים": r.examinees,
      'מצטיינים (85-100%)': r.count85_100,
      'אחוז מצטיינים (%)': roundOrBlank(r.pct85_100 * 100, 1),
      'ממוצע בחינה': roundOrBlank(r.examAvg, 1),
      'ממוצע שנתי': roundOrBlank(r.annualAvg, 1),
      'הפרש בחינה-שנתי': roundOrBlank(r.examAnnualDiff, 1),
    }));
  XLSX.utils.book_append_sheet(
    wb,
    formatSheet(g12Rows),
    'שאלוני יב (372-472-572)'
  );

  const fileSlug = authority === 'manhi' ? 'מנחי_העיר_ירושלים' : 'מחוז_ירושלים';
  const fileName = `דוח_בגרות_מתמטיקה_2026_${fileSlug}.xlsx`;
  XLSX.writeFile(wb, fileName);
  void getAuthorityLabel(authority);
}

export function exportWatchlistWorkbook(
  allRecords: BagrutRecord[],
  authority: AuthorityKey,
  selectedSchoolCodes: string[]
): void {
  const codeSet = new Set(selectedSchoolCodes);
  const profiles = buildSchoolProfiles(allRecords, authority).filter((p) =>
    codeSet.has(p.schoolCode)
  );
  if (profiles.length === 0) return;

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const consolidatedRows = profiles
    .sort((a, b) => b.total11HighAchievers371_471 - a.total11HighAchievers371_471)
    .map((p) => {
      const r3 = p.byQ['35371'];
      const r4 = p.byQ['35471'];
      const r5 = p.byQ['35571'];
      return {
        'סמל מוסד': p.schoolCode,
        'שם מוסד': p.schoolName,
        'יישוב': p.city,
        'מחוז': p.district,
        'לאום': p.sector,
        'זיקה': p.affiliation,
        'סה"כ נבחני י"א': p.total11Examinees,
        'מצטייני 371+471 (פוטנציאל עלייה)': p.total11HighAchievers371_471,
        '371 נבחנים': r3?.examinees ?? 0,
        '371 מצטיינים (85+)': r3?.count85_100 ?? 0,
        '371 % מצטיינים': r3 ? roundOrBlank(r3.pct85_100 * 100, 1) : '',
        '371 ממוצע בחינה': r3 ? roundOrBlank(r3.examAvg, 1) : '',
        '471 נבחנים': r4?.examinees ?? 0,
        '471 מצטיינים (85+)': r4?.count85_100 ?? 0,
        '471 % מצטיינים': r4 ? roundOrBlank(r4.pct85_100 * 100, 1) : '',
        '471 ממוצע בחינה': r4 ? roundOrBlank(r4.examAvg, 1) : '',
        '571 נבחנים': r5?.examinees ?? 0,
        '571 מצטיינים (85+)': r5?.count85_100 ?? 0,
        '571 % מצטיינים': r5 ? roundOrBlank(r5.pct85_100 * 100, 1) : '',
      };
    });

  const ws = XLSX.utils.json_to_sheet(consolidatedRows);
  ws['!views'] = [{ rightToLeft: true }];
  if (consolidatedRows.length > 0) {
    const keys = Object.keys(consolidatedRows[0]);
    ws['!cols'] = keys.map((k) => {
      let maxLen = k.length;
      for (const row of consolidatedRows) {
        const v = row[k as keyof typeof row];
        if (v !== null && v !== undefined) {
          maxLen = Math.max(maxLen, String(v).length);
        }
      }
      return { wch: Math.min(38, Math.max(10, maxLen + 3)) };
    });
  }

  XLSX.utils.book_append_sheet(wb, ws, 'מוסדות נבחרים למעקב');

  const fileSlug = authority === 'manhi' ? 'מנחי_העיר_ירושלים' : 'מחוז_ירושלים';
  XLSX.writeFile(wb, `מוסדות_למעקב_${fileSlug}_2026.xlsx`);
}

export function exportFilteredTableToXlsx(
  rows: Record<string, string | number | null | undefined>[],
  sheetName: string,
  filename: string
): void {
  if (rows.length === 0) return;
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!views'] = [{ rightToLeft: true }];
  const keys = Object.keys(rows[0]);
  ws['!cols'] = keys.map((k) => {
    let maxLen = k.length;
    for (const row of rows) {
      const v = row[k];
      if (v !== null && v !== undefined) {
        maxLen = Math.max(maxLen, String(v).length);
      }
    }
    return { wch: Math.min(38, Math.max(10, maxLen + 3)) };
  });
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
}

export function exportRowsToCsv(
  rows: Record<string, string | number | null | undefined>[],
  filename: string
): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: string | number | null | undefined) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvLines = [
    headers.map(escape).join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
