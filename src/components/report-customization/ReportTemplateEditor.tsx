import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  RotateCcw,
  Layers,
  CornerDownRight,
  GripVertical,
  MoreVertical,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Search,
  Check,
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Columns,
  X,
  FileSpreadsheet,
  Lock,
  Scale,
} from "lucide-react";

import {
  ReportKey,
  ReportType,
  BalanceSide,
  ReportTemplateItem,
  ReportTemplateRowItem,
  AccountsTypeOptionItem,
  BalanceCheckResult,
} from "../../types/reportTemplate";
import {
  ReportTemplateFrontendService,
  DEFAULT_ACCOUNTS_TYPES,
} from "../../services/reportTemplateService";
import {
  validateFormula,
} from "../../lib/formulaEvaluator";

function arrayMove<T>(array: T[], from: number, to: number): T[] {
  const newArray = array.slice();
  const [item] = newArray.splice(from, 1);
  newArray.splice(to, 0, item);
  return newArray;
}

interface ReportTemplateEditorProps {
  reportKey: ReportKey;
  defaultReportType?: ReportType;
  availableReportTypes?: { key: ReportType; label: string }[];
  pageTitle?: string;
  breadcrumbCategory?: string;
  breadcrumbSubCategory?: string;
  breadcrumbItem?: string;
  companyId?: string;
  accountClasses?: string[];
  showBalanceSide?: boolean;
  showCloseFlag?: boolean;
  showBalanceCheck?: boolean;
  defaultSeedStatsText?: string;
}

interface SortableRowProps {
  row: ReportTemplateRowItem;
  index: number;
  allRows: ReportTemplateRowItem[];
  availableHeads: ReportTemplateRowItem[];
  accountsTypes: AccountsTypeOptionItem[];
  showCodeCol: boolean;
  showFormulaCol: boolean;
  showBalanceSide: boolean;
  showCloseFlag: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent, index: number) => void;
  onDragEnd: () => void;
  onUpdateRow: (id: string, updates: Partial<ReportTemplateRowItem>) => void;
  onDeleteRow: (id: string) => void;
  onDuplicateRow: (id: string) => void;
  onMoveRow: (id: string, direction: "up" | "down") => void;
  onAddSubHeadBelow: (id: string) => void;
  allAvailableCodes: Set<string>;
  mappedAccountsMap: Map<string, string>; // accountsTypeId -> rowCode
}

const SIDE_META: Record<BalanceSide, { label: string; badgeClass: string }> = {
  ASSET: {
    label: "Assets",
    badgeClass: "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800",
  },
  LIABILITY: {
    label: "Liabilities",
    badgeClass: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  },
  EQUITY: {
    label: "Equity",
    badgeClass: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  },
};

