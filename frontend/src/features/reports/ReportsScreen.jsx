import { useState, useEffect } from "react";
import api from "../../api/client";
import { useExport } from "../../hooks/useExport";

const fmt = (n) => Number(n || 0).toLocaleString("ru-KZ") + " ₸";

// Быстрые диапазоны дат
function getRange(key) {
  const today = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  const todayStr = iso(today);
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  const weekAgo = new Date(today); weekAgo.setDate(today.getDate() - 6);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  return {
    today:     { from: todayStr,          to: todayStr },
    yesterday: { from: iso(yesterday),    to: iso(yesterday) },
    week:      { from: iso(weekAgo),      to: todayStr },
    month:     { from: iso(monthStart),   to: todayStr },
  }[key];
}

// ── Мини-бар-чарт ───────────────────────────────────────────────────────────

function SimpleBar({ label, value, max, color = "bg-blue-500" }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="flex items-center gap-3">
      <p className="text-sm text-gray-600 w-28 truncate flex-shrink-0">{label}</p>
      <div className="flex-1 bg-gray-100 rounded-full h-2">
        <div className={`${color} h-2 rounded-full`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-sm font-bold text-gray-800 w-28 text-right flex-shrink-0">
        {fmt(value)}
      </p>
    </div>
  );
}

// ── Главный экран отчётов ────────────────────────────────────────────────────

