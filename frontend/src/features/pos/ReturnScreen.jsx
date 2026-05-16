import { useState } from "react";
import api from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("ru-KZ") + " ₸";

export default function ReturnScreen({ onClose }) {
  const [saleId, setSaleId]     = useState("");
  const [sale, setSale]         = useState(null);
  const [loading, setLoading]   = useState(false);
  const [returning, setReturning] = useState(false);
  const [done, setDone]         = useState(false);
  const [error, setError]       = useState("");

  const findSale = async () => {
    if (!saleId.trim()) return;
    setLoading(true);
    setError("");
    setSale(null);
    try {
      const { data } = await api.get(`/sales/${saleId.trim()}`);
      if (data.status === "cancelled") {
        setError("Эта продажа уже отменена.");
      } else {
        setSale(data);
      }
    } catch {
      setError("Продажа не найдена. Проверьте номер чека.");
    } finally {
      setLoading(false);
    }
  };

  const confirmReturn = async () => {
    if (!sale) return;
    setReturning(true);
    try {
      await api.post(`/sales/${sale.id}/cancel`);
      setDone(true);
    } catch (e) {
      setError(e.response?.data?.detail || "Ошибка при возврате");
    } finally {
      setReturning(false);
    }
  };

  if (done) {
    return (
      <div className="fixed inset-0 bg-white z-50 flex items-center justify-center p-6">
        <div className="text-center max-w-sm">
          <p className="text-6xl mb-4">↩️</p>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Возврат проведён</h2>
          <p className="text-gray-500 mb-2">Товары возвращены на склад</p>
          <div className="bg-gray-50 rounded-2xl p-4 mb-6 text-left space-y-2">
            {sale.items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span className="text-gray-700">{item.product_name} × {item.qty}</span>
                <span className="font-medium">{fmt(item.subtotal)}</span>
              </div>
            ))}
            <div className="border-t border-gray-200 pt-2 flex justify-between font-bold">
              <span>Возвращено</span>
              <span className="text-green-600">{fmt(sale.total_amount)}</span>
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
        <h1 className="text-xl font-bold text-gray-900">↩️ Возврат товара</h1>
        <button onClick={onClose} className="text-gray-400 text-3xl hover:text-gray-600">×</button>
      </div>

      <div className="p-4 max-w-md mx-auto space-y-4 pb-8">

        {/* Поиск по ID чека */}
        <div className="bg-white border-2 border-gray-200 rounded-2xl p-4">
          <label className="text-sm text-gray-500 mb-1 block">Номер чека (ID продажи)</label>
          <div className="flex gap-2">
            <input
              value={saleId}
              onChange={(e) => setSaleId(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && findSale()}
              placeholder="Вставьте ID из чека..."
              className="flex-1 border-2 border-gray-200 rounded-xl px-4 py-3 font-mono text-sm outline-none focus:border-blue-500"
              autoFocus
            />
            <button
              onClick={findSale}
              disabled={loading || !saleId.trim()}
              className="px-5 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "..." : "Найти"}
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-2">
            ID можно найти в истории продаж (Отчёты → список продаж)
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3 text-red-600 text-sm">
            {error}
          </div>
        )}

        {/* Найденная продажа */}
        {sale && (
          <>
            <div className="bg-white border-2 border-blue-200 rounded-2xl p-4">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="font-bold text-gray-900 text-base">Продажа найдена</p>
                  <p className="text-sm text-gray-500">
                    {new Date(sale.created_at).toLocaleString("ru-KZ")}
                  </p>
                  <p className="text-sm text-gray-500">Кассир: {sale.cashier_name}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-gray-900">{fmt(sale.total_amount)}</p>
                  <p className="text-xs text-gray-400 capitalize">
                    {sale.payment_type === "cash" ? "💵 Наличные"
                      : sale.payment_type === "kaspi_pos" ? "💳 Kaspi POS"
                      : "📱 Kaspi QR"}
                  </p>
                </div>
              </div>

              {/* Список товаров */}
              <div className="border-t border-gray-100 pt-3 space-y-2">
                {sale.items.map((item) => (
                  <div key={item.id} className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-gray-800 text-sm">{item.product_name}</p>
                      <p className="text-xs text-gray-400">{item.qty} шт × {fmt(item.price)}</p>
                    </div>
                    <p className="font-bold text-gray-800 text-sm">{fmt(item.subtotal)}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Предупреждение */}
            <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4">
              <p className="font-medium text-orange-800 mb-1">⚠️ Внимание</p>
              <p className="text-sm text-orange-700">
                Возврат отменит всю продажу целиком. Все товары вернутся на склад.
                Частичный возврат пока не поддерживается.
              </p>
            </div>

            {/* Кнопка возврата */}
            <button
              onClick={confirmReturn}
              disabled={returning}
              className="w-full py-5 bg-red-500 text-white font-bold text-xl rounded-2xl hover:bg-red-600 disabled:opacity-50 active:scale-95 transition-all"
            >
              {returning ? "Проводим возврат..." : `↩️ Вернуть ${fmt(sale.total_amount)}`}
            </button>
          </>
        )}

        {!sale && !error && !loading && (
          <div className="text-center py-12 text-gray-300">
            <p className="text-5xl mb-3">🧾</p>
            <p>Введите номер чека для поиска</p>
          </div>
        )}
      </div>
    </div>
  );
}
