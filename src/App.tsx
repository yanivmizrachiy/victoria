import React, { useMemo, useState } from 'react';
import rawDataset from './data/bagrut2026.json';
import {
  ActiveTab,
  AuthorityKey,
  BagrutRecord,
  SchoolProfile,
} from './types/bagrut';
import { computeAuthoritySummary } from './utils/analytics';
import { exportAuthorityWorkbook } from './utils/excelService';
import { OverviewView } from './components/OverviewView';
import { QuestionnaireExplorer } from './components/QuestionnaireExplorer';
import { ConsolidatedSchoolView } from './components/ConsolidatedSchoolView';
import { ReportsHubView } from './components/ReportsHubView';
import { SchoolDrawer } from './components/SchoolDrawer';
import { UploadModal } from './components/UploadModal';
import { Upload } from 'lucide-react';

const DEFAULT_RECORDS = rawDataset.records as BagrutRecord[];

export default function App() {
  const [records, setRecords] = useState<BagrutRecord[]>(DEFAULT_RECORDS);
  const [datasetLabel, setDatasetLabel] = useState<string>(rawDataset.source);
  const [isCustomDataset, setIsCustomDataset] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [activeAuthority, setActiveAuthority] = useState<AuthorityKey>('manhi');
  const [selectedSchool, setSelectedSchool] = useState<SchoolProfile | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);

  const manhiSummary = useMemo(
    () => computeAuthoritySummary(records, 'manhi'),
    [records]
  );

  const districtSummary = useMemo(
    () => computeAuthoritySummary(records, 'jerusalem_district'),
    [records]
  );

  const handleLoadRecords = (newRecords: BagrutRecord[], description: string) => {
    setRecords(newRecords);
    setDatasetLabel(description);
    setIsCustomDataset(true);
    setSelectedSchool(null);
  };

  const handleResetDefault = () => {
    setRecords(DEFAULT_RECORDS);
    setDatasetLabel(rawDataset.source);
    setIsCustomDataset(false);
    setSelectedSchool(null);
  };

  const handleExportAuthority = (authority: AuthorityKey) => {
    exportAuthorityWorkbook(records, authority);
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'overview', label: 'סקירת עומק' },
    { id: 'q371', label: 'מצטייני 371' },
    { id: 'q471', label: 'מצטייני 471' },
    { id: 'consolidated', label: 'מבט מוסדי משולב' },
    { id: 'reports', label: 'דוחות נפרדים' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg"
          >
            בגרות מתמטיקה 2026
          </a>

          <nav
            aria-label="ניווט ראשי"
            className="hidden items-center gap-6 overflow-x-auto md:flex"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-blue-700 text-slate-900'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>טעינת קבצי אקסל</span>
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="flex items-center gap-4 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-blue-700 underline underline-offset-4'
                    : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Workspace Toolbar: Strict Authority Selector (מנח"י vs מחוז ירושלים) */}
      {activeTab !== 'reports' && (
        <div className="no-print border-b border-slate-200 bg-slate-100/70">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-slate-600">
                בחירת יחידת ניתוח נפרדת:
              </span>
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/80 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveAuthority('manhi');
                    setSelectedSchool(null);
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeAuthority === 'manhi'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  מנח״י — העיר ירושלים ({manhiSummary.totalUniqueSchools} מוסדות)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveAuthority('jerusalem_district');
                    setSelectedSchool(null);
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeAuthority === 'jerusalem_district'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  מחוז ירושלים ({districtSummary.totalUniqueSchools} מוסדות)
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-500">
              מקור נתונים: <span className="font-medium text-slate-700">{datasetLabel}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main id="top" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {activeTab === 'overview' && (
          <OverviewView
            records={records}
            activeAuthority={activeAuthority}
            manhiSummary={manhiSummary}
            districtSummary={districtSummary}
            onSelectSchool={setSelectedSchool}
            onNavigateTab={setActiveTab}
            onExportAuthority={handleExportAuthority}
          />
        )}

        {activeTab === 'q371' && (
          <QuestionnaireExplorer
            key={`35371-${activeAuthority}`}
            records={records}
            activeAuthority={activeAuthority}
            questionnaire="35371"
            onSelectSchool={setSelectedSchool}
            onExportAuthority={handleExportAuthority}
          />
        )}

        {activeTab === 'q471' && (
          <QuestionnaireExplorer
            key={`35471-${activeAuthority}`}
            records={records}
            activeAuthority={activeAuthority}
            questionnaire="35471"
            onSelectSchool={setSelectedSchool}
            onExportAuthority={handleExportAuthority}
          />
        )}

        {activeTab === 'consolidated' && (
          <ConsolidatedSchoolView
            records={records}
            activeAuthority={activeAuthority}
            onSelectSchool={setSelectedSchool}
            onExportAuthority={handleExportAuthority}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsHubView
            records={records}
            manhiSummary={manhiSummary}
            districtSummary={districtSummary}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="no-print border-t border-slate-200 bg-white py-5">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>
            ניתוח נתוני בגרות במתמטיקה (קיץ 2026) · הפרדה מלאה בין מנח״י למחוז ירושלים
          </span>
          <span>
            חישוב כמות מצטיינים מבוסס על אחוז 85–100% כפול מס׳ הנבחנים בכל מוסד (לחיצה על שורה פותחת תיק מוסד מלא)
          </span>
        </div>
      </footer>

      {/* School Deep-Dive Drawer */}
      <SchoolDrawer
        profile={selectedSchool}
        onClose={() => setSelectedSchool(null)}
      />

      {/* Excel Ingestion Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        isCustomDataset={isCustomDataset}
        onClose={() => setIsUploadOpen(false)}
        onLoadRecords={handleLoadRecords}
        onResetDefault={handleResetDefault}
      />
    </div>
  );
}
