import React, { useEffect, useMemo, useState } from 'react';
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

function readWatchlist(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [records, setRecords] = useState<BagrutRecord[]>(DEFAULT_RECORDS);
  const [datasetLabel, setDatasetLabel] = useState<string>(rawDataset.source);
  const [isCustomDataset, setIsCustomDataset] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [activeAuthority, setActiveAuthority] = useState<AuthorityKey>('manhi');
  const [selectedSchool, setSelectedSchool] = useState<SchoolProfile | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);

  const [manhiWatchlist, setManhiWatchlist] = useState<string[]>(() =>
    readWatchlist('bagrut2026_watchlist_manhi')
  );
  const [districtWatchlist, setDistrictWatchlist] = useState<string[]>(() =>
    readWatchlist('bagrut2026_watchlist_district')
  );

  useEffect(() => {
    try {
      localStorage.setItem('bagrut2026_watchlist_manhi', JSON.stringify(manhiWatchlist));
    } catch {
      // ignore storage errors
    }
  }, [manhiWatchlist]);

  useEffect(() => {
    try {
      localStorage.setItem('bagrut2026_watchlist_district', JSON.stringify(districtWatchlist));
    } catch {
      // ignore storage errors
    }
  }, [districtWatchlist]);

  const activeWatchlist =
    activeAuthority === 'manhi' ? manhiWatchlist : districtWatchlist;

  const handleToggleWatchlist = (schoolCode: string) => {
    const setter =
      activeAuthority === 'manhi' ? setManhiWatchlist : setDistrictWatchlist;
    setter((prev) =>
      prev.includes(schoolCode)
        ? prev.filter((c) => c !== schoolCode)
        : [...prev, schoolCode]
    );
  };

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
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:gap-8 sm:py-3.5 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className="font-display text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg"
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
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer sm:px-3.5 sm:py-2"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">טעינת קבצי אקסל</span>
              <span className="sm:hidden">טעינת אקסל</span>
            </button>
          </div>
        </div>

        {/* Mobile & Small Tablet navigation row */}
        <nav
          aria-label="ניווט ראשי לנייד"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-3 py-1.5 md:hidden"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-9 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 font-semibold text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Workspace Toolbar: Strict Authority Selector (מנח"י vs מחוז ירושלים) */}
      {activeTab !== 'reports' && (
        <div className="no-print border-b border-slate-200 bg-slate-100/70">
          <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
              <span className="text-xs font-medium text-slate-600 shrink-0">
                יחידת ניתוח נפרדת:
              </span>
              <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-slate-200/80 p-1 sm:inline-flex sm:w-auto sm:items-center">
                <button
                  type="button"
                  onClick={() => {
                    setActiveAuthority('manhi');
                    setSelectedSchool(null);
                  }}
                  className={`min-h-9 rounded-md px-2.5 py-1.5 text-center text-xs font-semibold transition-colors cursor-pointer sm:px-3.5 sm:whitespace-nowrap sm:shrink-0 ${
                    activeAuthority === 'manhi'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <span className="sm:hidden">מנח״י ({manhiSummary.totalUniqueSchools})</span>
                  <span className="hidden sm:inline">
                    מנח״י — העיר ירושלים ({manhiSummary.totalUniqueSchools} מוסדות)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveAuthority('jerusalem_district');
                    setSelectedSchool(null);
                  }}
                  className={`min-h-9 rounded-md px-2.5 py-1.5 text-center text-xs font-semibold transition-colors cursor-pointer sm:px-3.5 sm:whitespace-nowrap sm:shrink-0 ${
                    activeAuthority === 'jerusalem_district'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <span className="sm:hidden">מחוז י-ם ({districtSummary.totalUniqueSchools})</span>
                  <span className="hidden sm:inline">
                    מחוז ירושלים ({districtSummary.totalUniqueSchools} מוסדות)
                  </span>
                </button>
              </div>
            </div>

            <div className="truncate text-[11px] text-slate-500 sm:text-xs">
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
            isCustomDataset={isCustomDataset}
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
            watchlistCodes={activeWatchlist}
            onToggleWatchlist={handleToggleWatchlist}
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
            watchlistCodes={activeWatchlist}
            onToggleWatchlist={handleToggleWatchlist}
            onSelectSchool={setSelectedSchool}
            onExportAuthority={handleExportAuthority}
          />
        )}

        {activeTab === 'consolidated' && (
          <ConsolidatedSchoolView
            key={`consolidated-${activeAuthority}`}
            records={records}
            activeAuthority={activeAuthority}
            watchlistCodes={activeWatchlist}
            onToggleWatchlist={handleToggleWatchlist}
            onSelectSchool={setSelectedSchool}
            onExportAuthority={handleExportAuthority}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsHubView
            records={records}
            manhiSummary={manhiSummary}
            districtSummary={districtSummary}
            manhiWatchlist={manhiWatchlist}
            districtWatchlist={districtWatchlist}
            onClearWatchlist={(auth) =>
              auth === 'manhi' ? setManhiWatchlist([]) : setDistrictWatchlist([])
            }
          />
        )}
      </main>

      {/* Footer */}
      <footer className="no-print border-t border-slate-200 bg-white py-5">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>
            ניתוח נתוני בגרות במתמטיקה (קיץ 2026) · הפרדה מלאה בין מנח״י למחוז ירושלים ·{' '}
            <a
              href="https://drive.google.com/drive/folders/1iucanmLBX-bmp7h0FDM5rFUBtNyspRh3?usp=sharing"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline"
            >
              תיקיית המקור בדרייב
            </a>
          </span>
          <span>
            חישוב כמות מצטיינים מבוסס על אחוז 85–100% כפול מס׳ הנבחנים בכל מוסד (לחיצה על שורה פותחת תיק מוסד מלא)
          </span>
        </div>
      </footer>

      {/* School Deep-Dive Drawer */}
      <SchoolDrawer
        profile={selectedSchool}
        authoritySummary={activeAuthority === 'manhi' ? manhiSummary : districtSummary}
        isWatchlisted={selectedSchool ? activeWatchlist.includes(selectedSchool.schoolCode) : false}
        onToggleWatchlist={handleToggleWatchlist}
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
