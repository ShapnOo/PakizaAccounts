import {
  ReportKey,
  ReportType,
  RowType,
  ReportTemplateItem,
  ReportTemplateRowItem,
  AccountsTypeOptionItem,
  SaveReportTemplateDto,
  TemplateValidationResult,
  BalanceCheckResult,
} from "../types/reportTemplate";
import { validateFormula, detectCircularReferences } from "../lib/formulaEvaluator";

const STORAGE_KEY_PREFIX = "pakiza_report_template_v1_";
const USED_CODES_KEY_PREFIX = "pakiza_used_codes_v1_";

export const DEFAULT_ACCOUNTS_TYPES: AccountsTypeOptionItem[] = [
  // Income - Operating
  { id: "act-inc-1", group: "INCOME - OPERATING INCOME", class: "INCOME", name: "Sales Revenue", requiresDetails: false },
  { id: "act-inc-2", group: "INCOME - OPERATING INCOME", class: "INCOME", name: "Service Revenue", requiresDetails: false },
  { id: "act-inc-3", group: "INCOME - OPERATING INCOME", class: "INCOME", name: "Others Operating Income", requiresDetails: false },
  { id: "act-inc-unm-1", group: "INCOME - OPERATING INCOME", class: "INCOME", name: "Export Cash Incentive / Rebates", requiresDetails: false },

  // Income - Non-Operating
  { id: "act-inc-4", group: "INCOME - NON OPERATING INCOME", class: "INCOME", name: "Exchange Gain/Loss", requiresDetails: false },
  { id: "act-inc-5", group: "INCOME - NON OPERATING INCOME", class: "INCOME", name: "Revenue from Scraps/Wastage Sales", requiresDetails: false },
  { id: "act-inc-6", group: "INCOME - NON OPERATING INCOME", class: "INCOME", name: "Others Non-Operating Income", requiresDetails: false },

  // Expenses - Direct
  { id: "act-exp-1", group: "EXPENSES - DIRECT EXPENSES", class: "EXPENSE", name: "Cost of Revenue", requiresDetails: true, detailsLabel: "(Details Req.)" },
  { id: "act-exp-2", group: "EXPENSES - DIRECT EXPENSES", class: "EXPENSE", name: "Depreciation Direct", requiresDetails: false },
  { id: "act-exp-3", group: "EXPENSES - DIRECT EXPENSES", class: "EXPENSE", name: "Others Direct Expenses", requiresDetails: false },

  // Expenses - Indirect
  { id: "act-exp-4", group: "EXPENSES - INDIRECT EXPENSES", class: "EXPENSE", name: "Administrative Expenses", requiresDetails: false },
  { id: "act-exp-5", group: "EXPENSES - INDIRECT EXPENSES", class: "EXPENSE", name: "Selling and Distribution Expenses", requiresDetails: false },
  { id: "act-exp-6", group: "EXPENSES - INDIRECT EXPENSES", class: "EXPENSE", name: "Financial Expenses", requiresDetails: false },
  { id: "act-exp-7", group: "EXPENSES - INDIRECT EXPENSES", class: "EXPENSE", name: "Depreciation Indirect", requiresDetails: false },
  { id: "act-exp-8", group: "EXPENSES - INDIRECT EXPENSES", class: "EXPENSE", name: "Others Indirect Expenses", requiresDetails: false },
  { id: "act-exp-unm-1", group: "EXPENSES - INDIRECT EXPENSES", class: "EXPENSE", name: "Research & Development Expense", requiresDetails: false },

  // Expenses - Tax
  { id: "act-exp-9", group: "EXPENSES - TAXATION", class: "EXPENSE", name: "Income Tax", requiresDetails: false },

  // Assets - Non-Current Assets
  { id: "act-ast-1", group: "ASSETS - NON-CURRENT ASSETS", class: "ASSET", name: "Tangible Assets", requiresDetails: false },
  { id: "act-ast-2", group: "ASSETS - NON-CURRENT ASSETS", class: "ASSET", name: "Intangible Assets", requiresDetails: false },
  { id: "act-ast-3", group: "ASSETS - NON-CURRENT ASSETS", class: "ASSET", name: "Others Non-Current Assets", requiresDetails: false },
  { id: "act-ast-4", group: "ASSETS - NON-CURRENT ASSETS", class: "ASSET", name: "Accumulated Depreciation", requiresDetails: false },

  // Assets - Current Assets
  { id: "act-ast-5", group: "ASSETS - CURRENT ASSETS", class: "ASSET", name: "Trade & Others Receivable", requiresDetails: true, detailsLabel: "(Details Req.)" },
  { id: "act-ast-6", group: "ASSETS - CURRENT ASSETS", class: "ASSET", name: "Cash & Cash Equivalent", requiresDetails: false },
  { id: "act-ast-7", group: "ASSETS - CURRENT ASSETS", class: "ASSET", name: "Inventory", requiresDetails: false },
  { id: "act-ast-8", group: "ASSETS - CURRENT ASSETS", class: "ASSET", name: "Advance, Deposit & Prepayments", requiresDetails: false },
  { id: "act-ast-9", group: "ASSETS - CURRENT ASSETS", class: "ASSET", name: "Inter Company Current Accounts", requiresDetails: false },
  { id: "act-ast-10", group: "ASSETS - CURRENT ASSETS", class: "ASSET", name: "Others Current Assets", requiresDetails: false },

  // Owners Equity - Share Equity
  { id: "act-eqt-1", group: "OWNERS EQUITY - SHARE EQUITY", class: "EQUITY", name: "Share Equity", requiresDetails: false },
  { id: "act-eqt-2", group: "OWNERS EQUITY - SHARE EQUITY", class: "EQUITY", name: "Reserve & Surplus", requiresDetails: false },
  { id: "act-eqt-3", group: "OWNERS EQUITY - SHARE EQUITY", class: "EQUITY", name: "Earnings", requiresDetails: false },

  // Liabilities - Non-Current Liabilities
  { id: "act-lib-1", group: "LIABILITIES - NON-CURRENT LIABILITIES", class: "LIABILITY", name: "Long Term Loan", requiresDetails: false },
  { id: "act-lib-2", group: "LIABILITIES - NON-CURRENT LIABILITIES", class: "LIABILITY", name: "Others Non-Current Liabilities", requiresDetails: false },

  // Liabilities - Current Liabilities
  { id: "act-lib-3", group: "LIABILITIES - CURRENT LIABILITIES", class: "LIABILITY", name: "Trade and Other Payables", requiresDetails: true, detailsLabel: "(Details Req.)" },
  { id: "act-lib-4", group: "LIABILITIES - CURRENT LIABILITIES", class: "LIABILITY", name: "Clearing Accounts", requiresDetails: false },
  { id: "act-lib-5", group: "LIABILITIES - CURRENT LIABILITIES", class: "LIABILITY", name: "Deferred Income/Revenue", requiresDetails: false },
  { id: "act-lib-6", group: "LIABILITIES - CURRENT LIABILITIES", class: "LIABILITY", name: "Provision for Expenses", requiresDetails: false },
  { id: "act-lib-7", group: "LIABILITIES - CURRENT LIABILITIES", class: "LIABILITY", name: "Accrued Liabilities", requiresDetails: false },
  { id: "act-lib-8", group: "LIABILITIES - CURRENT LIABILITIES", class: "LIABILITY", name: "Short Term Loan", requiresDetails: false },
  { id: "act-lib-9", group: "LIABILITIES - CURRENT LIABILITIES", class: "LIABILITY", name: "Others Current Liabilities", requiresDetails: false },
];

