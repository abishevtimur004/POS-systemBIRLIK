import { useState, useEffect } from "react";
import api from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("ru-KZ") + " ₸";

const MONTHS = [
  "", "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

function StatCard({ label, value, sub, icon, color = "blue" }) {
  const colors = {
    blue:   "bg-blue-50   border-blue-100   text-blue-700",
    green:  "bg-green-50  border-green-100  text-green-700",
    red:    "bg-red-50    border-red-100    text-red-700",
    orange: "bg-orange-50 border-orange-100 text-orange-700",
  };
  return (
    <div className={`rounded-2xl border p-4 ${colors[color]}`}>
      <p className="text-xl mb-1">{icon}</p>
      <p className="text-xs font-medium opacity-70 mb-1">{label}</p>
      <p className="text-xl font-bold">{value}</p>
      {sub && <p className="text-xs opacity-60 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function KaspiAnalytics({ onClose }) {
  const now = new Date();
  const [year, setYear]   = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [data, setData]   = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data: d } = await api.get("/kaspi/summary", { params: { year, month } });
      setData(d);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [year, month]);

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };

  return (
    <div className="fixed inset-0 bg-white z-50 overflow-y-auto">
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0">
        <h1 className="text-xl font-bold text-gray-900">💳 Kaspi аналитика</h1>
        <button onClick={onClose} className="text-gray-400 text-3xl hover:text-gray-600">×</button>
      </div>

      <div className="p-4 max-w-lg mx-auto space-y-4 pb-8">
        {/* Выбор месяца */}
        <div className="flex items-center justify-between bg-white border border-gray-200 rounded-2xl p-3">
          <button
            onClick={prevMonth}
            className="w-10 h-10 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-lg"
          >
            ←
          </button>
          <p className="font-bold text-gray-900">
            {MONTHS[month]} {year}
          </p>
          <button
            onClick={nextMonth}
            className="w-10 h-10 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-lg"
          >
            →
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12 text-gray-400">Загружаем...</div>
        ) : !data ? null : (
          <>
            {/* Главный показатель */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-500 rounded-2xl p-5 text-white">
              <p className="text-blue-200 text-sm">Оборот через Kaspi</p>
              <p className="text-4xl font-bold mt-1">{fmt(data.total)}</p>
              <div className="flex gap-4 mt-3">
                <div>
                  <p className="text-blue-200 text-xs">Продаж</p>
                  <p className="font-bold">{data.count} чеков</p>
                </div>
                <div>
                  <p className="text-blue-200 text-xs">На руки</p>
                  <p className="font-bold">{fmt(data.net)}</p>
                </div>
              </div>
            </div>

            {/* Основные карточки */}
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                icon="💳" label="Kaspi POS"
                value={fmt(data.pos.amount)}
                sub={`Комиссия: ${fmt(data.pos.fee)}`}
                color="blue"
              />
              <StatCard
                icon="📱" label="Kaspi QR"
                value={fmt(data.qr.amount)}
                sub={`Комиссия: ${fmt(data.qr.fee)}`}
                color="blue"
              />
              <StatCard
                icon="🏷️" label="Всего комиссия"
                value={fmt(data.fees)}
                sub={`${data.total > 0 ? ((data.fees / data.total) * 100).toFixed(1) : 0}% от оборота`}
                color="red"
              />
              <StatCard
                icon="✅" label="Чистый доход"
                value={fmt(data.net)}
                sub="после комиссии"
                color="green"
              />
            </div>

            {/* Вывод средств */}
            <div className="bg-white border border-gray-200 rounded-2xl p-4">
              <p className="font-bold text-gray-800 mb-3">📤 Вывод средств</p>
              <div className="space-y-2">
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <div>
                    <p className="text-sm font-medium text-gray-700">Выведено на счёт</p>
                    <p className="text-xs text-gray-400">зачислено в банк</p>
                  </div>
                  <p className="font-bold text-green-600">{fmt(data.withdrawal.withdrawn)}</p>
                </div>
                <div className="flex justify-between items-center py-2">
                  <div>
                    <p className="text-sm font-medium text-gray-700">Ожидает вывода</p>
                    <p className="text-xs text-gray-400">в обработке</p>
                  </div>
                  <p className="font-bold text-orange-500">{fmt(data.withdrawal.pending)}</p>
                </div>
              </div>
            </div>

            {/* Визуальная разбивка */}
            {data.total > 0 && (
              <div className="bg-white border border-gray-200 rounded-2xl p-4">
                <p className="font-bold text-gray-800 mb-3">Разбивка POS vs QR</p>
                <div className="space-y-3">
                  {[
                    { label: "💳 Kaspi POS", amount: data.pos.amount },
                    { label: "📱 Kaspi QR",  amount: data.qr.amount  },
                  ].map((row) => {
                    const pct = data.total > 0 ? (row.amount / data.total * 100) : 0;
                    return (
                      <div key={row.label}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-600">{row.label}</span>
                          <span className="font-medium">{fmt(row.amount)} ({pct.toFixed(0)}%)</span>
                        </div>
                        <div className="bg-gray-100 rounded-full h-2">
                          <div
                            className="bg-blue-500 h-2 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
