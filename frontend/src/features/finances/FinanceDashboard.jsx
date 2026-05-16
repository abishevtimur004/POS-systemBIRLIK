import { useState, useEffect } from "react";
import api from "../../api/client";

const fmt = (n) =>
  Number(n || 0).toLocaleString("ru-KZ", { minimumFractionDigits: 0 }) + " ₸";

const fmtNum = (n) => Number(n || 0).toLocaleString("ru-KZ");

// ── Карточка метрики ────────────────────────────────────────────────────────

function MetricCard({ label, value, sub, color = "gray", icon }) {
  const colors = {
    green:  "bg-green-50  border-green-100  text-green-700",
    red:    "bg-red-50    border-red-100    text-red-700",
    blue:   "bg-blue-50   border-blue-100   text-blue-700",
    purple: "bg-purple-50 border-purple-100 text-purple-700",
    gray:   "bg-gray-50   border-gray-100   text-gray-700",
  };
  return (
    <div className={`rounded-2xl border p-4 ${colors[color]}`}>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xl">{icon}</span>
        <p className="text-sm font-medium opacity-75">{label}</p>
      </div>
      <p className="text-2xl font-bold">{value}</p>
      {sub && <p className="text-xs mt-1 opacity-60">{sub}</p>}
    </div>
  );
}

// ── Прогресс-бар резерва ────────────────────────────────────────────────────