function SortableRow({
  row,
  index,
  allRows,
  availableHeads,
  accountsTypes,
  showCodeCol,
  showFormulaCol,
  showBalanceSide,
  showCloseFlag,
  isDragging,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onUpdateRow,
  onDeleteRow,
  onDuplicateRow,
  onMoveRow,
  onAddSubHeadBelow,
  allAvailableCodes,
  mappedAccountsMap,
}: SortableRowProps) {
  const isHead = row.rowType === "HEAD";
  const isSystem = row.rowType === "SYSTEM";
  const isNearBottom = index >= Math.max(0, allRows.length - 4);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuOpenUp, setMenuOpenUp] = useState(false);
  const [accPickerOpen, setAccPickerOpen] = useState(false);
  const [accPickerOpenUp, setAccPickerOpenUp] = useState(false);
  const [accSearchQuery, setAccSearchQuery] = useState("");
  const [formulaAutocompleteOpen, setFormulaAutocompleteOpen] = useState(false);
  const [formulaOpenUp, setFormulaOpenUp] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const accPickerRef = useRef<HTMLDivElement>(null);
  const formulaContainerRef = useRef<HTMLDivElement>(null);
  const formulaInputRef = useRef<HTMLInputElement>(null);

  // Close menus when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (accPickerRef.current && !accPickerRef.current.contains(e.target as Node)) {
        setAccPickerOpen(false);
      }
      if (formulaContainerRef.current && !formulaContainerRef.current.contains(e.target as Node)) {
        setFormulaAutocompleteOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Formula validation for head
  const formulaValidation = useMemo<{ isValid: boolean; isDefault?: boolean; error?: string; dependencies?: string[] }>(() => {
    if (!isHead) return { isValid: true };
    const f = (row.formula || "").trim();
    if (!f) return { isValid: true, isDefault: true };
    return validateFormula(f, allAvailableCodes, row.code);
  }, [isHead, row.formula, allAvailableCodes, row.code]);

  // Filtered accounts types for searchable select
  const filteredAccountsTypes = useMemo(() => {
    if (!accSearchQuery.trim()) return accountsTypes;
    const q = accSearchQuery.toLowerCase();
    return accountsTypes.filter(
      (opt) =>
        opt.name.toLowerCase().includes(q) ||
        opt.group.toLowerCase().includes(q) ||
        opt.class.toLowerCase().includes(q)
    );
  }, [accountsTypes, accSearchQuery]);

  // Group accounts types
  const groupedAccounts = useMemo(() => {
    const groups: Record<string, AccountsTypeOptionItem[]> = {};
    filteredAccountsTypes.forEach((item) => {
      if (!groups[item.group]) {
        groups[item.group] = [];
      }
      groups[item.group].push(item);
    });
    return groups;
  }, [filteredAccountsTypes]);

  // Current mapped account object & parent head
  const currentMappedAccount = accountsTypes.find((a) => a.id === row.accountsTypeId);
  const parentHead = availableHeads.find((h) => h.code === row.parentCode);
  const classDiffersFromSide =
    showBalanceSide &&
    !isHead &&
    !isSystem &&
    !!currentMappedAccount &&
    !!parentHead?.side &&
    currentMappedAccount.class !== parentHead.side;

  return (
    <tr
      draggable
      onDragStart={(e) => onDragStart(e, index)}
      onDragOver={(e) => onDragOver(e, index)}
      onDrop={(e) => onDrop(e, index)}
      onDragEnd={onDragEnd}
      className={`group border-b border-slate-100 dark:border-slate-800/80 transition-colors ${
        isDragging ? "opacity-50" : ""
      } ${
        isDragOver ? "border-t-2 border-t-blue-500" : ""
      } ${
        isHead
          ? "bg-slate-50/90 dark:bg-slate-900/50 font-semibold"
          : "bg-white dark:bg-slate-950 hover:bg-slate-50/60 dark:hover:bg-slate-900/30"
      }`}
    >
      {/* Particulars (with Drag Handle, indents, selects) */}
      <td className="py-2 px-3 sm:px-4">
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Drag Handle */}
          <button
            type="button"
            className="p-1 rounded text-slate-300 group-hover:text-slate-500 dark:text-slate-600 dark:group-hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-grab active:cursor-grabbing transition-colors shrink-0"
            title="Drag to reorder row"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>

          {/* Row Content */}
          {isHead ? (
            /* HEAD ROW PARTICULARS */
            <div className="flex-1 flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />
                <input
                  type="text"
                  value={row.label}
                  onChange={(e) => onUpdateRow(row.id, { label: e.target.value })}
                  className="bg-transparent font-bold text-slate-900 dark:text-white text-xs sm:text-[13px] focus:outline-none focus:ring-1 focus:ring-blue-500 rounded px-1.5 py-0.5 min-w-[140px] max-w-xs w-full"
                  placeholder="Enter section name..."
                />
              </div>

              <div className="flex items-center gap-1.5 ml-auto shrink-0">
                {/* Head-wise Add Sub Head Button */}
                <button
                  type="button"
                  onClick={() => onAddSubHeadBelow(row.code)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 border border-transparent hover:border-blue-200/80 dark:hover:border-blue-800/80 transition-colors shrink-0 cursor-pointer"
                  title={`Add Sub Head under Head ${row.code} (${row.label})`}
                >
                  <CornerDownRight className="h-3 w-3" />
                  <span>+ Sub Head</span>
                </button>

                {/* Head "Close" (Double Line) Flag Toggle */}
                {showCloseFlag && (
                  <button
                    type="button"
                    onClick={() => onUpdateRow(row.id, { isClosed: !row.isClosed })}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors shrink-0 cursor-pointer ${
                      row.isClosed
                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700"
                        : "bg-transparent text-slate-400 dark:text-slate-500 border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:text-slate-600 opacity-70 group-hover:opacity-100"
                    }`}
                    title={
                      row.isClosed
                        ? "Closed: prints with accounting double-underline below amount (click to toggle)"
                        : "Mark section as Close (double-underline below amount in report)"
                    }
                  >
                    <span className="inline-flex flex-col gap-[1.5px] w-3" aria-hidden="true">
                      <span className="h-[1.5px] w-full bg-current rounded-full" />
                      <span className="h-[1.5px] w-full bg-current rounded-full" />
                    </span>
                    <span>{row.isClosed ? "Close (==)" : "Close"}</span>
                  </button>
                )}
              </div>
            </div>
          ) : isSystem ? (
            /* SYSTEM ROW PARTICULARS (Locked Profit/Loss not yet closed to equity) */
            <div className="flex-1 flex flex-wrap items-center gap-2.5 pl-4 sm:pl-7 min-w-0">
              <CornerDownRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />

              {/* Renameable Label */}
              <input
                type="text"
                value={row.label}
                onChange={(e) => onUpdateRow(row.id, { label: e.target.value })}
                className="flex-1 min-w-[200px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                placeholder="Profit / (Loss) not yet closed to equity"
              />

              {/* Locked SYSTEM Badge */}
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shrink-0"
                title="System row: automatically computed from ledger (Income minus Expense)"
              >
                <Lock className="h-2.5 w-2.5" />
                <span>SYSTEM</span>
              </span>
            </div>
          ) : (
            /* SUBHEAD ROW PARTICULARS */
            <div className="flex-1 flex flex-wrap items-center gap-2.5 pl-4 sm:pl-7 min-w-0">
              <CornerDownRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />

              {/* Searchable Accounts Type Select */}
              <div className="relative flex-1 min-w-[220px]" ref={accPickerRef}>
                <button
                  type="button"
                  onClick={() => {
                    if (!accPickerOpen && accPickerRef.current) {
                      const rect = accPickerRef.current.getBoundingClientRect();
                      const spaceBelow = window.innerHeight - rect.bottom - 72;
                      setAccPickerOpenUp(isNearBottom || spaceBelow < 300);
                    }
                    setAccPickerOpen(!accPickerOpen);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-xs text-left transition-colors cursor-pointer ${
                    currentMappedAccount
                      ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      : "bg-slate-50 dark:bg-slate-800/50 border-dashed border-slate-300 dark:border-slate-700 text-slate-400 italic"
                  }`}
                >
                  <span className="truncate">
                    {currentMappedAccount ? (
                      <span className="font-semibold">{currentMappedAccount.name}</span>
                    ) : (
                      "Search or type new account..."
                    )}
                  </span>
                  <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </button>

                {/* Popover Dropdown */}
                {accPickerOpen && (
                  <div
                    className={`absolute left-0 w-80 max-h-72 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden flex flex-col ${
                      accPickerOpenUp ? "bottom-full mb-1" : "top-full mt-1"
                    }`}
                  >
                    {/* Search Input */}
                    <div className="p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center gap-2">
                      <Search className="h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        autoFocus
                        value={accSearchQuery}
                        onChange={(e) => setAccSearchQuery(e.target.value)}
                        placeholder="Search accounts type..."
                        className="w-full bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                      />
                      {accSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setAccSearchQuery("")}
                          className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Grouped Options List */}
                    <div className="flex-1 overflow-y-auto p-1 text-xs">
                      {Object.keys(groupedAccounts).length === 0 ? (
                        <div className="p-3 text-center text-slate-400">No account types found</div>
                      ) : (
                        Object.entries(groupedAccounts).map(([groupTitle, items]) => (
                          <div key={groupTitle} className="mb-2">
                            <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/70 dark:bg-slate-800/40 rounded">
                              {groupTitle}
                            </div>
                            {items.map((opt) => {
                              const isSelected = row.accountsTypeId === opt.id;
                              const mappedRowCode = mappedAccountsMap.get(opt.id);
                              const isMappedToOther = mappedRowCode && mappedRowCode !== row.code;

                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    onUpdateRow(row.id, {
                                      accountsTypeId: opt.id,
                                      label: opt.name,
                                    });
                                    setAccPickerOpen(false);
                                    setAccSearchQuery("");
                                  }}
                                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                                    isSelected
                                      ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold"
                                      : isMappedToOther
                                      ? "text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                  }`}
                                >
                                  <div className="flex items-center gap-2 truncate">
                                    {isSelected && <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                                    <span className="truncate">{opt.name}</span>
                                  </div>
                                  {isMappedToOther && (
                                    <span className="text-[10px] text-slate-400 italic shrink-0">
                                      (Mapped in {mappedRowCode})
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Class differs from side chip (for contra accounts) */}
              {classDiffersFromSide && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shrink-0"
                  title={`Accounts Type class (${currentMappedAccount?.class}) differs from Head balance side (${parentHead?.side})`}
                >
                  <AlertTriangle className="h-2.5 w-2.5" />
                  <span>Class differs from side</span>
                </span>
              )}
            </div>
          )}
        </div>
      </td>

      {/* Code Column (Pill: Letters for Head, Numbers for Subhead) */}
      {showCodeCol && (
        <td className="py-2 px-3 text-center shrink-0 w-24">
          <span
            className={`inline-block px-2.5 py-1 rounded-md text-xs font-mono font-bold tracking-wider ${
              isHead
                ? "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700"
                : isSystem
                ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
            }`}
          >
            {row.code}
          </span>
        </td>
      )}

      {/* Formula Column */}
      {showFormulaCol && (
        <td className="py-2 px-3 w-56 sm:w-72">
          {isHead ? (
            <div className="relative" ref={formulaContainerRef}>
              <div className="flex items-center gap-1.5">
                <input
                  ref={formulaInputRef}
                  type="text"
                  value={row.formula || ""}
                  onChange={(e) => onUpdateRow(row.id, { formula: e.target.value })}
                  onFocus={() => {
                    if (formulaInputRef.current) {
                      const rect = formulaInputRef.current.getBoundingClientRect();
                      const spaceBelow = window.innerHeight - rect.bottom - 72;
                      setFormulaOpenUp(isNearBottom || spaceBelow < 190);
                    }
                    setFormulaAutocompleteOpen(true);
                  }}
                  placeholder="e.g. 1+2+3 or A-B"
                  className={`w-full px-2.5 py-1 text-xs font-mono rounded-lg border focus:outline-none transition-colors ${
                    formulaValidation.isValid
                      ? "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-1 focus:ring-blue-500"
                      : "border-rose-400 dark:border-rose-600 bg-rose-50/50 dark:bg-rose-950/20 text-rose-900 dark:text-rose-200 focus:ring-1 focus:ring-rose-500"
                  }`}
                />

                {/* Validation Indicator */}
                <div className="shrink-0" title={formulaValidation.error || "Valid formula expression"}>
                  {formulaValidation.isValid ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-rose-500" />
                  )}
                </div>
              </div>

              {/* Error Message beneath input */}
              {!formulaValidation.isValid && formulaValidation.error && (
                <div className="text-[10px] text-rose-600 dark:text-rose-400 font-medium mt-0.5 truncate">
                  {formulaValidation.error}
                </div>
              )}

              {/* Autocomplete helper for available codes */}
              {formulaAutocompleteOpen && (
                <div
                  className={`absolute left-0 w-64 max-h-44 z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg overflow-y-auto p-1 text-xs ${
                    formulaOpenUp ? "bottom-full mb-1" : "top-full mt-1"
                  }`}
                >
                  <div className="flex items-center justify-between px-2 py-1 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-100 dark:border-slate-800">
                    <span>Insert Code</span>
                    <button
                      type="button"
                      onClick={() => setFormulaAutocompleteOpen(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                  {allRows
                    .filter((r) => r.code !== row.code)
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          const currentVal = row.formula || "";
                          const updated = currentVal ? `${currentVal}+${item.code}` : item.code;
                          onUpdateRow(row.id, { formula: updated });
                          setFormulaAutocompleteOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                      >
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{item.code}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                          {item.label}
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center text-slate-400 font-bold">-</div>
          )}
        </td>
      )}

      {/* Row Menu (Three Dots) */}
      <td className="py-2 px-3 text-right w-12 shrink-0">
        <div className="relative inline-block text-left" ref={menuRef}>
          <button
            type="button"
            onClick={() => {
              if (!menuOpen && menuRef.current) {
                const rect = menuRef.current.getBoundingClientRect();
                const spaceBelow = window.innerHeight - rect.bottom - 72;
                setMenuOpenUp(isNearBottom || spaceBelow < 220);
              }
              setMenuOpen(!menuOpen);
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Row options"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div
              className={`absolute right-0 w-44 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1 text-xs text-slate-700 dark:text-slate-200 ${
                menuOpenUp ? "bottom-full mb-1" : "top-full mt-1"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onAddSubHeadBelow(row.id);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-left font-medium cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-blue-600" />
                <span>Add sub head below</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onMoveRow(row.id, "up");
                }}
                disabled={index === 0}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-left font-medium disabled:opacity-40 cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5 text-slate-400" />
                <span>Move up</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onMoveRow(row.id, "down");
                }}
                disabled={index === allRows.length - 1}
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-left font-medium disabled:opacity-40 cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5 text-slate-400" />
                <span>Move down</span>
              </button>
              {showCloseFlag && isHead && (
                <>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onUpdateRow(row.id, { isClosed: !row.isClosed });
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-left font-medium cursor-pointer"
                  >
                    <span>Close (Double Line)</span>
                    {row.isClosed && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                  </button>
                </>
              )}
              {showBalanceSide && isHead && (
                <>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Balance side
                  </div>
                  {(["ASSET", "LIABILITY", "EQUITY"] as BalanceSide[]).map((sideOpt) => (
                    <button
                      key={sideOpt}
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onUpdateRow(row.id, { side: sideOpt });
                      }}
                      className="w-full flex items-center justify-between px-3 py-1 hover:bg-slate-50 dark:hover:bg-slate-800 text-left font-medium cursor-pointer"
                    >
                      <span>{SIDE_META[sideOpt].label}</span>
                      {row.side === sideOpt && <Check className="h-3.5 w-3.5 text-blue-600" />}
                    </button>
                  ))}
                </>
              )}
              {!isSystem && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDuplicateRow(row.id);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-left font-medium cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                  <span>Duplicate</span>
                </button>
              )}
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              {isSystem ? (
                <div className="px-3 py-1.5 text-[11px] text-slate-400 flex items-center gap-2 cursor-not-allowed">
                  <Lock className="h-3.5 w-3.5" />
                  <span>System row (locked)</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDeleteRow(row.id);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-left font-medium cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}

export default function ReportTemplateEditor({
  reportKey = "INCOME_STATEMENT",
  defaultReportType = "COMPREHENSIVE",
  availableReportTypes = [
    { key: "COMPREHENSIVE", label: "Comprehensive Income Statement" },
    { key: "SUMMARY", label: "Summary Income Statement" },
  ],
  pageTitle = "Customize Income Statement",
  companyId = "c-1",
  accountClasses = ["INCOME", "EXPENSE"],
  showBalanceSide = false,
  showCloseFlag = false,
  showBalanceCheck = false,
  defaultSeedStatsText,
}: ReportTemplateEditorProps) {
  const [reportType, setReportType] = useState<ReportType>(defaultReportType);
  const [template, setTemplate] = useState<ReportTemplateItem | null>(null);
  const [rows, setRows] = useState<ReportTemplateRowItem[]>([]);
  const [reportTitle, setReportTitle] = useState<string>("");
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [balanceCheck, setBalanceCheck] = useState<BalanceCheckResult | null>(null);

  // Drag & drop state
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Column visibility
  const [showCodeCol, setShowCodeCol] = useState(true);
  const [showFormulaCol, setShowFormulaCol] = useState(true);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);

  // Accounts Types
  const [accountsTypes, setAccountsTypes] = useState<AccountsTypeOptionItem[]>(DEFAULT_ACCOUNTS_TYPES);

  // Dialogs
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [typeSwitchPending, setTypeSwitchPending] = useState<ReportType | null>(null);
  const [unmappedConfirmOpen, setUnmappedConfirmOpen] = useState(false);
  const [deleteBlockedMsg, setDeleteBlockedMsg] = useState<string | null>(null);
  const [deleteConfirmRow, setDeleteConfirmRow] = useState<ReportTemplateRowItem | null>(null);

  // Sync defaultReportType if changed externally
  useEffect(() => {
    setReportType(defaultReportType);
  }, [defaultReportType]);

  // Load template on mount or reportType switch
  const loadTemplate = async (type: ReportType) => {
    setLoading(true);
    setErrorMessage("");
    try {
      const [tplData, optData] = await Promise.all([
        ReportTemplateFrontendService.getTemplate(companyId, reportKey, type),
        ReportTemplateFrontendService.getAccountsTypeOptions(accountClasses),
      ]);
      setTemplate(tplData.template);
      setRows(tplData.template.rows);
      setReportTitle(tplData.template.title);
      setAccountsTypes(optData);

      const snapshot = JSON.stringify({
        title: tplData.template.title,
        rows: tplData.template.rows,
      });
      setInitialSnapshot(snapshot);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to load report template");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplate(reportType);
  }, [reportType, companyId, reportKey]);

  // Live balance check evaluation for Balance Sheet
  useEffect(() => {
    if (!showBalanceCheck || rows.length === 0) return;
    let cancelled = false;
    ReportTemplateFrontendService.evaluateBalanceCheck(companyId, reportType, rows)
      .then((res) => {
        if (!cancelled) setBalanceCheck(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showBalanceCheck, rows, companyId, reportType]);

  // Is dirty calculation
  const isDirty = useMemo(() => {
    if (!initialSnapshot) return false;
    const current = JSON.stringify({ title: reportTitle, rows });
    return current !== initialSnapshot;
  }, [reportTitle, rows, initialSnapshot]);

  // Stats calculation
  const stats = useMemo(() => {
    const headCount = rows.filter((r) => r.rowType === "HEAD").length;
    const subheadCount = rows.filter((r) => r.rowType === "SUBHEAD" || r.rowType === "SYSTEM").length;
    return {
      total: rows.length,
      heads: headCount,
      subheads: subheadCount,
    };
  }, [rows]);

  // All available codes set
  const allAvailableCodes = useMemo(() => {
    return new Set<string>(rows.map((r) => r.code.toUpperCase()));
  }, [rows]);

  // Available Heads list for parent assignment
  const availableHeads = useMemo(() => {
    return rows.filter((r) => r.rowType === "HEAD");
  }, [rows]);

  // Mapped accounts map: accountsTypeId -> rowCode
  const mappedAccountsMap = useMemo(() => {
    const m = new Map<string, string>();
    rows.forEach((r) => {
      if (r.rowType === "SUBHEAD" && r.accountsTypeId) {
        m.set(r.accountsTypeId, r.code);
      }
    });
    return m;
  }, [rows]);

  // Unmapped account types
  const unmappedAccountTypes = useMemo(() => {
    return accountsTypes.filter((opt) => !mappedAccountsMap.has(opt.id));
  }, [accountsTypes, mappedAccountsMap]);

  // HTML5 Drag & Drop handlers
  const handleRowDragStart = (e: React.DragEvent, index: number) => {
    setDragIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
  };

  const handleRowDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex !== null && dragIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleRowDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === dropIndex) {
      setDragIndex(null);
      setDragOverIndex(null);
      return;
    }

    const oldIndex = dragIndex;
    const newIndex = dropIndex;

    setRows((prev) => {
      const reordered = arrayMove(prev, oldIndex, newIndex);

      // Re-evaluate parent head for dragged subhead (or SYSTEM row under Equity)
      const movedItem = reordered[newIndex];
      if (movedItem.rowType === "SUBHEAD" || movedItem.rowType === "SYSTEM") {
        let parentHead: ReportTemplateRowItem | undefined;
        for (let i = newIndex; i >= 0; i--) {
          if (reordered[i].rowType === "HEAD") {
            parentHead = reordered[i];
            break;
          }
        }
        if (parentHead && parentHead.code !== movedItem.parentCode) {
          if (movedItem.rowType === "SYSTEM" && showBalanceSide && parentHead.side !== "EQUITY") {
            // Keep original Equity parent if dropped outside an Equity head
          } else {
            reordered[newIndex] = { ...movedItem, parentCode: parentHead.code };
          }
        }
      }

      return reordered.map((r, idx) => ({ ...r, sortOrder: idx + 1 }));
    });

    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleRowDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  // Add Head
  const handleAddHead = () => {
    const nextCode = ReportTemplateFrontendService.getNextHeadCode(companyId, reportKey, reportType, rows);
    const newHead: ReportTemplateRowItem = {
      id: `r-head-${Date.now()}`,
      rowType: "HEAD",
      code: nextCode,
      label: `New Head Section ${nextCode}`,
      side: showBalanceSide ? "ASSET" : undefined,
      formula: "",
      sortOrder: rows.length + 1,
    };
    setRows((prev) => [...prev, newHead]);
  };

  // Add Sub Head (under specific head code/id, or active/last head)
  const handleAddSubHead = (targetHeadCodeOrId?: string) => {
    let parentCode = "";
    if (targetHeadCodeOrId) {
      const headByCode = rows.find(
        (r) => r.rowType === "HEAD" && r.code.toUpperCase() === targetHeadCodeOrId.toUpperCase()
      );
      if (headByCode) {
        parentCode = headByCode.code;
      } else {
        const targetRow = rows.find((r) => r.id === targetHeadCodeOrId);
        if (targetRow) {
          if (targetRow.rowType === "HEAD") {
            parentCode = targetRow.code;
          } else if (targetRow.parentCode) {
            parentCode = targetRow.parentCode;
          }
        }
      }
    }

    if (!parentCode) {
      for (let i = rows.length - 1; i >= 0; i--) {
        if (rows[i].rowType === "HEAD") {
          parentCode = rows[i].code;
          break;
        }
      }
    }
    if (!parentCode && availableHeads.length > 0) {
      parentCode = availableHeads[0].code;
    }
    if (!parentCode) {
      handleAddHead();
      return;
    }

    const nextCode = ReportTemplateFrontendService.getNextSubheadCode(companyId, reportKey, reportType, rows);
    const newSubhead: ReportTemplateRowItem = {
      id: `r-sub-${Date.now()}`,
      rowType: "SUBHEAD",
      code: nextCode,
      label: `New Sub Head ${nextCode}`,
      parentCode,
      sortOrder: rows.length + 1,
    };

    setRows((prev) => {
      let insertIdx = prev.findIndex((r) => r.code === parentCode);
      for (let i = insertIdx + 1; i < prev.length; i++) {
        if (prev[i].rowType === "SUBHEAD" && prev[i].parentCode === parentCode) {
          insertIdx = i;
        } else if (prev[i].rowType === "HEAD") {
          break;
        }
      }
      const next = [...prev];
      next.splice(insertIdx + 1, 0, newSubhead);
      return next.map((r, idx) => ({ ...r, sortOrder: idx + 1 }));
    });
  };

  // Row update
  const handleUpdateRow = (id: string, updates: Partial<ReportTemplateRowItem>) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...updates } : r))
    );
  };

  // Delete row with formula reference protection
  const handleDeleteRow = (id: string) => {
    const rowToDelete = rows.find((r) => r.id === id);
    if (!rowToDelete) return;

    if (rowToDelete.rowType === "SYSTEM") {
      setDeleteBlockedMsg("The SYSTEM row 'Profit / (Loss) not yet closed to equity' is locked and cannot be deleted.");
      return;
    }

    const referringHeads: string[] = [];
    rows.forEach((r) => {
      if (r.id !== id && r.rowType === "HEAD" && r.formula) {
        const deps = validateFormula(r.formula).dependencies;
        if (deps.some((d) => d.toUpperCase() === rowToDelete.code.toUpperCase())) {
          referringHeads.push(`Head ${r.code} (${r.label}) formula: "${r.formula}"`);
        }
      }
    });

    if (referringHeads.length > 0) {
      setDeleteBlockedMsg(
        `Cannot delete row '${rowToDelete.label}' (Code ${rowToDelete.code}) because it is still referenced in:\n\n• ${referringHeads.join(
          "\n• "
        )}\n\nPlease remove or update the formula reference first.`
      );
      return;
    }

    if (rowToDelete.rowType === "HEAD") {
      const childCount = rows.filter(
        (r) => r.rowType === "SUBHEAD" && r.parentCode === rowToDelete.code
      ).length;
      if (childCount > 0) {
        setDeleteConfirmRow(rowToDelete);
        return;
      }
    }

    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Confirm delete of Head and its subheads
  const confirmDeleteHeadWithSubheads = () => {
    if (!deleteConfirmRow) return;
    setRows((prev) =>
      prev.filter(
        (r) =>
          r.id !== deleteConfirmRow.id &&
          !(r.rowType === "SUBHEAD" && r.parentCode === deleteConfirmRow.code)
      )
    );
    setDeleteConfirmRow(null);
  };

  // Duplicate row
  const handleDuplicateRow = (id: string) => {
    const target = rows.find((r) => r.id === id);
    if (!target) return;

    if (target.rowType === "HEAD") {
      const nextCode = ReportTemplateFrontendService.getNextHeadCode(companyId, reportKey, reportType, rows);
      const dup: ReportTemplateRowItem = {
        ...target,
        id: `r-head-${Date.now()}`,
        code: nextCode,
        label: `${target.label} (Copy)`,
      };
      setRows((prev) => {
        const idx = prev.findIndex((r) => r.id === id);
        const next = [...prev];
        next.splice(idx + 1, 0, dup);
        return next.map((r, i) => ({ ...r, sortOrder: i + 1 }));
      });
    } else {
      const nextCode = ReportTemplateFrontendService.getNextSubheadCode(companyId, reportKey, reportType, rows);
      const dup: ReportTemplateRowItem = {
        ...target,
        id: `r-sub-${Date.now()}`,
        code: nextCode,
        label: `${target.label} (Copy)`,
        accountsTypeId: undefined,
      };
      setRows((prev) => {
        const idx = prev.findIndex((r) => r.id === id);
        const next = [...prev];
        next.splice(idx + 1, 0, dup);
        return next.map((r, i) => ({ ...r, sortOrder: i + 1 }));
      });
    }
  };

  // Move row up/down
  const handleMoveRow = (id: string, direction: "up" | "down") => {
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.id === id);
      if (idx < 0) return prev;
      if (direction === "up" && idx === 0) return prev;
      if (direction === "down" && idx === prev.length - 1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      const reordered = arrayMove(prev, idx, targetIdx);
      return reordered.map((r, i) => ({ ...r, sortOrder: i + 1 }));
    });
  };

  // Save customization
  const handleSave = async (forceWithUnmapped = false) => {
    setErrorMessage("");
    setSaveSuccessMsg("");

    if (!reportTitle.trim()) {
      setErrorMessage("Report Title is required.");
      return;
    }
    if (reportTitle.length > 120) {
      setErrorMessage("Report Title cannot exceed 120 characters.");
      return;
    }

    const valRes = ReportTemplateFrontendService.validateTemplate(rows, reportKey);
    if (!valRes.isValid) {
      setErrorMessage(`Validation error: ${valRes.errors.join("; ")}`);
      return;
    }

    if (!forceWithUnmapped && unmappedAccountTypes.length > 0) {
      setUnmappedConfirmOpen(true);
      return;
    }

    setIsSaving(true);
    try {
      const dto = {
        title: reportTitle.trim(),
        rows: rows.map((r, idx) => ({
          id: r.id,
          rowType: r.rowType,
          code: r.code,
          label: r.label,
          parentCode: r.parentCode,
          side: r.side,
          isClosed: Boolean(r.isClosed),
          accountsTypeId: r.accountsTypeId,
          formula: r.formula,
          sortOrder: idx + 1,
        })),
      };

      const result = await ReportTemplateFrontendService.saveTemplate(
        companyId,
        reportKey,
        reportType,
        dto,
        "Riazul Islam"
      );

      setTemplate(result.template);
      setRows(result.template.rows);
      setInitialSnapshot(
        JSON.stringify({
          title: result.template.title,
          rows: result.template.rows,
        })
      );
      setSaveSuccessMsg("Report customization saved successfully!");
      setUnmappedConfirmOpen(false);
      setTimeout(() => setSaveSuccessMsg(""), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to save customization");
    } finally {
      setIsSaving(false);
    }
  };

  // Reset to default
  const handleResetToDefault = async () => {
    setResetDialogOpen(false);
    setLoading(true);
    try {
      const result = await ReportTemplateFrontendService.resetTemplate(
        companyId,
        reportKey,
        reportType,
        "Riazul Islam"
      );
      setTemplate(result.template);
      setRows(result.template.rows);
      setReportTitle(result.template.title);
      setInitialSnapshot(
        JSON.stringify({
          title: result.template.title,
          rows: result.template.rows,
        })
      );
      setSaveSuccessMsg("Template reset to default successfully!");
      setTimeout(() => setSaveSuccessMsg(""), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to reset template");
    } finally {
      setLoading(false);
    }
  };

  // Cancel edits
  const handleCancel = () => {
    if (isDirty) {
      setCancelDialogOpen(true);
    } else {
      window.history.back();
    }
  };

  const confirmCancel = () => {
    setCancelDialogOpen(false);
    if (initialSnapshot) {
      const parsed = JSON.parse(initialSnapshot);
      setReportTitle(parsed.title);
      setRows(parsed.rows);
    }
  };

  // Report type switcher with dirty check
  const handleReportTypeChange = (newType: ReportType) => {
    if (newType === reportType) return;
    if (isDirty) {
      setTypeSwitchPending(newType);
    } else {
      setReportType(newType);
    }
  };

  const confirmTypeSwitch = () => {
    if (typeSwitchPending) {
      setReportType(typeSwitchPending);
      setTypeSwitchPending(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center p-8 text-center space-y-4">
        <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold animate-pulse shadow-md">
          <FileSpreadsheet className="h-5 w-5 animate-spin" />
        </div>
        <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          Loading report template customizer...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. Compact Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {pageTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Edit rows, codes, and formulas for{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {availableReportTypes.find((t) => t.key === reportType)?.label || reportType}
            </strong>
            .
          </p>
        </div>

        {/* Top-Right Outlined "Reset to Default" */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setResetDialogOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors shadow-2xs cursor-pointer"
            title="Reset template to system default"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
            <span>Reset to Default</span>
          </button>
        </div>
      </div>

      {/* Success & Error alerts */}
      {saveSuccessMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage("")} className="text-rose-600 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 2. Unmapped Account Types Warning Banner */}
      {unmappedAccountTypes.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-bold text-amber-900 dark:text-amber-200">
                {unmappedAccountTypes.length} unmapped{" "}
                {reportKey === "BALANCE_SHEET" ? "Asset/Liability/Equity" : "Income/Expense"} accounts type(s):
              </span>{" "}
              <span className="text-amber-800 dark:text-amber-300">
                {unmappedAccountTypes.map((u) => u.name).join(", ")}.
              </span>
              <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-0.5">
                Saving with unmapped types will display an &quot;Unclassified&quot; line in reports so totals still tie to the ledger.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (unmappedAccountTypes.length > 0) {
                const target = unmappedAccountTypes[0];
                const nextCode = ReportTemplateFrontendService.getNextSubheadCode(companyId, reportKey, reportType, rows);
                const matchingSideHead = availableHeads.find((h) => h.side === target.class);
                const parent = matchingSideHead?.code || availableHeads[0]?.code || "A";
                setRows((prev) => [
                  ...prev,
                  {
                    id: `r-sub-${Date.now()}`,
                    rowType: "SUBHEAD",
                    code: nextCode,
                    label: target.name,
                    parentCode: parent,
                    accountsTypeId: target.id,
                    sortOrder: prev.length + 1,
                  },
                ]);
              }
            }}
            className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            + Add to Template
          </button>
        </div>
      )}

      {/* 3. Settings Card (Tinted, Rounded) */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50/60 via-indigo-50/30 to-white dark:from-slate-900 dark:via-blue-950/20 dark:to-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          {/* Report Type Select */}
          <div className="space-y-1">
            <div className="h-4 flex items-center justify-between">
              <label className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Report Type
              </label>
            </div>
            <select
              value={reportType}
              onChange={(e) => handleReportTypeChange(e.target.value as ReportType)}
              className="w-full h-9 text-xs sm:text-sm font-semibold bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-xl px-3 border border-slate-200 dark:border-slate-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              {availableReportTypes.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Report Title Input with Character Counter "33/120" */}
          <div className="space-y-1">
            <div className="h-4 flex items-center justify-between">
              <label className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Report Title
              </label>
              <span
                className={`text-[10px] font-mono font-bold ${
                  reportTitle.length > 120
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-400 dark:text-slate-500"
                }`}
              >
                {reportTitle.length}/120
              </span>
            </div>
            <input
              type="text"
              maxLength={120}
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder="e.g. Statement of Comprehensive Income"
              className="w-full h-9 text-xs sm:text-sm font-semibold bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-xl px-3 border border-slate-200 dark:border-slate-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* 4. Toolbar: Add Head, Add Sub Head, Live Stats Chip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Add Head Button */}
          <button
            type="button"
            onClick={handleAddHead}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/80 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors shadow-2xs cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>+ Add Head (Section)</span>
          </button>

          {/* Add Sub Head Button */}
          <button
            type="button"
            onClick={() => handleAddSubHead()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-2xs cursor-pointer"
          >
            <CornerDownRight className="h-3.5 w-3.5 text-slate-500" />
            <span>+ Add Sub Head</span>
          </button>
        </div>

        {/* Live Stats Chip */}
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            {stats.total} rows • {stats.heads} heads • {stats.subheads} sub heads
          </span>
        </div>
      </div>

      {/* 5. Customization Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">PARTICULARS</th>
                {showCodeCol && <th className="py-2.5 px-3 text-center w-24">CODE</th>}
                {showFormulaCol && <th className="py-2.5 px-3 w-56 sm:w-72">FORMULA</th>}
                <th className="py-2.5 px-3 text-right w-12">
                  {/* Header menu to toggle columns */}
                  <div className="relative inline-block text-left">
                    <button
                      type="button"
                      onClick={() => setHeaderMenuOpen(!headerMenuOpen)}
                      className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      title="Show/hide table columns"
                    >
                      <Columns className="h-3.5 w-3.5" />
                    </button>
                    {headerMenuOpen && (
                      <div className="absolute right-0 top-full mt-1 w-48 z-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-2 text-xs space-y-1">
                        <label className="flex items-center gap-2 p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 rounded cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showCodeCol}
                            onChange={(e) => setShowCodeCol(e.target.checked)}
                            className="rounded text-blue-600"
                          />
                          <span>Show Code column</span>
                        </label>
                        <label className="flex items-center gap-2 p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 rounded cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showFormulaCol}
                            onChange={(e) => setShowFormulaCol(e.target.checked)}
                            className="rounded text-blue-600"
                          />
                          <span>Show Formula column</span>
                        </label>
                      </div>
                    )}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <SortableRow
                  key={row.id}
                  row={row}
                  index={idx}
                  allRows={rows}
                  availableHeads={availableHeads}
                  accountsTypes={accountsTypes}
                  showCodeCol={showCodeCol}
                  showFormulaCol={showFormulaCol}
                  showBalanceSide={showBalanceSide}
                  showCloseFlag={showCloseFlag}
                  isDragging={dragIndex === idx}
                  isDragOver={dragOverIndex === idx}
                  onDragStart={handleRowDragStart}
                  onDragOver={handleRowDragOver}
                  onDrop={handleRowDrop}
                  onDragEnd={handleRowDragEnd}
                  onUpdateRow={handleUpdateRow}
                  onDeleteRow={handleDeleteRow}
                  onDuplicateRow={handleDuplicateRow}
                  onMoveRow={handleMoveRow}
                  onAddSubHeadBelow={handleAddSubHead}
                  allAvailableCodes={allAvailableCodes}
                  mappedAccountsMap={mappedAccountsMap}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5b. Read-Only Balance Check Panel (Balance Sheet only) */}
      {showBalanceCheck && balanceCheck && (
        <div
          className={`p-4 sm:p-5 rounded-2xl border shadow-xs transition-colors ${
            balanceCheck.isBalanced
              ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60"
              : "bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                  balanceCheck.isBalanced
                    ? "bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300"
                }`}
              >
                <Scale className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Balance Check (As on {balanceCheck.asOn})</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      balanceCheck.isBalanced
                        ? "bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300"
                        : "bg-rose-100 dark:bg-rose-900/70 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {balanceCheck.isBalanced ? "Balanced (Diff = 0.00)" : "Out of Balance"}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {balanceCheck.message}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Assets</div>
              <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {balanceCheck.totalAssets.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Total Equity (incl. P&amp;L)
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {balanceCheck.totalEquity.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Liabilities</div>
              <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {balanceCheck.totalLiabilities.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Difference (Assets - Eq &amp; Liab)
              </div>
              <div
                className={`font-mono font-bold mt-0.5 ${
                  balanceCheck.isBalanced
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {balanceCheck.difference.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Sticky Footer */}
      <div className="sticky bottom-0 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_12px_-4px_rgba(15,23,42,0.06)] transition-all">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isDirty ? (
              <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Unsaved template changes
              </span>
            ) : (
              <span className="text-slate-400">Template is up to date (v{template?.version || 1})</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={!isDirty || isSaving}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm transition-colors cursor-pointer"
            >
              {isSaving ? "Saving..." : "Save Customization"}
            </button>
          </div>
        </div>
      </div>

      {/* Dialog: Reset To Default Confirmation */}
      {resetDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Reset to Default?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Restore standard default seed template
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This will restore the standard default seed template ({defaultSeedStatsText || (reportKey === "BALANCE_SHEET" ? "31 rows: 8 heads and 23 sub heads" : "23 rows: 8 heads and 15 sub heads")}). All customized rows and formulas for <strong>{reportType}</strong> will be overwritten.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setResetDialogOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetToDefault}
                className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog: Delete Row Blocked by Formula */}
      {deleteBlockedMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Delete Blocked</h3>
                <p className="text-xs text-rose-600 dark:text-rose-400">Row is referenced in formulas</p>
              </div>
            </div>
            <div className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
              {deleteBlockedMsg}
            </div>
            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={() => setDeleteBlockedMsg(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog: Delete Head with Subheads Confirmation */}
      {deleteConfirmRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Delete Head Section?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Head &quot;{deleteConfirmRow.label}&quot; (Code {deleteConfirmRow.code})
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This head contains sub heads under it. Deleting this head will also remove all its child sub heads. Are you sure you want to proceed?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmRow(null)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteHeadWithSubheads}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Delete Head &amp; Sub Heads
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog: Unmapped Accounts Save Confirmation */}
      {unmappedConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Unmapped Accounts Types</h3>
                <p className="text-xs text-amber-600 dark:text-amber-400">{unmappedAccountTypes.length} types not mapped</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              There are {unmappedAccountTypes.length}{" "}
              {reportKey === "BALANCE_SHEET" ? "Asset/Liability/Equity" : "Income/Expense"} accounts types not mapped in this template. If you proceed, transactions from these accounts will be reported under an &quot;Unclassified&quot; line so totals still tie to the General Ledger.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setUnmappedConfirmOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Review Mappings
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Confirm &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog: Report Type Switch Discard Confirmation */}
      {typeSwitchPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Discard Unsaved Changes?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Switching report type</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              You have unsaved changes in the current template. Switching to another report type will discard your unsaved edits. Do you wish to continue?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setTypeSwitchPending(null)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={confirmTypeSwitch}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Discard &amp; Switch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog: Cancel Confirmation */}
      {cancelDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Discard Unsaved Changes?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Revert edits to last saved state</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to discard your unsaved changes? All unsaved modifications will be lost.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancelDialogOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