export const SEED_COMPREHENSIVE_INCOME_STATEMENT: ReportTemplateRowItem[] = [
  // A Operating Income: 1+2+3
  { id: "r-1", rowType: "HEAD", code: "A", label: "Operating Income", formula: "1+2+3", sortOrder: 1 },
  { id: "r-2", rowType: "SUBHEAD", code: "1", label: "Sales Revenue", parentCode: "A", accountsTypeId: "act-inc-1", sortOrder: 2 },
  { id: "r-3", rowType: "SUBHEAD", code: "2", label: "Service Revenue", parentCode: "A", accountsTypeId: "act-inc-2", sortOrder: 3 },
  { id: "r-4", rowType: "SUBHEAD", code: "3", label: "Others Operating Income", parentCode: "A", accountsTypeId: "act-inc-3", sortOrder: 4 },

  // B Less Cost of Goods: 4+5+6
  { id: "r-5", rowType: "HEAD", code: "B", label: "Less Cost of Goods", formula: "4+5+6", sortOrder: 5 },
  { id: "r-6", rowType: "SUBHEAD", code: "4", label: "Cost of Revenue", parentCode: "B", accountsTypeId: "act-exp-1", sortOrder: 6 },
  { id: "r-7", rowType: "SUBHEAD", code: "5", label: "Depreciation Direct", parentCode: "B", accountsTypeId: "act-exp-2", sortOrder: 7 },
  { id: "r-8", rowType: "SUBHEAD", code: "6", label: "Others Direct Expenses", parentCode: "B", accountsTypeId: "act-exp-3", sortOrder: 8 },

  // C Gross Profit: A-B
  { id: "r-9", rowType: "HEAD", code: "C", label: "Gross Profit", formula: "A-B", sortOrder: 9 },

  // D Add Non Operating Income: 7+8+9
  { id: "r-10", rowType: "HEAD", code: "D", label: "Add Non Operating Income", formula: "7+8+9", sortOrder: 10 },
  { id: "r-11", rowType: "SUBHEAD", code: "7", label: "Exchange Gain/Loss", parentCode: "D", accountsTypeId: "act-inc-4", sortOrder: 11 },
  { id: "r-12", rowType: "SUBHEAD", code: "8", label: "Revenue from Scraps/Wastage Sales", parentCode: "D", accountsTypeId: "act-inc-5", sortOrder: 12 },
  { id: "r-13", rowType: "SUBHEAD", code: "9", label: "Others Non-Operating Income", parentCode: "D", accountsTypeId: "act-inc-6", sortOrder: 13 },

  // E Less Indirect Expenses: 10+11+12+13+14
  { id: "r-14", rowType: "HEAD", code: "E", label: "Less Indirect Expenses", formula: "10+11+12+13+14", sortOrder: 14 },
  { id: "r-15", rowType: "SUBHEAD", code: "10", label: "Administrative Expenses", parentCode: "E", accountsTypeId: "act-exp-4", sortOrder: 15 },
  { id: "r-16", rowType: "SUBHEAD", code: "11", label: "Selling and Distribution Expenses", parentCode: "E", accountsTypeId: "act-exp-5", sortOrder: 16 },
  { id: "r-17", rowType: "SUBHEAD", code: "12", label: "Financial Expenses", parentCode: "E", accountsTypeId: "act-exp-6", sortOrder: 17 },
  { id: "r-18", rowType: "SUBHEAD", code: "13", label: "Depreciation Indirect", parentCode: "E", accountsTypeId: "act-exp-7", sortOrder: 18 },
  { id: "r-19", rowType: "SUBHEAD", code: "14", label: "Others Indirect Expenses", parentCode: "E", accountsTypeId: "act-exp-8", sortOrder: 19 },

  // F Net Profit Before Tax: C+D-E
  { id: "r-20", rowType: "HEAD", code: "F", label: "Net Profit Before Tax", formula: "C+D-E", sortOrder: 20 },

  // G Less Tax: 15
  { id: "r-21", rowType: "HEAD", code: "G", label: "Less Tax", formula: "15", sortOrder: 21 },
  { id: "r-22", rowType: "SUBHEAD", code: "15", label: "Income Tax", parentCode: "G", accountsTypeId: "act-exp-9", sortOrder: 22 },

  // H Net Profit After Tax: F-G
  { id: "r-23", rowType: "HEAD", code: "H", label: "Net Profit After Tax", isClosed: true, formula: "F-G", sortOrder: 23 },
];

