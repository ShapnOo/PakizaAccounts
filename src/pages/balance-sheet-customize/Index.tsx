import React from "react";
import { useSearchParams } from "react-router-dom";
import ReportTemplateEditor from "../../components/report-customization/ReportTemplateEditor";
import type { ReportType } from "../../types/reportTemplate";

export const BalanceSheetCustomizePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const typeParam = searchParams.get("type")?.toUpperCase();
  const defaultReportType: ReportType =
    typeParam === "SUMMARY" ? "SUMMARY" : "POSITION";

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5 md:py-6">
      <ReportTemplateEditor
        reportKey="BALANCE_SHEET"
        defaultReportType={defaultReportType}
        availableReportTypes={[
          { key: "POSITION", label: "Statement of Financial Position" },
          { key: "SUMMARY", label: "Summary Balance Sheet" },
        ]}
        pageTitle="Customize Balance Sheet"
        breadcrumbCategory="Accounts Configuration"
        breadcrumbSubCategory="Accounts Report Customization"
        breadcrumbItem="Balance Sheet"
        accountClasses={["ASSET", "LIABILITY", "EQUITY"]}
        showBalanceSide={true}
        showCloseFlag={true}
        showBalanceCheck={false}
        defaultSeedStatsText="31 rows: 8 heads and 23 sub heads"
      />
    </div>
  );
};

export default BalanceSheetCustomizePage;
