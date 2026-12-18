import {
  AuthorityKey,
  AuthoritySummary,
  BagrutRecord,
  QuestionnaireCode,
  QuestionnaireSummary,
  SchoolProfile,
  SectorBreakdown,
} from '../types/bagrut';

export const QUESTIONNAIRE_META: Record<
  QuestionnaireCode,
  { shortCode: string; label: string; units: 3 | 4 | 5; gradeLevel: 'יא' | 'יב' }
> = {
  '35371': { shortCode: '371', label: 'שאלון 35371 (3 יח"ל · י"א)', units: 3, gradeLevel: 'יא' },
  '35372': { shortCode: '372', label: 'שאלון 35372 (3 יח"ל · י"ב)', units: 3, gradeLevel: 'יב' },
  '35471': { shortCode: '471', label: 'שאלון 35471 (4 יח"ל · י"א)', units: 4, gradeLevel: 'יא' },
  '35472': { shortCode: '472', label: 'שאלון 35472 (4 יח"ל · י"ב)', units: 4, gradeLevel: 'יב' },
  '35571': { shortCode: '571', label: 'שאלון 35571 (5 יח"ל · י"א)', units: 5, gradeLevel: 'יא' },
  '35572': { shortCode: '572', label: 'שאלון 35572 (5 יח"ל · י"ב)', units: 5, gradeLevel: 'יב' },
};

export const ALL_QUESTIONNAIRES: QuestionnaireCode[] = [
  '35371',
  '35471',
  '35571',
  '35372',
  '35472',
  '35572',
];

export const GRADE_11_QUESTIONNAIRES: QuestionnaireCode[] = [
  '35371',
  '35471',
  '35571',
];

// Extracted from embedded charts in "תמונה מחוזית" sheet of the 6 source Excel files
export const FIRST_TIME_EXAM_STATUS: Record<
  AuthorityKey,
  Record<QuestionnaireCode, { firstTimePct: number; repeatPct: number }>
> = {
  manhi: {
    '35371': { firstTimePct: 86, repeatPct: 14 },
    '35471': { firstTimePct: 91, repeatPct: 9 },
    '35571': { firstTimePct: 87, repeatPct: 13 },
    '35372': { firstTimePct: 88, repeatPct: 12 },
    '35472': { firstTimePct: 95, repeatPct: 5 },
    '35572': { firstTimePct: 95, repeatPct: 5 },
  },
  jerusalem_district: {
    '35371': { firstTimePct: 99, repeatPct: 1 },
    '35471': { firstTimePct: 95, repeatPct: 5 },
    '35571': { firstTimePct: 84, repeatPct: 16 },
    '35372': { firstTimePct: 97, repeatPct: 3 },
    '35472': { firstTimePct: 97, repeatPct: 3 },
    '35572': { firstTimePct: 96, repeatPct: 4 },
  },
};

export function getAuthorityLabel(authority: AuthorityKey): string {
  return authority === 'manhi'
    ? 'מנח"י (העיר ירושלים)'
    : 'מחוז ירושלים';
}

export function getDistrictRawValue(authority: AuthorityKey): string {
  return authority === 'manhi' ? 'העיר ירושלים' : 'ירושלים';
}

export function formatPct(ratio: number | null | undefined, digits = 1): string {
  if (ratio === null || ratio === undefined || Number.isNaN(ratio)) return '—';
  return `${(ratio * 100).toFixed(digits)}%`;
}

export function formatNum(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return val.toFixed(digits);
}

