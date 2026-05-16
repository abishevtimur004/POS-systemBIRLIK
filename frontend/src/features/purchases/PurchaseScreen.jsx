import { useState, useEffect, useRef } from "react";
import api, { productsApi } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("ru-KZ") + " ₸";

export default function PurchaseScreen() {
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [supplierId, setSupplierId] = useState("");
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState("new"); // new | history
  const searchRef = useRef(null);

  useEffect(() => {
    // Загружаем историю закупок
    api.get("/purchases", { params: { limit: 30 } })
      .then(({ data }) => setHistory(data));
  }, [success]);

  // Поиск товаров
  useEffect(() => {
    if (!search.trim()) { setSearchResults([]); return; }
    const t = setTimeout(async () => {
      const { data } = await productsApi.search(search);
      setSearchResults(data.slice(0, 6));
    }, 200);
    return () => clearTimeout(t);
  }, [search]);

  const addItem = (product) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product_id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product_id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, {
        product_id: product.id,
        name: product.name,
        unit: product.unit,
        qty: 1,
        cost_price: Number(product.cost_price),
      }];
    });
    setSearch("");
    setSearchResults([]);
    searchRef.current?.focus();
  };

  const updateItem = (id, field, value) => {
    setItems((prev) =>
      prev.map((i) => (i.product_id === id ? { ...i, [field]: value } : i))
    );
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((i) => i.product_id !== id));
  };

  const total = items.reduce((s, i) => s + i.qty * i.cost_price, 0);

  const handleSave = async () => {
    if (items.length === 0) return;
    setSaving(true);
    try {
      await api.post("/purchases", {
        supplier_id: supplierId || null,
        note,
        items: items.map(({ product_id, qty, cost_price }) => ({
          product_id, qty, cost_price,
        })),
      });
      setItems([]);
      setSupplierId("");
      setNote("");
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Шапка */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-gray-900">📦 Закупки</h1>
      </div>

      {/* Табы */}
      <div className="flex bg-white border-b border-gray-100 px-4 gap-1">
        {[
          { key: "new",     label: "Новая закупка" },
          { key: "history", label: "История" },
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

      <div className="p-4 max-w-2xl mx-auto pb-8">
        {/* ── Новая закупка ── */}
        {tab === "new" && (
          <div className="space-y-4">
            {success && (
              <div className="bg-green-50 border border-green-200 rounded-2xl p-4 text-green-700 font-medium text-center">
                ✅ Закупка сохранена! Остатки обновлены.
              </div>
            )}

            {/* Поиск товара */}
            <div className="relative">
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="🔍 Найти товар для закупки..."
                className="w-full px-4 py-3 text-base bg-white border-2 border-gray-200 rounded-2xl focus:border-blue-500 outline-none"
                autoFocus
              />
              {searchResults.length > 0 && (
                <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-2xl shadow-xl overflow-hidden">
                  {searchResults.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => addItem(p)}
                      className="w-full text-left px-4 py-3 hover:bg-blue-50 flex justify-between items-center border-b border-gray-50 last:border-0"
                    >
                      <div>
                        <p className="font-medium text-gray-900">{p.name}</p>
                        <p className="text-xs text-gray-400">
                          Остаток: {p.stock_qty} {p.unit}
                        </p>
                      </div>
                      <p className="text-sm text-gray-500">{fmt(p.cost_price)}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Список товаров закупки */}
            {items.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-100">
                {items.map((item) => (
                  <div key={item.product_id} className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <p className="font-medium text-gray-900">{item.name}</p>
                      <button
                        onClick={() => removeItem(item.product_id)}
                        className="text-gray-300 hover:text-red-400 text-xl"
                      >
                        ×
                      </button>
                    </div>
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <label className="text-xs text-gray-400 mb-1 block">
                          Кол-во ({item.unit})
                        </label>
                        <input
                          type="number"
                          value={item.qty}
                          min={1}
                          onChange={(e) =>
                            updateItem(item.product_id, "qty", Number(e.target.value))
                          }
                          className="w-full border-2 border-gray-200 rounded-xl px-3 py-2 text-lg font-bold outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs text-gray-400 mb-1 block">
                          Цена закупки (₸)
                        </label>
                        <input
                          type="number"
                          value={item.cost_price}
                          min={0}
                          onChange={(e) =>
                            updateItem(item.product_id, "cost_price", Number(e.target.value))
                          }
                          className="w-full border-2 border-gray-200 rounded-xl px-3 py-2 text-lg font-bold outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs text-gray-400 mb-1 block">Сумма</label>
                        <div className="border-2 border-gray-100 rounded-xl px-3 py-2 text-lg font-bold text-gray-700 bg-gray-50">
                          {fmt(item.qty * item.cost_price)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Поставщик и заметка */}
            {items.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-3">
                <div>
                  <label className="text-sm text-gray-500 mb-1 block">
                    Поставщик (необязательно)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Название поставщика или заметка"
                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {/* Итог и кнопка сохранения */}
            {items.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 p-4 flex justify-between items-center">
                <div>
                  <p className="text-sm text-gray-500">{items.length} поз.</p>
                  <p className="text-3xl font-bold text-gray-900">{fmt(total)}</p>
                </div>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="px-8 py-4 bg-blue-600 text-white font-bold text-lg rounded-2xl hover:bg-blue-700 disabled:opacity-50 active:scale-95 transition-all shadow-lg shadow-blue-200"
                >
                  {saving ? "..." : "📦 Сохранить"}
                </button>
              </div>
            )}

            {items.length === 0 && !success && (
              <div className="text-center py-16 text-gray-300">
                <p className="text-6xl mb-3">📦</p>
                <p className="text-lg">Добавьте товары для закупки</p>
              </div>
            )}
          </div>
        )}

        {/* ── История закупок ── */}
        {tab === "history" && (
          <div className="space-y-3">
            {history.length === 0 ? (
              <div className="text-center py-16 text-gray-400">
                <p className="text-5xl mb-3">📋</p>
                <p>Закупок ещё нет</p>
              </div>
            ) : (
              history.map((p) => (
                <div key={p.id} className="bg-white rounded-2xl border border-gray-100 p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <p className="font-bold text-gray-900">
                        {p.supplier_name || "Без поставщика"}
                      </p>
                      <p className="text-xs text-gray-400">{p.items.length} товаров</p>
                    </div>
                    <p className="font-bold text-xl text-blue-700">{fmt(p.total_amount)}</p>
                  </div>
                  <div className="space-y-1">
                    {p.items.map((item, i) => (
                      <div key={i} className="flex justify-between text-sm text-gray-500">
                        <span>{item.product_name}</span>
                        <span>{item.qty} × {fmt(item.cost_price)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
