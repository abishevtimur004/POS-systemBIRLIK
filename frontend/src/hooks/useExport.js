import { useState } from "react";
import api from "../api/client";

export function useExport() {
  const [loading, setLoading] = useState(false);

  const download = async (url, params, filename) => {
    setLoading(true);
    try {
      const response = await api.get(url, {
        params,
        responseType: "blob",
      });
      const blob   = new Blob([response.data]);
      const link   = document.createElement("a");
      link.href    = URL.createObjectURL(blob);
      link.download = filename;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (e) {
      alert("Ошибка при экспорте");
    } finally {
      setLoading(false);
    }
  };

  const exportSalesExcel = (dateFrom, dateTo) =>
    download("/reports/excel/sales", { date_from: dateFrom, date_to: dateTo },
      `продажи_${dateFrom}_${dateTo}.xlsx`);

  const exportSalesCSV = (dateFrom, dateTo) =>
    download("/reports/csv/sales", { date_from: dateFrom, date_to: dateTo },
      `продажи_${dateFrom}_${dateTo}.csv`);

  const exportProductsExcel = () =>
    download("/reports/excel/products", {}, "товары_остатки.xlsx");

  const exportFinancesExcel = (dateFrom, dateTo) =>
    download("/reports/excel/finances", { date_from: dateFrom, date_to: dateTo },
      `финансы_${dateFrom}_${dateTo}.xlsx`);

  return { loading, exportSalesExcel, exportSalesCSV, exportProductsExcel, exportFinancesExcel };
}
