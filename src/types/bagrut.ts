export type QuestionnaireCode =
  | '35371'
  | '35372'
  | '35471'
  | '35472'
  | '35571'
  | '35572';

export type AuthorityKey = 'manhi' | 'jerusalem_district';

export interface BagrutRecord {
  questionnaire: QuestionnaireCode;
  schoolCode: string;
  schoolName: string;
  city: string;
  district: string; // 'העיר ירושלים' or 'ירושלים'
  authority: AuthorityKey;
  examinees: number;
  examineesShare: number | null;
  multiYearExamineesAvg: number | null;
  examAvg: number | null;
  multiYearExamAvg: number | null;
  examMedian: number | null;
  examStd: number | null;
  pct0_40: number;
  pct0_54: number;
  pct55_84: number;
  pct85_100: number;
  count85_100: number;
  annualCount: number | null;
  annualAvg: number | null;
  multiYearAnnualAvg: number | null;
  examAnnualDiff: number | null;
  correlation: number | null;
  sector: string; // 'יהודי' | 'ערבי'
  affiliation: string; // 'ממלכתי' | 'ממלכתי-דתי'
  supervision: string; // 'רשמי' | 'מוכר שאינו רשמי' | 'לא מוכר'
  cluster: number | null;
}

export interface SchoolProfile {
  schoolCode: string;
  schoolName: string;
  city: string;
  district: string;
  authority: AuthorityKey;
  sector: string;
  affiliation: string;
  supervision: string;
  cluster: number | null;
  byQ: Partial<Record<QuestionnaireCode, BagrutRecord>>;
  total11Examinees: number;
  total12Examinees: number;
  total11HighAchievers371_471: number;
  share371: number;
  share471: number;
  share571: number;
  upgrade3to4Signal: 'high' | 'medium' | 'none';
  upgrade4to5Signal: 'high' | 'medium' | 'none';
}

export interface QuestionnaireSummary {
  questionnaire: QuestionnaireCode;
  shortCode: string;
  units: 3 | 4 | 5;
  gradeLevel: 'יא' | 'יב';
  schoolCount: number;
  totalExaminees: number;
  total85_100: number;
  pct85_100: number;
  pct55_84: number;
  pct41_54: number;
  pct0_40: number;
  pct0_54: number;
  weightedExamAvg: number | null;
  weightedMultiYearExamAvg: number | null;
  weightedAnnualAvg: number | null;
  weightedGap: number | null;
}

export interface SectorBreakdown {
  label: string;
  schools371: number;
  examinees371: number;
  count85_371: number;
  pct85_371: number;
  examinees471: number;
  count85_471: number;
  pct85_471: number;
  examinees571: number;
  count85_571: number;
  pct85_571: number;
}

export interface AuthoritySummary {
  authority: AuthorityKey;
  label: string;
  districtValue: string;
  totalUniqueSchools: number;
  total11Examinees: number;
  total11_85_100: number;
  byQ: Record<QuestionnaireCode, QuestionnaireSummary>;
  bySector: SectorBreakdown[];
  byAffiliation: SectorBreakdown[];
  highPotential371Schools: number;
  highPotential471Schools: number;
}

export type ActiveTab =
  | 'overview'
  | 'q371'
  | 'q471'
  | 'consolidated'
  | 'reports';