export function formatSigned(val: number | null | undefined, digits = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(digits)}`;
}

export function buildSchoolProfiles(
  records: BagrutRecord[],
  authority?: AuthorityKey
): SchoolProfile[] {
  const filtered = authority
    ? records.filter((r) => r.authority === authority)
    : records;

  const map = new Map<string, SchoolProfile>();

  for (const r of filtered) {
    const key = `${r.authority}::${r.schoolCode}`;
    let profile = map.get(key);
    if (!profile) {
      profile = {
        schoolCode: r.schoolCode,
        schoolName: r.schoolName,
        city: r.city,
        district: r.district,
        authority: r.authority,
        sector: r.sector,
        affiliation: r.affiliation,
        supervision: r.supervision,
        cluster: r.cluster,
        byQ: {},
        total11Examinees: 0,
        total12Examinees: 0,
        total11HighAchievers371_471: 0,
        share371: 0,
        share471: 0,
        share571: 0,
        upgrade3to4Signal: 'none',
        upgrade4to5Signal: 'none',
      };
      map.set(key, profile);
    }
    profile.byQ[r.questionnaire] = r;
  }

  for (const p of map.values()) {
    const q371 = p.byQ['35371'];
    const q471 = p.byQ['35471'];
    const q571 = p.byQ['35571'];
    const q372 = p.byQ['35372'];
    const q472 = p.byQ['35472'];
    const q572 = p.byQ['35572'];

    const n371 = q371?.examinees ?? 0;
    const n471 = q471?.examinees ?? 0;
    const n571 = q571?.examinees ?? 0;

    p.total11Examinees = n371 + n471 + n571;
    p.total12Examinees =
      (q372?.examinees ?? 0) + (q472?.examinees ?? 0) + (q572?.examinees ?? 0);
    p.total11HighAchievers371_471 =
      (q371?.count85_100 ?? 0) + (q471?.count85_100 ?? 0);

    if (p.total11Examinees > 0) {
      p.share371 = n371 / p.total11Examinees;
      p.share471 = n471 / p.total11Examinees;
      p.share571 = n571 / p.total11Examinees;
    }

    if (q371) {
      if (
        (q371.count85_100 >= 15 && q371.pct85_100 >= 0.5) ||
        (q371.count85_100 >= 8 && q371.pct85_100 >= 0.75)
      ) {
        p.upgrade3to4Signal = 'high';
      } else if (q371.count85_100 >= 5 && q371.pct85_100 >= 0.4) {
        p.upgrade3to4Signal = 'medium';
      }
    }

    if (q471) {
      if (
        (q471.count85_100 >= 15 && q471.pct85_100 >= 0.5) ||
        (q471.count85_100 >= 8 && q471.pct85_100 >= 0.7)
      ) {
        p.upgrade4to5Signal = 'high';
      } else if (q471.count85_100 >= 5 && q471.pct85_100 >= 0.4) {
        p.upgrade4to5Signal = 'medium';
      }
    }
  }

  return Array.from(map.values());
}

export function summarizeQuestionnaire(
  records: BagrutRecord[],
  q: QuestionnaireCode
): QuestionnaireSummary {
  const meta = QUESTIONNAIRE_META[q];
  const sub = records.filter((r) => r.questionnaire === q);

  let totalExaminees = 0;
  let total85 = 0;
  let total55_84 = 0;
  let total0_54 = 0;
  let total0_40 = 0;

  let examWeightedSum = 0;
  let examWeight = 0;
  let multiExamWeightedSum = 0;
  let multiExamWeight = 0;
  let annualWeightedSum = 0;
  let annualWeight = 0;
  let gapWeightedSum = 0;
  let gapWeight = 0;

  for (const r of sub) {
    const n = r.examinees;
    totalExaminees += n;
    total85 += r.count85_100;
    total55_84 += Math.round(n * r.pct55_84);
    total0_54 += Math.round(n * r.pct0_54);
    total0_40 += Math.round(n * r.pct0_40);

    if (r.examAvg !== null) {
      examWeightedSum += r.examAvg * n;
      examWeight += n;
    }
    if (r.multiYearExamAvg !== null) {
      multiExamWeightedSum += r.multiYearExamAvg * n;
      multiExamWeight += n;
    }
    if (r.annualAvg !== null) {
      const w = r.annualCount ?? n;
      annualWeightedSum += r.annualAvg * w;
      annualWeight += w;
    }
    if (r.examAnnualDiff !== null) {
      const w = r.annualCount ?? n;
      gapWeightedSum += r.examAnnualDiff * w;
      gapWeight += w;
    }
  }

  const denom = totalExaminees > 0 ? totalExaminees : 1;
  const pct85_100 = totalExaminees > 0 ? total85 / denom : 0;
  const pct55_84 = totalExaminees > 0 ? total55_84 / denom : 0;
  const pct0_54 = totalExaminees > 0 ? total0_54 / denom : 0;
  const pct0_40 = totalExaminees > 0 ? total0_40 / denom : 0;
  const pct41_54 = Math.max(0, pct0_54 - pct0_40);

  return {
    questionnaire: q,
    shortCode: meta.shortCode,
    units: meta.units,
    gradeLevel: meta.gradeLevel,
    schoolCount: sub.length,
    totalExaminees,
    total85_100: total85,
    pct85_100,
    pct55_84,
    pct41_54,
    pct0_40,
    pct0_54,
    weightedExamAvg: examWeight > 0 ? examWeightedSum / examWeight : null,
    weightedMultiYearExamAvg:
      multiExamWeight > 0 ? multiExamWeightedSum / multiExamWeight : null,
    weightedAnnualAvg: annualWeight > 0 ? annualWeightedSum / annualWeight : null,
    weightedGap: gapWeight > 0 ? gapWeightedSum / gapWeight : null,
  };
}

function buildBreakdown(
  profiles: SchoolProfile[],
  getter: (p: SchoolProfile) => string
): SectorBreakdown[] {
  const groups = new Map<string, SchoolProfile[]>();
  for (const p of profiles) {
    const key = getter(p) || 'לא מוגדר';
    const list = groups.get(key) ?? [];
    list.push(p);
    groups.set(key, list);
  }

  return Array.from(groups.entries()).map(([label, list]) => {
    let schools371 = 0;
    let examinees371 = 0;
    let count85_371 = 0;
    let examinees471 = 0;
    let count85_471 = 0;
    let examinees571 = 0;
    let count85_571 = 0;

    for (const p of list) {
      const q3 = p.byQ['35371'];
      if (q3) {
        schools371++;
        examinees371 += q3.examinees;
        count85_371 += q3.count85_100;
      }
      const q4 = p.byQ['35471'];
      if (q4) {
        examinees471 += q4.examinees;
        count85_471 += q4.count85_100;
      }
      const q5 = p.byQ['35571'];
      if (q5) {
        examinees571 += q5.examinees;
        count85_571 += q5.count85_100;
      }
    }

    return {
      label,
      schools371,
      examinees371,
      count85_371,
      pct85_371: examinees371 > 0 ? count85_371 / examinees371 : 0,
      examinees471,
      count85_471,
      pct85_471: examinees471 > 0 ? count85_471 / examinees471 : 0,
      examinees571,
      count85_571,
      pct85_571: examinees571 > 0 ? count85_571 / examinees571 : 0,
    };
  });
}

export function computeAuthoritySummary(
  records: BagrutRecord[],
  authority: AuthorityKey
): AuthoritySummary {
  const authRecords = records.filter((r) => r.authority === authority);
  const profiles = buildSchoolProfiles(authRecords, authority);

  const byQ = {} as Record<QuestionnaireCode, QuestionnaireSummary>;
  for (const q of ALL_QUESTIONNAIRES) {
    byQ[q] = summarizeQuestionnaire(authRecords, q);
  }

  const total11Examinees =
    byQ['35371'].totalExaminees +
    byQ['35471'].totalExaminees +
    byQ['35571'].totalExaminees;
  const total11_85_100 =
    byQ['35371'].total85_100 +
    byQ['35471'].total85_100 +
    byQ['35571'].total85_100;

  return {
    authority,
    label: getAuthorityLabel(authority),
    districtValue: getDistrictRawValue(authority),
    totalUniqueSchools: profiles.length,
    total11Examinees,
    total11_85_100,
    byQ,
    bySector: buildBreakdown(profiles, (p) => p.sector),
    byAffiliation: buildBreakdown(profiles, (p) => p.affiliation),
    highPotential371Schools: profiles.filter((p) => p.upgrade3to4Signal === 'high').length,
    highPotential471Schools: profiles.filter((p) => p.upgrade4to5Signal === 'high').length,
  };
}