export const SEED_SUMMARY_INCOME_STATEMENT: ReportTemplateRowItem[] = [
  // A Income (7 subheads)
  { id: "sr-1", rowType: "HEAD", code: "A", label: "Income", formula: "", sortOrder: 1 },
  { id: "sr-2", rowType: "SUBHEAD", code: "1", label: "Sales Revenue", parentCode: "A", accountsTypeId: "act-inc-1", sortOrder: 2 },
  { id: "sr-3", rowType: "SUBHEAD", code: "2", label: "Service Revenue", parentCode: "A", accountsTypeId: "act-inc-2", sortOrder: 3 },
  { id: "sr-4", rowType: "SUBHEAD", code: "3", label: "Others Operating Income", parentCode: "A", accountsTypeId: "act-inc-3", sortOrder: 4 },
  { id: "sr-5", rowType: "SUBHEAD", code: "4", label: "Export Cash Incentive / Rebates", parentCode: "A", accountsTypeId: "act-inc-unm-1", sortOrder: 5 },
  { id: "sr-6", rowType: "SUBHEAD", code: "5", label: "Exchange Gain/Loss", parentCode: "A", accountsTypeId: "act-inc-4", sortOrder: 6 },
  { id: "sr-7", rowType: "SUBHEAD", code: "6", label: "Revenue from Scraps/Wastage Sales", parentCode: "A", accountsTypeId: "act-inc-5", sortOrder: 7 },
  { id: "sr-8", rowType: "SUBHEAD", code: "7", label: "Others Non-Operating Income", parentCode: "A", accountsTypeId: "act-inc-6", sortOrder: 8 },

  // B Expenses (9 subheads)
  { id: "sr-9", rowType: "HEAD", code: "B", label: "Expenses", formula: "", sortOrder: 9 },
  { id: "sr-10", rowType: "SUBHEAD", code: "8", label: "Cost of Revenue", parentCode: "B", accountsTypeId: "act-exp-1", sortOrder: 10 },
  { id: "sr-11", rowType: "SUBHEAD", code: "9", label: "Depreciation Direct", parentCode: "B", accountsTypeId: "act-exp-2", sortOrder: 11 },
  { id: "sr-12", rowType: "SUBHEAD", code: "10", label: "Others Direct Expenses", parentCode: "B", accountsTypeId: "act-exp-3", sortOrder: 12 },
  { id: "sr-13", rowType: "SUBHEAD", code: "11", label: "Administrative Expenses", parentCode: "B", accountsTypeId: "act-exp-4", sortOrder: 13 },
  { id: "sr-14", rowType: "SUBHEAD", code: "12", label: "Selling and Distribution Expenses", parentCode: "B", accountsTypeId: "act-exp-5", sortOrder: 14 },
  { id: "sr-15", rowType: "SUBHEAD", code: "13", label: "Financial Expenses", parentCode: "B", accountsTypeId: "act-exp-6", sortOrder: 15 },
  { id: "sr-16", rowType: "SUBHEAD", code: "14", label: "Depreciation Indirect", parentCode: "B", accountsTypeId: "act-exp-7", sortOrder: 16 },
  { id: "sr-17", rowType: "SUBHEAD", code: "15", label: "Others Indirect Expenses", parentCode: "B", accountsTypeId: "act-exp-8", sortOrder: 17 },
  { id: "sr-18", rowType: "SUBHEAD", code: "16", label: "Research & Development Expense", parentCode: "B", accountsTypeId: "act-exp-unm-1", sortOrder: 18 },

  // C Profit/Loss Before Tax
  { id: "sr-19", rowType: "HEAD", code: "C", label: "Profit/Loss Before Tax", formula: "A-B", sortOrder: 19 },

  // D Tax (1 subhead)
  { id: "sr-20", rowType: "HEAD", code: "D", label: "Tax", formula: "17", sortOrder: 20 },
  { id: "sr-21", rowType: "SUBHEAD", code: "17", label: "Income Tax", parentCode: "D", accountsTypeId: "act-exp-9", sortOrder: 21 },

  // E Profit/Loss After Tax
  { id: "sr-22", rowType: "HEAD", code: "E", label: "Profit/Loss After Tax", isClosed: true, formula: "C-D", sortOrder: 22 },
];

