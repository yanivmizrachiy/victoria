import React, { useEffect, useRef, useState } from 'react';
import { BagrutRecord } from '../types/bagrut';
import { parseUploadedExcelFiles } from '../utils/excelService';
import { RotateCcw, Upload, X } from 'lucide-react';

interface UploadModalProps {
  isOpen: boolean;
  isCustomDataset: boolean;
  onClose: () => void;
  onLoadRecords: (records: BagrutRecord[], description: string) => void;
  onResetDefault: () => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  isCustomDataset,
  onClose,
  onLoadRecords,
  onResetDefault,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsLoading(true);
    setErrorMsg(null);
    setWarnings([]);

    try {
      const result = await parseUploadedExcelFiles(files);
      if (result.records.length === 0) {
        setErrorMsg(
          result.warnings[0] ||
            'לא נמצאו רשומות תקינות בקבצים שנבחרו. יש לוודא שהקבצים תואמים לפורמט משרד החינוך.'
        );
      } else {
        setWarnings(result.warnings);
        onLoadRecords(
          result.records,
          `נתונים שהועלו (${result.filesProcessed} קבצים · ${result.records.length} רשומות)`
        );
        if (result.warnings.length === 0) {
          onClose();
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'אירעה שגיאה בקריאת קבצי האקסל.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="טעינת קבצי אקסל"
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              טעינת קבצי נתוני בגרות (.xlsx)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              המערכת כבר טעונה בנתוני האמת מ-6 קבצי קיץ 2026 שבתיקיית הדרייב. ניתן להעלות כאן קבצים מעודכנים או מועד נוסף לניתוח זהה.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור"
            className="min-h-10 min-w-10 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div
            onClick={() => inputRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/40"
          >
            <Upload className="h-7 w-7 text-blue-700" />
            <div className="mt-2 text-sm font-medium text-slate-900">
              {isLoading ? 'קורא ומעבד את הקבצים...' : 'בחירת קבצי אקסל (עד 6 קבצי שאלונים)'}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              תומך בקבצי 35371, 35372, 35471, 35472, 35571, 35572 עם גיליונות יהודי / ערבי ועמודת מחוז (העיר ירושלים / ירושלים)
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          {warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 space-y-1">
              {warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}

          {isCustomDataset && (
            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-xs text-slate-600">מוצגים כעת נתונים מקבצים שהעלית</span>
              <button
                type="button"
                onClick={() => {
                  onResetDefault();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>חזרה לנתוני קיץ 2026 המקוריים</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
