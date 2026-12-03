export type ReportKey = "INCOME_STATEMENT" | "BALANCE_SHEET" | "CASH_FLOW";

export type ReportType = "COMPREHENSIVE" | "SUMMARY" | "POSITION";

export type RowType = "HEAD" | "SUBHEAD" | "SYSTEM";

export type BalanceSide = "ASSET" | "LIABILITY" | "EQUITY";

export interface ReportTemplateRowItem {
  id: string;
  templateId?: string;
  rowType: RowType;
  code: string; // "A", "B", ... for HEAD; "1", "2", ... for SUBHEAD / SYSTEM
  label: string;
  parentCode?: string; // For SUBHEAD / SYSTEM, refers to HEAD code
  side?: BalanceSide; // ASSET, LIABILITY, EQUITY (used on Balance Sheet HEADs)
  isClosed?: boolean; // Marks head as closed with double-underline below amount in reporting view
  accountsTypeId?: string; // For SUBHEAD
  accountsTypeName?: string; // Formatted / populated label
  formula?: string; // For HEAD e.g. "1+2+3", "A+B"
  sortOrder: number;
}

export interface ReportTemplateItem {
  id: string;
  companyId: string;
  reportKey: ReportKey;
  reportType: ReportType;
  title: string;
  version: number;
  isDefaultSeed: boolean;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  rows: ReportTemplateRowItem[];
}

export interface ReportTemplateHistoryItem {
  id: string;
  templateId: string;
  companyId: string;
  reportKey: ReportKey;
  reportType: ReportType;
  title: string;
  version: number;
  updatedBy: string;
  rowsJson: string;
  createdAt: string;
}

export interface AccountsTypeOptionItem {
  id: string;
  group: string; // e.g. "INCOME - OPERATING INCOME"
  class: "INCOME" | "EXPENSE" | "ASSET" | "LIABILITY" | "EQUITY";
  name: string;
  requiresDetails?: boolean;
  detailsLabel?: string; // "(Details Req.)"
}

export interface TemplateValidationWarning {
  code: string;
  message: string;
}

export interface TemplateValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: TemplateValidationWarning[];
}

export interface FormulaValidationResult {
  isValid: boolean;
  error?: string;
  dependencies: string[];
}

export interface SaveReportTemplateDto {
  title: string;
  rows: {
    id?: string;
    rowType: RowType;
    code: string;
    label: string;
    parentCode?: string;
    side?: BalanceSide;
    isClosed?: boolean;
    accountsTypeId?: string;
    formula?: string;
    sortOrder: number;
  }[];
}

export interface BalanceCheckResult {
  asOn: string;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  totalEquityAndLiabilities: number;
  unclosedProfitLoss: number;
  unclassifiedAmount: number;
  difference: number;
  isBalanced: boolean;
  message: string;
}