export const SEED_BALANCE_SHEET_POSITION: ReportTemplateRowItem[] = [
  // A Non-Current Assets (Assets): 1+2+3+4
  { id: "bs-1", rowType: "HEAD", code: "A", label: "Non-Current Assets", side: "ASSET", formula: "1+2+3+4", sortOrder: 1 },
  { id: "bs-2", rowType: "SUBHEAD", code: "1", label: "Tangible Assets", parentCode: "A", accountsTypeId: "act-ast-1", sortOrder: 2 },
  { id: "bs-3", rowType: "SUBHEAD", code: "2", label: "Intangible Assets", parentCode: "A", accountsTypeId: "act-ast-2", sortOrder: 3 },
  { id: "bs-4", rowType: "SUBHEAD", code: "3", label: "Others Non-Current Assets", parentCode: "A", accountsTypeId: "act-ast-3", sortOrder: 4 },
  { id: "bs-5", rowType: "SUBHEAD", code: "4", label: "Accumulated Depreciation", parentCode: "A", accountsTypeId: "act-ast-4", sortOrder: 5 },

  // B Current Assets (Assets): 5+6+7+8+9+10
  { id: "bs-6", rowType: "HEAD", code: "B", label: "Current Assets", side: "ASSET", formula: "5+6+7+8+9+10", sortOrder: 6 },
  { id: "bs-7", rowType: "SUBHEAD", code: "5", label: "Trade & Others Receivable", parentCode: "B", accountsTypeId: "act-ast-5", sortOrder: 7 },
  { id: "bs-8", rowType: "SUBHEAD", code: "6", label: "Cash & Cash Equivalent", parentCode: "B", accountsTypeId: "act-ast-6", sortOrder: 8 },
  { id: "bs-9", rowType: "SUBHEAD", code: "7", label: "Inventory", parentCode: "B", accountsTypeId: "act-ast-7", sortOrder: 9 },
  { id: "bs-10", rowType: "SUBHEAD", code: "8", label: "Advance, Deposit & Prepayments", parentCode: "B", accountsTypeId: "act-ast-8", sortOrder: 10 },
  { id: "bs-11", rowType: "SUBHEAD", code: "9", label: "Inter Company Current Accounts", parentCode: "B", accountsTypeId: "act-ast-9", sortOrder: 11 },
  { id: "bs-12", rowType: "SUBHEAD", code: "10", label: "Others Current Assets", parentCode: "B", accountsTypeId: "act-ast-10", sortOrder: 12 },

  // C Total Assets: A+B
  { id: "bs-13", rowType: "HEAD", code: "C", label: "Total Assets", side: "ASSET", isClosed: true, formula: "A+B", sortOrder: 13 },

  // D Equity (Equity): 11+12+13+14
  { id: "bs-14", rowType: "HEAD", code: "D", label: "Equity", side: "EQUITY", formula: "11+12+13+14", sortOrder: 14 },
  { id: "bs-15", rowType: "SUBHEAD", code: "11", label: "Share Equity", parentCode: "D", accountsTypeId: "act-eqt-1", sortOrder: 15 },
  { id: "bs-16", rowType: "SUBHEAD", code: "12", label: "Reserve & Surplus", parentCode: "D", accountsTypeId: "act-eqt-2", sortOrder: 16 },
  { id: "bs-17", rowType: "SUBHEAD", code: "13", label: "Earnings", parentCode: "D", accountsTypeId: "act-eqt-3", sortOrder: 17 },
  { id: "bs-18", rowType: "SYSTEM", code: "14", label: "Profit / (Loss) not yet closed to equity", parentCode: "D", sortOrder: 18 },

  // E Non-Current Liabilities (Liabilities): 15+16
  { id: "bs-19", rowType: "HEAD", code: "E", label: "Non-Current Liabilities", side: "LIABILITY", formula: "15+16", sortOrder: 19 },
  { id: "bs-20", rowType: "SUBHEAD", code: "15", label: "Long Term Loan", parentCode: "E", accountsTypeId: "act-lib-1", sortOrder: 20 },
  { id: "bs-21", rowType: "SUBHEAD", code: "16", label: "Others Non-Current Liabilities", parentCode: "E", accountsTypeId: "act-lib-2", sortOrder: 21 },

  // F Current Liabilities (Liabilities): 17+18+19+20+21+22+23
  { id: "bs-22", rowType: "HEAD", code: "F", label: "Current Liabilities", side: "LIABILITY", formula: "17+18+19+20+21+22+23", sortOrder: 22 },
  { id: "bs-23", rowType: "SUBHEAD", code: "17", label: "Trade and Other Payables", parentCode: "F", accountsTypeId: "act-lib-3", sortOrder: 23 },
  { id: "bs-24", rowType: "SUBHEAD", code: "18", label: "Clearing Accounts", parentCode: "F", accountsTypeId: "act-lib-4", sortOrder: 24 },
  { id: "bs-25", rowType: "SUBHEAD", code: "19", label: "Deferred Income/Revenue", parentCode: "F", accountsTypeId: "act-lib-5", sortOrder: 25 },
  { id: "bs-26", rowType: "SUBHEAD", code: "20", label: "Provision for Expenses", parentCode: "F", accountsTypeId: "act-lib-6", sortOrder: 26 },
  { id: "bs-27", rowType: "SUBHEAD", code: "21", label: "Accrued Liabilities", parentCode: "F", accountsTypeId: "act-lib-7", sortOrder: 27 },
  { id: "bs-28", rowType: "SUBHEAD", code: "22", label: "Short Term Loan", parentCode: "F", accountsTypeId: "act-lib-8", sortOrder: 28 },
  { id: "bs-29", rowType: "SUBHEAD", code: "23", label: "Others Current Liabilities", parentCode: "F", accountsTypeId: "act-lib-9", sortOrder: 29 },

  // G Total Liabilities: E+F
  { id: "bs-30", rowType: "HEAD", code: "G", label: "Total Liabilities", side: "LIABILITY", formula: "E+F", sortOrder: 30 },

  // H Total Equity and Liabilities: D+G
  { id: "bs-31", rowType: "HEAD", code: "H", label: "Total Equity and Liabilities", side: "EQUITY", isClosed: true, formula: "D+G", sortOrder: 31 },
];

