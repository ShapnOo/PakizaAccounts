import React from "react";
import { useSearchParams } from "react-router-dom";
import ReportTemplateEditor from "../../components/report-customization/ReportTemplateEditor";
import type { ReportType } from "../../types/reportTemplate";

export const IncomeStatementCustomizePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const typeParam = searchParams.get("type")?.toUpperCase();
  const defaultReportType: ReportType =
    typeParam === "SUMMARY" ? "SUMMARY" : "COMPREHENSIVE";

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5 md:py-6">
      <ReportTemplateEditor
        reportKey="INCOME_STATEMENT"
        defaultReportType={defaultReportType}
        availableReportTypes={[
          { key: "COMPREHENSIVE", label: "Comprehensive Income Statement" },
          { key: "SUMMARY", label: "Summary Income Statement" },
        ]}
        pageTitle="Customize Income Statement"
        breadcrumbCategory="Accounts Configuration"
        breadcrumbSubCategory="Accounts Report Customization"
        breadcrumbItem="Income Statement"
        showCloseFlag={true}
      />
    </div>
  );
};

export default IncomeStatementCustomizePage;