function ReserveBar({ reserve }) {
  const pct = Math.min(reserve.progress_pct, 100);
  return (
    <div className="py-3 border-b border-gray-100 last:border-0">
      <div className="flex justify-between items-center mb-1">
        <span className="font-medium text-gray-800 text-sm">{reserve.name}</span>
        <span className="text-sm font-bold text-gray-700">{fmt(reserve.current)}</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1 bg-gray-100 rounded-full h-2">
          <div
            className={`h-2 rounded-full transition-all ${
              pct >= 100 ? "bg-green-500" : pct >= 50 ? "bg-blue-500" : "bg-orange-400"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-xs text-gray-500 w-20 text-right">
          {fmt(reserve.target)} цель
        </span>
      </div>
      <p className="text-xs text-gray-400 mt-0.5">{pct.toFixed(0)}% накоплено</p>
    </div>
  );
}

// ── Карточка обязательного платежа ─────────────────────────────────────────

function ObligationCard({ ob, onPay }) {
  const urgentClass = ob.is_urgent
    ? "border-red-200 bg-red-50"
    : ob.days_left <= 14
    ? "border-orange-200 bg-orange-50"
    : "border-gray-100 bg-white";

  return (
    <div className={`rounded-2xl border p-4 ${urgentClass}`}>
      <div className="flex justify-between items-start mb-2">
        <div>
          <p className="font-bold text-gray-900">{ob.name}</p>
          <p className="text-sm text-gray-500">
            до {new Date(ob.due_date).toLocaleDateString("ru-KZ", {
              day: "numeric", month: "long",
            })}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-gray-900">{fmt(ob.amount)}</p>
          {ob.is_urgent && (
            <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full">
              срочно
            </span>
          )}
        </div>
      </div>

      {/* Прогресс накопления */}
      {ob.reserved > 0 && (
        <div className="mb-2">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>Накоплено: {fmt(ob.reserved)}</span>
            <span>Осталось: {fmt(ob.remaining)}</span>
          </div>
          <div className="bg-gray-200 rounded-full h-1.5">
            <div
              className="bg-green-500 h-1.5 rounded-full"
              style={{ width: `${Math.min((ob.reserved / ob.amount) * 100, 100)}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex justify-between items-center">
        <div>
          <p className="text-xs text-gray-500">
            {ob.days_left > 0
              ? `${ob.days_left} дн. · нужно ${fmt(ob.daily_needed)}/день`
              : "⚠️ Просрочен!"}
          </p>
        </div>
        <button
          onClick={() => onPay(ob.id)}
          className="text-sm px-3 py-1.5 bg-green-500 text-white rounded-xl font-medium hover:bg-green-600 active:scale-95 transition-all"
        >
          ✓ Оплачен
        </button>
      </div>
    </div>
  );
}

// ── Форма добавления расхода ────────────────────────────────────────────────

function AddExpenseModal({ onSave, onClose }) {
  const [form, setForm] = useState({
    category: "other",
    amount: "",
    expense_date: new Date().toISOString().split("T")[0],
    comment: "",
  });
  const [saving, setSaving] = useState(false);

  const categories = [
    { value: "rent",      label: "🏠 Аренда" },
    { value: "internet",  label: "📡 Интернет" },
    { value: "salary",    label: "👤 Зарплата" },
    { value: "delivery",  label: "🚚 Доставка" },
    { value: "kaspi_fee", label: "💳 Комиссия Kaspi" },
    { value: "other",     label: "📋 Прочее" },
  ];

  const handleSave = async () => {
    if (!form.amount || Number(form.amount) <= 0) return;
    setSaving(true);
    try {
      await api.post("/finances/expenses", {
        ...form,
        amount: Number(form.amount),
      });
      onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl">
        <h2 className="text-xl font-bold text-gray-900 mb-5">Добавить расход</h2>

        <div className="space-y-4">
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Категория</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-blue-500"
            >
              {categories.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-1 block">Сумма</label>
            <input
              type="number"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="0"
              className="w-full text-2xl font-bold border-2 border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-blue-500"
              autoFocus
            />
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-1 block">Дата</label>
            <input
              type="date"
              value={form.expense_date}
              onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-1 block">Комментарий</label>
            <input
              type="text"
              value={form.comment}
              onChange={(e) => setForm({ ...form, comment: e.target.value })}
              placeholder="Необязательно"
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 py-4 rounded-2xl bg-gray-100 text-gray-600 font-bold hover:bg-gray-200"
          >
            Отмена
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !form.amount}
            className="flex-1 py-4 rounded-2xl bg-blue-600 text-white font-bold hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "..." : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Главный экран финансов ──────────────────────────────────────────────────

export default function FinanceDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [tab, setTab] = useState("overview"); // overview | obligations | reserves | expenses

  const load = async () => {
    setLoading(true);
    try {
      const { data: d } = await api.get("/finances/dashboard");
      setData(d);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handlePayObligation = async (id) => {
    await api.post(`/finances/obligations/${id}/pay`);
    load();
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center text-gray-400">
        <div className="text-center">
          <p className="text-4xl mb-3">💰</p>
          <p>Загружаем данные...</p>
        </div>
      </div>
    );
  }

  const { sales, expenses, profit, reserves, upcoming_obligations } = data;
  const MONTH_NAMES = [
    "", "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
    "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Шапка */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="text-xl font-bold text-gray-900">💰 Финансы</h1>
          <p className="text-xs text-gray-400">
            {MONTH_NAMES[data.period.month]} {data.period.year}
          </p>
        </div>
        <button
          onClick={() => setShowAddExpense(true)}
          className="px-4 py-2 bg-red-500 text-white rounded-xl font-medium text-sm hover:bg-red-600 active:scale-95 transition-all"
        >
          + Расход
        </button>
      </div>

      {/* Табы */}
      <div className="flex bg-white border-b border-gray-100 px-4 gap-1 sticky top-[57px] z-10">
        {[
          { key: "overview",     label: "Обзор" },
          { key: "obligations",  label: "Платежи" },
          { key: "reserves",     label: "Резервы" },
          { key: "expenses",     label: "Расходы" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-4 max-w-2xl mx-auto space-y-4 pb-8">

        {/* ── ОБЗОР ── */}
        {tab === "overview" && (
          <>
            {/* Главные метрики */}
            <div className="grid grid-cols-2 gap-3">
              <MetricCard
                icon="📈" label="Выручка за месяц"
                value={fmt(sales.revenue)}
                sub={`${fmtNum(sales.count)} продаж`}
                color="blue"
              />
              <MetricCard
                icon="✅" label="Чистая прибыль"
                value={fmt(profit.net)}
                sub={profit.net >= 0 ? "доход" : "убыток"}
                color={profit.net >= 0 ? "green" : "red"}
              />
              <MetricCard
                icon="📦" label="Валовая прибыль"
                value={fmt(profit.gross)}
                sub="до вычета расходов"
                color="purple"
              />
              <MetricCard
                icon="📋" label="Расходы за месяц"
                value={fmt(expenses.total)}
                color="red"
              />
            </div>

            {/* Разбивка по оплате */}
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
              <p className="font-bold text-gray-800 mb-3">Способы оплаты</p>
              <div className="space-y-2">
                {[
                  { label: "💵 Наличные", value: sales.cash_total ?? 0, color: "bg-green-500" },
                  { label: "💳 Kaspi", value: sales.kaspi_total ?? 0, color: "bg-blue-500" },
                  { label: "🏷️ Комиссия Kaspi", value: -sales.kaspi_fees, color: "bg-red-400" },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full ${row.color}`} />
                      <span className="text-sm text-gray-600">{row.label}</span>
                    </div>
                    <span className={`font-bold text-sm ${row.value < 0 ? "text-red-500" : "text-gray-900"}`}>
                      {row.value < 0 ? "−" : ""}{fmt(Math.abs(row.value))}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Ближайшие платежи (краткий вид) */}
            {upcoming_obligations.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 p-4">
                <div className="flex justify-between items-center mb-3">
                  <p className="font-bold text-gray-800">Ближайшие платежи</p>
                  <button
                    onClick={() => setTab("obligations")}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    все →
                  </button>
                </div>
                <div className="space-y-2">
                  {upcoming_obligations.slice(0, 3).map((ob) => (
                    <div key={ob.id} className="flex justify-between items-center py-1">
                      <div>
                        <p className="font-medium text-gray-800 text-sm">{ob.name}</p>
                        <p className="text-xs text-gray-400">
                          {ob.days_left} дн. · {fmt(ob.daily_needed)}/день
                        </p>
                      </div>
                      <p className={`font-bold ${ob.is_urgent ? "text-red-500" : "text-gray-800"}`}>
                        {fmt(ob.amount)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Резервы (краткий вид) */}
            {reserves.items.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 p-4">
                <div className="flex justify-between items-center mb-3">
                  <p className="font-bold text-gray-800">Резервы</p>
                  <p className="text-sm font-bold text-blue-700">
                    {fmt(reserves.total_reserved)}
                  </p>
                </div>
                {reserves.items.map((r) => (
                  <ReserveBar key={r.id} reserve={r} />
                ))}
              </div>
            )}
          </>
        )}

        {/* ── ОБЯЗАТЕЛЬНЫЕ ПЛАТЕЖИ ── */}
        {tab === "obligations" && (
          <>
            {upcoming_obligations.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <p className="text-5xl mb-3">✅</p>
                <p>Нет активных платежей</p>
              </div>
            ) : (
              upcoming_obligations.map((ob) => (
                <ObligationCard key={ob.id} ob={ob} onPay={handlePayObligation} />
              ))
            )}
          </>
        )}

        {/* ── РЕЗЕРВЫ ── */}
        {tab === "reserves" && (
          <>
            <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex justify-between items-center">
              <div>
                <p className="text-sm text-blue-600 font-medium">Всего в резервах</p>
                <p className="text-3xl font-bold text-blue-700">{fmt(reserves.total_reserved)}</p>
              </div>
              <span className="text-4xl">🏦</span>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-1">
              {reserves.items.length === 0 ? (
                <p className="text-center text-gray-400 py-8">Резервные счета не созданы</p>
              ) : (
                reserves.items.map((r) => <ReserveBar key={r.id} reserve={r} />)
              )}
            </div>
          </>
        )}

        {/* ── РАСХОДЫ ── */}
        {tab === "expenses" && (
          <ExpensesTab onAdd={() => setShowAddExpense(true)} />
        )}
      </div>

      {showAddExpense && (
        <AddExpenseModal
          onSave={() => { setShowAddExpense(false); load(); }}
          onClose={() => setShowAddExpense(false)}
        />
      )}
    </div>
  );
}

// ── Вкладка расходов с загрузкой ───────────────────────────────────────────

function ExpensesTab({ onAdd }) {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  const LABELS = {
    rent: "🏠 Аренда", internet: "📡 Интернет", salary: "👤 Зарплата",
    delivery: "🚚 Доставка", kaspi_fee: "💳 Kaspi", other: "📋 Прочее",
  };

  useEffect(() => {
    api.get("/finances/expenses", { params: { limit: 100 } })
      .then(({ data }) => setExpenses(data))
      .finally(() => setLoading(false));
  }, []);

  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  if (loading) return <div className="text-center py-8 text-gray-400">Загружаем...</div>;

  return (
    <>
      <div className="bg-red-50 border border-red-100 rounded-2xl p-4 flex justify-between items-center">
        <div>
          <p className="text-sm text-red-600">Итого расходов</p>
          <p className="text-3xl font-bold text-red-700">
            {Number(total).toLocaleString("ru-KZ")} ₸
          </p>
        </div>
        <button
          onClick={onAdd}
          className="px-4 py-2 bg-red-500 text-white rounded-xl font-medium hover:bg-red-600"
        >
          + Добавить
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-100">
        {expenses.length === 0 ? (
          <p className="text-center text-gray-400 py-8">Расходов нет</p>
        ) : (
          expenses.map((e) => (
            <div key={e.id} className="flex justify-between items-center px-4 py-3">
              <div>
                <p className="font-medium text-gray-800">
                  {LABELS[e.category] || e.category}
                </p>
                <p className="text-xs text-gray-400">
                  {new Date(e.expense_date).toLocaleDateString("ru-KZ")}
                  {e.comment ? ` · ${e.comment}` : ""}
                </p>
              </div>
              <p className="font-bold text-red-600">
                {Number(e.amount).toLocaleString("ru-KZ")} ₸
              </p>
            </div>
          ))
        )}
      </div>
    </>
  );
}
