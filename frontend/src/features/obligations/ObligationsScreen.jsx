import { useState, useEffect } from "react";
import api from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("ru-KZ") + " ₸";

// ── Форма нового обязательного платежа ──────────────────────────────────────

function ObligationForm({ onSave, onClose }) {
  const today = new Date().toISOString().split("T")[0];
  const [form, setForm] = useState({
    name: "",
    amount: "",
    due_date: today,
    frequency: "monthly",
    comment: "",
    create_reserve: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState("");

  const handleSave = async () => {
    if (!form.name || !form.amount || !form.due_date) {
      setError("Заполните название, сумму и дату");
      return;
    }
    setSaving(true);
    try {
      await api.post("/finances/obligations", {
        ...form,
        amount: Number(form.amount),
      });
      onSave();
    } catch (e) {
      setError(e.response?.data?.detail || "Ошибка");
    } finally {
      setSaving(false);
    }
  };

  const FREQ = [
    { value: "once",    label: "Разово" },
    { value: "monthly", label: "Каждый месяц" },
    { value: "weekly",  label: "Каждую неделю" },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-bold text-gray-900">Новый обязательный платёж</h2>
          <button onClick={onClose} className="text-gray-400 text-2xl">×</button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Название *</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Например: Кредит в Kaspi Bank"
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-blue-500"
              autoFocus
            />
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-1 block">Сумма (₸) *</label>
            <input
              type="number"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="0"
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-2xl font-bold outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-1 block">Дата оплаты *</label>
            <input
              type="date"
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          {form.amount && form.due_date && (() => {
            const days = Math.max(
              Math.ceil((new Date(form.due_date) - new Date()) / 86400000), 1
            );
            const daily = Math.ceil(Number(form.amount) / days);
            return (
              <div className="bg-blue-50 rounded-xl px-4 py-3 text-blue-700 text-sm">
                <p className="font-medium">📅 {days} дней до оплаты</p>
                <p>Нужно откладывать: <strong>{fmt(daily)}/день</strong></p>
              </div>
            );
          })()}

          <div>
            <label className="text-sm text-gray-500 mb-2 block">Периодичность</label>
            <div className="flex gap-2">
              {FREQ.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setForm({ ...form, frequency: f.value })}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${
                    form.frequency === f.value
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-1 block">Комментарий</label>
            <input
              value={form.comment}
              onChange={(e) => setForm({ ...form, comment: e.target.value })}
              placeholder="Необязательно"
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <label className="flex items-center gap-3 py-1 cursor-pointer">
            <input
              type="checkbox"
              checked={form.create_reserve}
              onChange={(e) => setForm({ ...form, create_reserve: e.target.checked })}
              className="w-5 h-5 rounded accent-blue-600"
            />
            <span className="text-gray-700 font-medium">
              🏦 Создать резервный счёт автоматически
            </span>
          </label>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-2 text-red-600 text-sm">
              {error}
            </div>
          )}
        </div>

        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-4 rounded-2xl bg-gray-100 text-gray-600 font-bold">
            Отмена
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-4 rounded-2xl bg-blue-600 text-white font-bold disabled:opacity-50"
          >
            {saving ? "..." : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Форма пополнения резерва ─────────────────────────────────────────────────

function ReserveTransferModal({ reserve, onSave, onClose }) {
  const [amount, setAmount] = useState("");
  const [txType, setTxType] = useState("deposit");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!amount || Number(amount) <= 0) return;
    setSaving(true);
    try {
      await api.post("/finances/reserves/transfer", {
        reserve_id: reserve.id,
        amount: Number(amount),
        tx_type: txType,
        comment,
      });
      onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold text-gray-900">{reserve.name}</h2>
          <button onClick={onClose} className="text-gray-400 text-2xl">×</button>
        </div>

        <div className="text-center mb-4">
          <p className="text-sm text-gray-500">Накоплено</p>
          <p className="text-3xl font-bold text-blue-700">{fmt(reserve.current_amount)}</p>
          <p className="text-sm text-gray-400">из {fmt(reserve.target_amount)}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          {[
            { v: "deposit", label: "➕ Пополнить" },
            { v: "withdraw", label: "➖ Снять" },
          ].map((t) => (
            <button
              key={t.v}
              onClick={() => setTxType(t.v)}
              className={`py-2.5 rounded-xl font-medium text-sm transition-all ${
                txType === t.v
                  ? t.v === "deposit" ? "bg-green-500 text-white" : "bg-red-500 text-white"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Сумма ₸"
          className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-2xl font-bold outline-none focus:border-blue-500 mb-3"
          autoFocus
        />

        <input
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Комментарий (необязательно)"
          className="w-full border-2 border-gray-200 rounded-2xl px-4 py-2.5 text-sm outline-none focus:border-blue-500 mb-4"
        />

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 rounded-2xl bg-gray-100 text-gray-600 font-bold">
            Отмена
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !amount}
            className={`flex-1 py-3 rounded-2xl font-bold text-white disabled:opacity-50 ${
              txType === "deposit" ? "bg-green-500 hover:bg-green-600" : "bg-red-500 hover:bg-red-600"
            }`}
          >
            {saving ? "..." : "Провести"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Главный экран ────────────────────────────────────────────────────────────

export default function ObligationsScreen() {
  const [obligations, setObligations] = useState([]);
  const [reserves, setReserves]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [tab, setTab]                 = useState("obligations");
  const [showObForm, setShowObForm]   = useState(false);
  const [transferReserve, setTransferReserve] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [ob, res] = await Promise.all([
        api.get("/finances/obligations/upcoming", { params: { days: 60 } }),
        api.get("/finances/reserves"),
      ]);
      setObligations(ob.data);
      setReserves(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handlePay = async (id) => {
    if (!confirm("Отметить как оплаченный?")) return;
    await api.post(`/finances/obligations/${id}/pay`);
    load();
  };

  const totalReserved = reserves.reduce((s, r) => s + Number(r.current_amount), 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Шапка */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">📋 Платежи и резервы</h1>
        <button
          onClick={() => setShowObForm(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 active:scale-95"
        >
          + Платёж
        </button>
      </div>

      {/* Табы */}
      <div className="flex bg-white border-b border-gray-100 px-4 gap-1">
        {[
          { key: "obligations", label: "Обязательства" },
          { key: "reserves",    label: "Резервы" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-4 max-w-2xl mx-auto space-y-3 pb-8">
        {loading ? (
          <div className="text-center py-16 text-gray-400">Загружаем...</div>
        ) : (
          <>
            {/* ── ОБЯЗАТЕЛЬСТВА ── */}
            {tab === "obligations" && (
              <>
                {obligations.length === 0 ? (
                  <div className="text-center py-16 text-gray-400">
                    <p className="text-5xl mb-3">✅</p>
                    <p>Нет активных платежей</p>
                    <button
                      onClick={() => setShowObForm(true)}
                      className="mt-4 px-5 py-2 bg-blue-600 text-white rounded-xl font-medium text-sm"
                    >
                      Добавить платёж
                    </button>
                  </div>
                ) : (
                  obligations.map((ob) => {
                    const urgentBg = ob.is_urgent
                      ? "border-red-200 bg-red-50"
                      : ob.days_left <= 14
                      ? "border-orange-200 bg-orange-50"
                      : "border-gray-100 bg-white";
                    const reservedPct = ob.amount > 0
                      ? Math.min((ob.reserved / ob.amount) * 100, 100)
                      : 0;

                    return (
                      <div key={ob.id} className={`rounded-2xl border p-4 ${urgentBg}`}>
                        {/* Заголовок */}
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <p className="font-bold text-gray-900 text-base">{ob.name}</p>
                            <p className="text-sm text-gray-500">
                              📅{" "}
                              {new Date(ob.due_date).toLocaleDateString("ru-KZ", {
                                day: "numeric", month: "long", year: "numeric",
                              })}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xl font-bold text-gray-900">{fmt(ob.amount)}</p>
                            {ob.is_urgent && (
                              <span className="text-xs bg-red-500 text-white px-2 py-0.5 rounded-full">
                                срочно!
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Прогресс накопления */}
                        <div className="mb-3">
                          <div className="flex justify-between text-xs text-gray-500 mb-1">
                            <span>Накоплено: {fmt(ob.reserved)}</span>
                            <span>Осталось: {fmt(ob.remaining)}</span>
                          </div>
                          <div className="bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-green-500 h-2 rounded-full transition-all"
                              style={{ width: `${reservedPct}%` }}
                            />
                          </div>
                        </div>

                        {/* Нижняя строка */}
                        <div className="flex justify-between items-center">
                          <div className="text-sm">
                            {ob.days_left > 0 ? (
                              <span className="text-gray-600">
                                <strong>{ob.days_left} дн.</strong> ·{" "}
                                откладывать{" "}
                                <strong className={ob.is_urgent ? "text-red-600" : "text-blue-600"}>
                                  {fmt(ob.daily_needed)}/день
                                </strong>
                              </span>
                            ) : (
                              <span className="text-red-600 font-bold">⚠️ Просрочен!</span>
                            )}
                          </div>
                          <button
                            onClick={() => handlePay(ob.id)}
                            className="px-4 py-2 bg-green-500 text-white rounded-xl text-sm font-medium hover:bg-green-600"
                          >
                            ✓ Оплачен
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}

            {/* ── РЕЗЕРВЫ ── */}
            {tab === "reserves" && (
              <>
                {/* Итог */}
                <div className="bg-blue-600 rounded-2xl p-5 text-white">
                  <p className="text-blue-200 text-sm">Всего в резервах</p>
                  <p className="text-4xl font-bold mt-1">{fmt(totalReserved)}</p>
                  <p className="text-blue-200 text-sm mt-1">{reserves.length} счетов</p>
                </div>

                {reserves.length === 0 ? (
                  <div className="text-center py-12 text-gray-400">
                    <p className="text-4xl mb-3">🏦</p>
                    <p>Резервные счета появятся</p>
                    <p className="text-sm">когда вы добавите обязательный платёж</p>
                  </div>
                ) : (
                  reserves.map((r) => {
                    const pct = Math.min(r.progress_pct, 100);
                    return (
                      <div key={r.id} className="bg-white rounded-2xl border border-gray-100 p-4">
                        <div className="flex justify-between items-start mb-3">
                          <p className="font-bold text-gray-900">{r.name}</p>
                          <button
                            onClick={() => setTransferReserve(r)}
                            className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-xl text-sm font-medium hover:bg-blue-100"
                          >
                            Пополнить
                          </button>
                        </div>

                        <div className="flex justify-between text-sm text-gray-500 mb-2">
                          <span>
                            <strong className="text-gray-900 text-lg">
                              {fmt(r.current_amount)}
                            </strong>{" "}
                            накоплено
                          </span>
                          <span>цель: {fmt(r.target_amount)}</span>
                        </div>

                        <div className="bg-gray-100 rounded-full h-3 mb-1">
                          <div
                            className={`h-3 rounded-full transition-all ${
                              pct >= 100
                                ? "bg-green-500"
                                : pct >= 50
                                ? "bg-blue-500"
                                : "bg-orange-400"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-xs text-gray-400">
                          <span>{pct.toFixed(0)}%</span>
                          <span>не хватает: {fmt(r.remaining)}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Модалки */}
      {showObForm && (
        <ObligationForm
          onSave={() => { setShowObForm(false); load(); }}
          onClose={() => setShowObForm(false)}
        />
      )}
      {transferReserve && (
        <ReserveTransferModal
          reserve={transferReserve}
          onSave={() => { setTransferReserve(null); load(); }}
          onClose={() => setTransferReserve(null)}
        />
      )}
    </div>
  );
}
