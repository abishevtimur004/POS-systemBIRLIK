import { useState, useEffect } from "react";
import api from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("ru-KZ") + " ₸";

export default function CashCloseScreen({ onClose }) {
  const [summary, setSummary]   = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [cashActual, setCashActual] = useState("");
  const [note, setNote]         = useState("");
  const [closing, setClosing]   = useState(false);
  const [closed, setClosed]     = useState(false);

  useEffect(() => {
    Promise.all([
      api.get("/sales/today"),
      api.get("/finances/expenses", {
        params: { limit: 100 },
      }),
    ]).then(([s, e]) => {
      setSummary(s.data);
      // Фильтруем только сегодняшние
      const today = new Date().toISOString().split("T")[0];
      setExpenses(e.data.filter((ex) => ex.expense_date === today));
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-white flex items-center justify-center z-50">
        <div className="text-center text-gray-400">
          <p className="text-4xl mb-3">🧾</p>
          <p>Считаем итог дня...</p>
        </div>
      </div>
    );
  }

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const netProfit = (summary?.gross_profit || 0) - totalExpenses;
  const cashDiff  = cashActual !== ""
    ? Number(cashActual) - (summary?.cash_total || 0)
    : null;

  const EXPENSE_LABELS = {
    rent: "Аренда", internet: "Интернет", salary: "Зарплата",
    delivery: "Доставка", kaspi_fee: "Kaspi", other: "Прочее",
  };

  const handleClose = async () => {
    setClosing(true);
    // В реальной системе здесь сохраняем запись закрытия кассы
    // Для MVP — просто отображаем результат
    setTimeout(() => {
      setClosed(true);
      setClosing(false);
    }, 800);
  };

  if (closed) {
    return (
      <div className="fixed inset-0 bg-white flex items-center justify-center z-50 p-6">
        <div className="text-center max-w-sm">
          <p className="text-6xl mb-4">✅</p>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Касса закрыта</h2>
          <p className="text-gray-500 mb-2">
            {new Date().toLocaleDateString("ru-KZ", {
              weekday: "long", day: "numeric", month: "long",
            })}
          </p>
          <div className="bg-gray-50 rounded-2xl p-5 mb-6 text-left space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-500">Выручка</span>
              <span className="font-bold">{fmt(summary.revenue)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Расходы</span>
              <span className="font-bold text-red-600">−{fmt(totalExpenses)}</span>
            </div>
            <div className="flex justify-between border-t border-gray-200 pt-2 mt-2">
              <span className="font-bold text-gray-800">Чистая прибыль</span>
              <span className={`font-bold text-xl ${netProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                {fmt(netProfit)}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-full py-4 bg-blue-600 text-white font-bold text-xl rounded-2xl hover:bg-blue-700"
          >
            Готово
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-white z-50 overflow-y-auto">
      {/* Шапка */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0">
        <h1 className="text-xl font-bold text-gray-900">🧾 Закрытие кассы</h1>
        <button onClick={onClose} className="text-gray-400 text-2xl hover:text-gray-600">×</button>
      </div>

      <div className="p-4 max-w-md mx-auto space-y-4 pb-8">
        {/* Дата */}
        <div className="text-center py-2">
          <p className="text-gray-500">
            {new Date().toLocaleDateString("ru-KZ", {
              weekday: "long", day: "numeric", month: "long", year: "numeric",
            })}
          </p>
        </div>

        {/* Продажи */}
        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4">
          <p className="font-bold text-blue-800 mb-3 text-base">💰 Продажи за день</p>
          <div className="space-y-2">
            <Row label="Всего продаж" value={`${summary.sales_count} чеков`} plain />
            <Row label="Выручка" value={fmt(summary.revenue)} color="blue" />
            <Row label="  💵 Наличные" value={fmt(summary.cash_total)} />
            <Row label="  💳 Kaspi" value={fmt(summary.kaspi_total)} />
            <Row label="Комиссия Kaspi" value={`−${fmt(summary.kaspi_fees)}`} color="red" />
            <Row label="Валовая прибыль" value={fmt(summary.gross_profit)} color="green" bold />
          </div>
        </div>

        {/* Расходы */}
        <div className="bg-red-50 border border-red-100 rounded-2xl p-4">
          <p className="font-bold text-red-800 mb-3">📋 Расходы за день</p>
          {expenses.length === 0 ? (
            <p className="text-red-400 text-sm text-center py-2">Расходов нет</p>
          ) : (
            <div className="space-y-1.5">
              {expenses.map((e) => (
                <div key={e.id} className="flex justify-between text-sm">
                  <span className="text-gray-600">
                    {EXPENSE_LABELS[e.category] || e.category}
                    {e.comment ? ` · ${e.comment}` : ""}
                  </span>
                  <span className="font-medium text-red-600">−{fmt(e.amount)}</span>
                </div>
              ))}
              <div className="border-t border-red-200 pt-2 mt-2 flex justify-between font-bold">
                <span>Итого расходов</span>
                <span className="text-red-600">−{fmt(totalExpenses)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Итог */}
        <div className={`rounded-2xl border p-4 ${
          netProfit >= 0 ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
        }`}>
          <div className="flex justify-between items-center">
            <p className="font-bold text-gray-800 text-base">Чистая прибыль за день</p>
            <p className={`text-3xl font-bold ${netProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
              {fmt(netProfit)}
            </p>
          </div>
        </div>

        {/* Проверка наличных */}
        <div className="bg-white border-2 border-gray-200 rounded-2xl p-4">
          <p className="font-bold text-gray-800 mb-3">🔢 Пересчёт наличных</p>
          <p className="text-sm text-gray-500 mb-2">
            По системе: <strong>{fmt(summary.cash_total)}</strong>
          </p>
          <input
            type="number"
            value={cashActual}
            onChange={(e) => setCashActual(e.target.value)}
            placeholder="Введите фактическую сумму"
            className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-xl font-bold outline-none focus:border-blue-500 mb-2"
          />
          {cashDiff !== null && (
            <div className={`text-center py-2 rounded-xl font-bold ${
              cashDiff === 0
                ? "bg-green-50 text-green-600"
                : cashDiff > 0
                ? "bg-blue-50 text-blue-600"
                : "bg-red-50 text-red-600"
            }`}>
              {cashDiff === 0
                ? "✅ Сходится точно"
                : cashDiff > 0
                ? `📈 Излишек: ${fmt(cashDiff)}`
                : `⚠️ Недостача: ${fmt(Math.abs(cashDiff))}`}
            </div>
          )}
        </div>

        {/* Заметка */}
        <div>
          <label className="text-sm text-gray-500 mb-1 block">Заметка к закрытию</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Необязательно..."
            rows={2}
            className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-sm outline-none focus:border-blue-500 resize-none"
          />
        </div>

        {/* Кнопка закрытия */}
        <button
          onClick={handleClose}
          disabled={closing}
          className="w-full py-5 bg-gray-900 text-white font-bold text-xl rounded-2xl hover:bg-gray-800 active:scale-98 transition-all disabled:opacity-50 shadow-lg"
        >
          {closing ? "Закрываем..." : "🔒 Закрыть кассу"}
        </button>
      </div>
    </div>
  );
}

// ── Строка в таблице ─────────────────────────────────────────────────────────

function Row({ label, value, color, bold, plain }) {
  const valueColor =
    color === "green" ? "text-green-700"
    : color === "red"   ? "text-red-600"
    : color === "blue"  ? "text-blue-700"
    : "text-gray-900";

  return (
    <div className="flex justify-between items-center">
      <span className="text-sm text-gray-600">{label}</span>
      <span className={`text-sm ${bold ? "font-bold text-base" : "font-medium"} ${plain ? "text-gray-500" : valueColor}`}>
        {value}
      </span>
    </div>
  );
}