export default function ReportsScreen() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [preset, setPreset] = useState("today");
  const [dateFrom, setDateFrom] = useState(() => getRange("today").from);
  const [dateTo, setDateTo] = useState(() => getRange("today").to);
  const [todaySummary, setTodaySummary] = useState(null);
  const exporter = useExport();

  // Загружаем итог дня сразу
  useEffect(() => {
    api.get("/sales/today").then(({ data }) => setTodaySummary(data));
  }, []);

  const loadReport = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/finances/report", {
        params: { date_from: dateFrom, date_to: dateTo },
      });
      setReport(data);
    } finally {
      setLoading(false);
    }
  };

  const selectPreset = (key) => {
    const range = getRange(key);
    setPreset(key);
    setDateFrom(range.from);
    setDateTo(range.to);
  };

  useEffect(() => { loadReport(); }, [dateFrom, dateTo]);

  const EXPENSE_LABELS = {
    rent: "🏠 Аренда", internet: "📡 Интернет", salary: "👤 Зарплата",
    delivery: "🚚 Доставка", kaspi_fee: "💳 Kaspi", other: "📋 Прочее",
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Шапка */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">📊 Отчёты</h1>
      </div>

      <div className="p-4 max-w-2xl mx-auto space-y-4 pb-8">

        {/* Итог дня — всегда наверху */}
        {todaySummary && (
          <div className="bg-gradient-to-r from-blue-600 to-blue-500 rounded-2xl p-5 text-white">
            <p className="text-blue-100 text-sm font-medium mb-1">Сегодня</p>
            <p className="text-4xl font-bold mb-3">{fmt(todaySummary.revenue)}</p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-blue-200 text-xs">Прибыль</p>
                <p className="font-bold">{fmt(todaySummary.gross_profit)}</p>
              </div>
              <div>
                <p className="text-blue-200 text-xs">Продаж</p>
                <p className="font-bold">{todaySummary.sales_count}</p>
              </div>
              <div>
                <p className="text-blue-200 text-xs">Kaspi</p>
                <p className="font-bold">{fmt(todaySummary.kaspi_total)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Выбор периода */}
        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <p className="text-sm font-medium text-gray-700 mb-3">Период</p>
          <div className="grid grid-cols-4 gap-2 mb-3">
            {[
              { key: "today",     label: "Сегодня" },
              { key: "yesterday", label: "Вчера" },
              { key: "week",      label: "Неделя" },
              { key: "month",     label: "Месяц" },
            ].map((p) => (
              <button
                key={p.key}
                onClick={() => selectPreset(p.key)}
                className={`py-2 rounded-xl text-sm font-medium transition-all ${
                  preset === p.key
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Произвольный период */}
          <div className="flex gap-2 items-center">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPreset("custom"); }}
              className="flex-1 border-2 border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
            <span className="text-gray-400">—</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPreset("custom"); }}
              className="flex-1 border-2 border-gray-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Экспорт */}
        <div className="bg-white rounded-2xl border border-gray-100 p-4">
          <p className="text-sm font-medium text-gray-700 mb-3">Экспорт</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => exporter.exportSalesExcel(dateFrom, dateTo)}
              disabled={exporter.loading}
              className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 disabled:opacity-50 active:scale-95 transition-all"
            >
              <span>📊</span> Excel — продажи
            </button>
            <button
              onClick={() => exporter.exportFinancesExcel(dateFrom, dateTo)}
              disabled={exporter.loading}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 disabled:opacity-50 active:scale-95 transition-all"
            >
              <span>💰</span> Excel — финансы
            </button>
            <button
              onClick={() => exporter.exportProductsExcel()}
              disabled={exporter.loading}
              className="flex items-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-xl text-sm font-medium hover:bg-purple-700 disabled:opacity-50 active:scale-95 transition-all"
            >
              <span>🏪</span> Excel — товары
            </button>
            <button
              onClick={() => exporter.exportSalesCSV(dateFrom, dateTo)}
              disabled={exporter.loading}
              className="flex items-center gap-2 px-4 py-2.5 bg-gray-600 text-white rounded-xl text-sm font-medium hover:bg-gray-700 disabled:opacity-50 active:scale-95 transition-all"
            >
              <span>📋</span> CSV
            </button>
          </div>
          {exporter.loading && (
            <p className="text-sm text-gray-400 mt-2">Подготавливаем файл...</p>
          )}
        </div>

        {/* Результаты */}
        {loading && (
          <div className="text-center py-8 text-gray-400">Загружаем отчёт...</div>
        )}

        {report && !loading && (
          <>
            {/* Главные числа */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
                <p className="text-xs text-blue-600 font-medium mb-1">Выручка</p>
                <p className="text-2xl font-bold text-blue-700">{fmt(report.sales.revenue)}</p>
                <p className="text-xs text-blue-500 mt-1">{report.sales.count} продаж</p>
              </div>
              <div className={`border rounded-2xl p-4 ${
                report.profit.net >= 0
                  ? "bg-green-50 border-green-100"
                  : "bg-red-50 border-red-100"
              }`}>
                <p className={`text-xs font-medium mb-1 ${
                  report.profit.net >= 0 ? "text-green-600" : "text-red-600"
                }`}>
                  Чистая прибыль
                </p>
                <p className={`text-2xl font-bold ${
                  report.profit.net >= 0 ? "text-green-700" : "text-red-700"
                }`}>
                  {fmt(report.profit.net)}
                </p>
                <p className={`text-xs mt-1 ${
                  report.profit.net >= 0 ? "text-green-500" : "text-red-500"
                }`}>
                  валовая: {fmt(report.profit.gross)}
                </p>
              </div>
            </div>

            {/* Разбивка продаж */}
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
              <p className="font-bold text-gray-800 mb-4">Продажи</p>
              <div className="space-y-3">
                <SimpleBar
                  label="💵 Наличные"
                  value={report.sales.cash}
                  max={report.sales.revenue}
                  color="bg-green-500"
                />
                <SimpleBar
                  label="💳 Kaspi"
                  value={report.sales.kaspi}
                  max={report.sales.revenue}
                  color="bg-blue-500"
                />
              </div>
              <div className="mt-4 pt-3 border-t border-gray-100 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-gray-400">Себестоимость</p>
                  <p className="font-bold text-gray-800">
                    {fmt(report.sales.revenue - report.profit.gross - (-report.sales.kaspi_fees))}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400">Комиссия Kaspi</p>
                  <p className="font-bold text-red-600">{fmt(report.sales.kaspi_fees)}</p>
                </div>
              </div>
            </div>

            {/* Расходы по категориям */}
            {report.expenses.total > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 p-4">
                <div className="flex justify-between items-center mb-4">
                  <p className="font-bold text-gray-800">Расходы</p>
                  <p className="font-bold text-red-600">{fmt(report.expenses.total)}</p>
                </div>
                <div className="space-y-3">
                  {Object.entries(report.expenses.by_category).map(([cat, amount]) => (
                    <SimpleBar
                      key={cat}
                      label={EXPENSE_LABELS[cat] || cat}
                      value={amount}
                      max={report.expenses.total}
                      color="bg-red-400"
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Закупки */}
            {report.purchases.total > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 p-4 flex justify-between items-center">
                <div>
                  <p className="font-bold text-gray-800">📦 Закупки за период</p>
                  <p className="text-sm text-gray-400">вложено в товар</p>
                </div>
                <p className="font-bold text-xl text-gray-800">{fmt(report.purchases.total)}</p>
              </div>
            )}

            {/* Итоговая таблица P&L */}
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
              <p className="font-bold text-gray-800 mb-3">Итог периода</p>
              <div className="space-y-2">
                {[
                  { label: "Выручка",          value: report.sales.revenue,    plus: true },
                  { label: "Себестоимость",     value: -(report.sales.revenue - report.profit.gross + report.sales.kaspi_fees), plus: false },
                  { label: "Валовая прибыль",   value: report.profit.gross,     plus: true,  bold: true },
                  { label: "Расходы",           value: -report.expenses.total,  plus: false },
                  { label: "Чистая прибыль",    value: report.profit.net,       plus: report.profit.net >= 0, bold: true, large: true },
                ].map((row) => (
                  <div
                    key={row.label}
                    className={`flex justify-between items-center py-1.5 ${
                      row.large ? "border-t-2 border-gray-200 mt-2 pt-3" : ""
                    }`}
                  >
                    <p className={`${row.bold ? "font-bold" : "text-gray-600"} ${row.large ? "text-base" : "text-sm"}`}>
                      {row.label}
                    </p>
                    <p className={`font-bold ${row.large ? "text-xl" : "text-sm"} ${
                      row.value >= 0 ? "text-gray-900" : "text-red-500"
                    }`}>
                      {row.value < 0 ? "−" : ""}{fmt(Math.abs(row.value))}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