export const SEED_BALANCE_SHEET_SUMMARY: ReportTemplateRowItem[] = [
  { id: "bss-1", rowType: "HEAD", code: "A", label: "Non-Current Assets", side: "ASSET", formula: "", sortOrder: 1 },
  { id: "bss-2", rowType: "HEAD", code: "B", label: "Current Assets", side: "ASSET", formula: "", sortOrder: 2 },
  { id: "bss-3", rowType: "HEAD", code: "C", label: "Total Assets", side: "ASSET", isClosed: true, formula: "A+B", sortOrder: 3 },
  { id: "bss-4", rowType: "HEAD", code: "D", label: "Equity", side: "EQUITY", formula: "", sortOrder: 4 },
  { id: "bss-5", rowType: "HEAD", code: "E", label: "Non-Current Liabilities", side: "LIABILITY", formula: "", sortOrder: 5 },
  { id: "bss-6", rowType: "HEAD", code: "F", label: "Current Liabilities", side: "LIABILITY", formula: "", sortOrder: 6 },
  { id: "bss-7", rowType: "HEAD", code: "G", label: "Total Liabilities", side: "LIABILITY", formula: "E+F", sortOrder: 7 },
  { id: "bss-8", rowType: "HEAD", code: "H", label: "Total Equity and Liabilities", side: "EQUITY", isClosed: true, formula: "D+G", sortOrder: 8 },
];

export const ReportTemplateFrontendService = {
  getStorageKey(companyId: string, reportKey: ReportKey, reportType: ReportType): string {
    return `${STORAGE_KEY_PREFIX}${companyId}_${reportKey}_${reportType}`;
  },

  getUsedCodesKey(companyId: string, reportKey: ReportKey, reportType: ReportType): string {
    return `${USED_CODES_KEY_PREFIX}${companyId}_${reportKey}_${reportType}`;
  },

  getUsedCodes(companyId: string, reportKey: ReportKey, reportType: ReportType): { heads: string[]; subheads: number[] } {
    if (typeof window === "undefined") return { heads: [], subheads: [] };
    const raw = localStorage.getItem(this.getUsedCodesKey(companyId, reportKey, reportType));
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        // ignore parse errors
      }
    }
    // Default seed used codes
    if (reportKey === "BALANCE_SHEET") {
      if (reportType === "POSITION") {
        return {
          heads: ["A", "B", "C", "D", "E", "F", "G", "H"],
          subheads: Array.from({ length: 23 }, (_, i) => i + 1),
        };
      }
      return {
        heads: ["A", "B", "C", "D", "E", "F", "G", "H"],
        subheads: [],
      };
    }
    if (reportType === "COMPREHENSIVE") {
      return {
        heads: ["A", "B", "C", "D", "E", "F", "G", "H"],
        subheads: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      };
    }
    return {
      heads: ["A", "B", "C", "D", "E"],
      subheads: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
    };
  },

  recordUsedCode(companyId: string, reportKey: ReportKey, reportType: ReportType, code: string, rowType: RowType) {
    if (typeof window === "undefined") return;
    const current = this.getUsedCodes(companyId, reportKey, reportType);
    if (rowType === "HEAD") {
      if (!current.heads.includes(code.toUpperCase())) {
        current.heads.push(code.toUpperCase());
      }
    } else {
      const num = parseInt(code, 10);
      if (!isNaN(num) && !current.subheads.includes(num)) {
        current.subheads.push(num);
      }
    }
    localStorage.setItem(this.getUsedCodesKey(companyId, reportKey, reportType), JSON.stringify(current));
  },

  getNextHeadCode(companyId: string, reportKey: ReportKey, reportType: ReportType, currentRows: ReportTemplateRowItem[]): string {
    const used = this.getUsedCodes(companyId, reportKey, reportType);
    const existing = new Set<string>(used.heads);
    currentRows.forEach((r) => {
      if (r.rowType === "HEAD") existing.add(r.code.toUpperCase());
    });

    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (let i = 0; i < alphabet.length; i++) {
      const char = alphabet[i];
      if (!existing.has(char)) {
        return char;
      }
    }
    // AA, AB, AC...
    for (let i = 0; i < alphabet.length; i++) {
      for (let j = 0; j < alphabet.length; j++) {
        const combo = `${alphabet[i]}${alphabet[j]}`;
        if (!existing.has(combo)) {
          return combo;
        }
      }
    }
    return "X";
  },

  getNextSubheadCode(companyId: string, reportKey: ReportKey, reportType: ReportType, currentRows: ReportTemplateRowItem[]): string {
    const used = this.getUsedCodes(companyId, reportKey, reportType);
    const existing = new Set<number>(used.subheads);
    currentRows.forEach((r) => {
      if (r.rowType === "SUBHEAD" || r.rowType === "SYSTEM") {
        const num = parseInt(r.code, 10);
        if (!isNaN(num)) existing.add(num);
      }
    });

    let next = 1;
    while (existing.has(next)) {
      next++;
    }
    return String(next);
  },

  getSeedRowsAndTitle(reportKey: ReportKey, reportType: ReportType): { rows: ReportTemplateRowItem[]; title: string } {
    if (reportKey === "BALANCE_SHEET") {
      if (reportType === "SUMMARY") {
        return {
          rows: JSON.parse(JSON.stringify(SEED_BALANCE_SHEET_SUMMARY)),
          title: "Summary Balance Sheet",
        };
      }
      return {
        rows: JSON.parse(JSON.stringify(SEED_BALANCE_SHEET_POSITION)),
        title: "Statement of Financial Position",
      };
    }
    if (reportType === "SUMMARY") {
      return {
        rows: JSON.parse(JSON.stringify(SEED_SUMMARY_INCOME_STATEMENT)),
        title: "Summary Statement of Comprehensive Income",
      };
    }
    return {
      rows: JSON.parse(JSON.stringify(SEED_COMPREHENSIVE_INCOME_STATEMENT)),
      title: "Statement of Comprehensive Income",
    };
  },

  async getTemplate(
    companyId: string = "c-1",
    reportKey: ReportKey = "INCOME_STATEMENT",
    reportType: ReportType = "COMPREHENSIVE"
  ): Promise<{ template: ReportTemplateItem; validation: TemplateValidationResult }> {
    const k = this.getStorageKey(companyId, reportKey, reportType);
    let template: ReportTemplateItem | null = null;
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem(k);
      if (raw) {
        try {
          template = JSON.parse(raw);
        } catch {
          // ignore parse errors
        }
      }
    }

    if (
      !template ||
      (template.isDefaultSeed && reportKey === "INCOME_STATEMENT" && reportType === "SUMMARY" && template.rows.length === 8) ||
      (template.isDefaultSeed && !template.rows.some((r) => r.isClosed))
    ) {
      const now = new Date().toISOString();
      const seed = this.getSeedRowsAndTitle(reportKey, reportType);

      template = {
        id: `tpl-${companyId}-${reportKey.toLowerCase()}-${reportType.toLowerCase()}`,
        companyId,
        reportKey,
        reportType,
        title: seed.title,
        version: 1,
        isDefaultSeed: true,
        updatedBy: "SYSTEM",
        createdAt: now,
        updatedAt: now,
        rows: seed.rows,
      };

      if (typeof window !== "undefined") {
        localStorage.setItem(k, JSON.stringify(template));
      }
    }

    // Populate AccountsType names for display
    const classes = reportKey === "BALANCE_SHEET" ? ["ASSET", "LIABILITY", "EQUITY"] : ["INCOME", "EXPENSE"];
    const options = await this.getAccountsTypeOptions(classes);
    const optMap = new Map<string, AccountsTypeOptionItem>();
    options.forEach((o) => optMap.set(o.id, o));

    const finalTemplate: ReportTemplateItem = template!;
    finalTemplate.rows.forEach((r) => {
      if (r.rowType === "SUBHEAD" && r.accountsTypeId) {
        const found = optMap.get(r.accountsTypeId);
        if (found) {
          r.accountsTypeName = found.name;
        }
      }
    });

    const validation = this.validateTemplate(finalTemplate.rows, reportKey);
    return { template: finalTemplate, validation };
  },

  async saveTemplate(
    companyId: string = "c-1",
    reportKey: ReportKey = "INCOME_STATEMENT",
    reportType: ReportType = "COMPREHENSIVE",
    dto: SaveReportTemplateDto,
    updatedBy: string = "Riazul Islam"
  ): Promise<{ template: ReportTemplateItem; validation: TemplateValidationResult }> {
    const k = this.getStorageKey(companyId, reportKey, reportType);
    const now = new Date().toISOString();

    const existingRes = await this.getTemplate(companyId, reportKey, reportType);
    const existing = existingRes.template;

    const validation = this.validateTemplate(dto.rows, reportKey);
    if (!validation.isValid) {
      throw new Error(`Validation failed: ${validation.errors.join("; ")}`);
    }

    // Record newly added codes into used codes history so deleted ones are never reused
    dto.rows.forEach((r) => {
      this.recordUsedCode(companyId, reportKey, reportType, r.code, r.rowType);
    });

    const updatedTemplate: ReportTemplateItem = {
      ...existing,
      title: dto.title.trim(),
      version: existing.version + 1,
      isDefaultSeed: false,
      updatedBy,
      updatedAt: now,
      rows: dto.rows.map((r, idx) => ({
        id: r.id || `r-${Date.now()}-${idx}`,
        rowType: r.rowType,
        code: r.code.trim(),
        label: r.label.trim(),
        parentCode: r.parentCode?.trim(),
        side: r.side,
        isClosed: Boolean(r.isClosed),
        accountsTypeId: r.accountsTypeId,
        formula: r.formula?.trim(),
        sortOrder: r.sortOrder || idx + 1,
      })),
    };

    if (typeof window !== "undefined") {
      localStorage.setItem(k, JSON.stringify(updatedTemplate));
    }

    return { template: updatedTemplate, validation };
  },

  async resetTemplate(
    companyId: string = "c-1",
    reportKey: ReportKey = "INCOME_STATEMENT",
    reportType: ReportType = "COMPREHENSIVE",
    updatedBy: string = "Riazul Islam"
  ): Promise<{ template: ReportTemplateItem; validation: TemplateValidationResult }> {
    const k = this.getStorageKey(companyId, reportKey, reportType);
    const now = new Date().toISOString();
    const seed = this.getSeedRowsAndTitle(reportKey, reportType);

    const resetTemplate: ReportTemplateItem = {
      id: `tpl-${companyId}-${reportKey.toLowerCase()}-${reportType.toLowerCase()}`,
      companyId,
      reportKey,
      reportType,
      title: seed.title,
      version: 1,
      isDefaultSeed: true,
      updatedBy,
      createdAt: now,
      updatedAt: now,
      rows: seed.rows,
    };

    if (typeof window !== "undefined") {
      localStorage.setItem(k, JSON.stringify(resetTemplate));
      localStorage.removeItem(this.getUsedCodesKey(companyId, reportKey, reportType));
    }

    const validation = this.validateTemplate(resetTemplate.rows, reportKey);
    return { template: resetTemplate, validation };
  },

  async getAccountsTypeOptions(classes: string[] = ["INCOME", "EXPENSE"]): Promise<AccountsTypeOptionItem[]> {
    const normalizedSet = new Set(
      classes.map((c) => {
        const uc = c.toUpperCase().trim();
        if (uc === "ASSETS") return "ASSET";
        if (uc === "LIABILITIES") return "LIABILITY";
        if (uc === "EXPENSES") return "EXPENSE";
        return uc;
      })
    );
    return DEFAULT_ACCOUNTS_TYPES.filter((opt) => normalizedSet.has(opt.class));
  },

  validateTemplate(
    rows: {
      id?: string;
      rowType: RowType;
      code: string;
      label: string;
      parentCode?: string;
      side?: "ASSET" | "LIABILITY" | "EQUITY";
      accountsTypeId?: string;
      formula?: string;
      sortOrder?: number;
    }[],
    reportKey: ReportKey = "INCOME_STATEMENT"
  ): TemplateValidationResult {
    const errors: string[] = [];
    const warnings: { code: string; message: string }[] = [];

    if (!rows || rows.length === 0) {
      return { isValid: false, errors: ["Template must contain at least one row"], warnings: [] };
    }

    const headCodes = new Set<string>();
    const headSideMap = new Map<string, string>();
    const subheadCodes = new Set<string>();
    const mappedAccountsTypes = new Map<string, string[]>(); // accType -> row codes

    rows.forEach((r) => {
      const c = r.code.trim();
      if (r.rowType === "HEAD") {
        headCodes.add(c);
        if (r.side) headSideMap.set(c, r.side);
        if (reportKey === "BALANCE_SHEET" && !r.side) {
          errors.push(`Head '${r.label}' (${c}) must have a Balance Side (Assets, Liabilities, or Equity)`);
        }
      } else {
        subheadCodes.add(c);
        if (r.rowType === "SUBHEAD" && r.accountsTypeId) {
          const list = mappedAccountsTypes.get(r.accountsTypeId) || [];
          list.push(c);
          mappedAccountsTypes.set(r.accountsTypeId, list);
        }
      }
    });

    // Check subhead & SYSTEM parents
    rows.forEach((r) => {
      if (r.rowType === "SUBHEAD" || r.rowType === "SYSTEM") {
        if (!r.parentCode || !headCodes.has(r.parentCode)) {
          errors.push(`Sub head '${r.label}' (Code ${r.code}) must belong to an existing parent head`);
        } else if (r.rowType === "SYSTEM" && reportKey === "BALANCE_SHEET") {
          const parentSide = headSideMap.get(r.parentCode);
          if (parentSide !== "EQUITY") {
            errors.push(`System row '${r.label}' (Code ${r.code}) must be placed under an Equity head`);
          }
        }
      }
    });

    // Check unique accounts type mapping
    mappedAccountsTypes.forEach((codeList) => {
      if (codeList.length > 1) {
        errors.push(`Accounts Type is mapped multiple times (in rows: ${codeList.join(", ")})`);
      }
    });

    // Formula checks & dependencies
    const allAvailable = new Set<string>();
    headCodes.forEach((c) => allAvailable.add(c));
    subheadCodes.forEach((c) => allAvailable.add(c));
    const headDepsMap: Record<string, string[]> = {};

    rows.forEach((r) => {
      if (r.rowType === "HEAD") {
        let f = (r.formula || "").trim();
        if (!f) {
          const childCodes = rows
            .filter((sub) => (sub.rowType === "SUBHEAD" || sub.rowType === "SYSTEM") && sub.parentCode === r.code)
            .map((sub) => sub.code);
          f = childCodes.join("+");
        }

        if (f) {
          const v = validateFormula(f, allAvailable, r.code);
          if (!v.isValid) {
            errors.push(`Formula error in Head '${r.label}' (${r.code}): ${v.error}`);
          } else {
            headDepsMap[r.code] = v.dependencies.filter((d) => headCodes.has(d));
          }
        }
      }
    });

    // Cycle check
    const cycle = detectCircularReferences(headDepsMap);
    if (cycle.hasCycle) {
      errors.push(cycle.message || "Circular formula reference detected");
    }

    // Unmapped warnings
    const targetClasses = reportKey === "BALANCE_SHEET" ? ["ASSET", "LIABILITY", "EQUITY"] : ["INCOME", "EXPENSE"];
    DEFAULT_ACCOUNTS_TYPES.filter((opt) => targetClasses.includes(opt.class)).forEach((opt) => {
      if (!mappedAccountsTypes.has(opt.id)) {
        warnings.push({
          code: opt.id,
          message: `Unmapped ${opt.class} Accounts Type: '${opt.name}' (${opt.group})`,
        });
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  },

  async evaluateBalanceCheck(
    _companyId: string = "c-1",
    _reportType: ReportType = "POSITION",
    rows: ReportTemplateRowItem[],
    asOn: string = new Date().toISOString().split("T")[0]
  ): Promise<BalanceCheckResult> {
    const sampleLedger: Record<string, [number, number]> = {
      "act-ast-1": [1250000, 0],
      "act-ast-4": [0, 150000],
      "act-ast-5": [250000, 0],
      "act-ast-6": [350000, 0],
      "act-eqt-1": [0, 800000],
      "act-eqt-2": [0, 200000],
      "act-lib-1": [0, 300000],
      "act-lib-3": [0, 265000],
    };
    const unclosedProfitLoss = 135000;

    const headSideMap = new Map<string, string>();
    rows.forEach((r) => {
      if (r.rowType === "HEAD" && r.side) headSideMap.set(r.code, r.side);
    });

    let totalAssets = 0;
    let totalLiabilities = 0;
    let totalEquity = 0;
    const mapped = new Set<string>();

    rows.forEach((r) => {
      const side = headSideMap.get(r.parentCode || "");
      if (r.rowType === "SYSTEM") {
        if (side === "ASSET") totalAssets += unclosedProfitLoss;
        else if (side === "LIABILITY") totalLiabilities += unclosedProfitLoss;
        else totalEquity += unclosedProfitLoss;
      } else if (r.rowType === "SUBHEAD" && r.accountsTypeId) {
        mapped.add(r.accountsTypeId);
        const pair = sampleLedger[r.accountsTypeId] || [0, 0];
        if (side === "ASSET") {
          totalAssets += pair[0] - pair[1];
        } else if (side === "LIABILITY") {
          totalLiabilities += pair[1] - pair[0];
        } else {
          totalEquity += pair[1] - pair[0];
        }
      }
    });

    let unclassifiedAmount = 0;
    DEFAULT_ACCOUNTS_TYPES.filter((o) => ["ASSET", "LIABILITY", "EQUITY"].includes(o.class)).forEach((o) => {
      if (!mapped.has(o.id) && sampleLedger[o.id]) {
        const pair = sampleLedger[o.id];
        unclassifiedAmount += o.class === "ASSET" ? pair[0] - pair[1] : pair[1] - pair[0];
      }
    });

    const totalEquityAndLiabilities = totalEquity + totalLiabilities;
    const difference = totalAssets - totalEquityAndLiabilities;
    const isBalanced = Math.abs(difference) < 0.01;

    return {
      asOn,
      totalAssets,
      totalLiabilities,
      totalEquity,
      totalEquityAndLiabilities,
      unclosedProfitLoss,
      unclassifiedAmount,
      difference,
      isBalanced,
      message: isBalanced
        ? "Balanced: Total Assets equals Total Equity and Liabilities."
        : `Out of balance by ${difference.toFixed(2)} (usually due to an unmapped Accounts Type or wrong Balance Side).`,
    };
  },
};
