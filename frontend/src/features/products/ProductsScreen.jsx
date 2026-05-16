import { useState, useEffect } from "react";
import api, { productsApi } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("ru-KZ") + " ₸";

// ── Форма товара ─────────────────────────────────────────────────────────────

function ProductForm({ product, onSave, onClose }) {
  const [form, setForm] = useState({
    name:       product?.name       ?? "",
    barcode:    product?.barcode    ?? "",
    cost_price: product?.cost_price ?? "",
    sell_price: product?.sell_price ?? "",
    stock_qty:  product?.stock_qty  ?? 0,
    min_stock:  product?.min_stock  ?? 5,
    unit:       product?.unit       ?? "шт",
    is_tobacco: product?.is_tobacco ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState("");

  const margin =
    form.sell_price && form.cost_price
      ? (((form.sell_price - form.cost_price) / form.sell_price) * 100).toFixed(1)
      : null;

  const handleSave = async () => {
    if (!form.name || !form.sell_price) {
      setError("Заполните название и цену продажи");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (product?.id) {
        await api.patch(`/products/${product.id}`, {
          ...form,
          cost_price: Number(form.cost_price) || 0,
          sell_price: Number(form.sell_price),
          stock_qty:  Number(form.stock_qty),
          min_stock:  Number(form.min_stock),
        });
      } else {
        await api.post("/products", {
          ...form,
          cost_price: Number(form.cost_price) || 0,
          sell_price: Number(form.sell_price),
          stock_qty:  Number(form.stock_qty),
          min_stock:  Number(form.min_stock),
        });
      }
      onSave();
    } catch (e) {
      setError(e.response?.data?.detail || "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const UNITS = ["шт", "кг", "г", "л", "мл", "пачка", "блок", "упак"];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-bold text-gray-900">
            {product?.id ? "Редактировать" : "Новый товар"}
          </h2>
          <button onClick={onClose} className="text-gray-400 text-2xl hover:text-gray-600">×</button>
        </div>

        <div className="space-y-4">
          {/* Название */}
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Название *</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Например: Вода Bonaqua 0.5л"
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-base outline-none focus:border-blue-500"
              autoFocus
            />
          </div>

          {/* Штрихкод */}
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Штрихкод</label>
            <input
              value={form.barcode}
              onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              placeholder="Отсканируйте или введите"
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 font-mono outline-none focus:border-blue-500"
            />
          </div>

          {/* Цены */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm text-gray-500 mb-1 block">Закупочная (₸)</label>
              <input
                type="number"
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                placeholder="0"
                className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-lg font-bold outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-sm text-gray-500 mb-1 block">Цена продажи (₸) *</label>
              <input
                type="number"
                value={form.sell_price}
                onChange={(e) => setForm({ ...form, sell_price: e.target.value })}
                placeholder="0"
                className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-lg font-bold outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Маржа */}
          {margin !== null && (
            <div className={`rounded-xl px-4 py-2 text-sm font-medium text-center ${
              Number(margin) > 20 ? "bg-green-50 text-green-700"
              : Number(margin) > 10 ? "bg-yellow-50 text-yellow-700"
              : "bg-red-50 text-red-700"
            }`}>
              Маржа: {margin}% · Прибыль: {fmt(form.sell_price - form.cost_price)} с единицы
            </div>
          )}

          {/* Остаток и минимум */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm text-gray-500 mb-1 block">Остаток</label>
              <input
                type="number"
                value={form.stock_qty}
                onChange={(e) => setForm({ ...form, stock_qty: e.target.value })}
                min={0}
                className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-lg font-bold outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-sm text-gray-500 mb-1 block">Мин. остаток</label>
              <input
                type="number"
                value={form.min_stock}
                onChange={(e) => setForm({ ...form, min_stock: e.target.value })}
                min={0}
                className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-lg font-bold outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Единица измерения */}
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Единица измерения</label>
            <div className="flex gap-2 flex-wrap">
              {UNITS.map((u) => (
                <button
                  key={u}
                  onClick={() => setForm({ ...form, unit: u })}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    form.unit === u
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Сигареты */}
          <label className="flex items-center gap-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_tobacco}
              onChange={(e) => setForm({ ...form, is_tobacco: e.target.checked })}
              className="w-5 h-5 rounded accent-blue-600"
            />
            <span className="text-gray-700 font-medium">🚬 Табачный товар</span>
          </label>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-2 text-red-600 text-sm">
              {error}
            </div>
          )}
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
            disabled={saving}
            className="flex-1 py-4 rounded-2xl bg-blue-600 text-white font-bold hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "..." : "Сохранить"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Карточка товара ──────────────────────────────────────────────────────────

function ProductCard({ product, onEdit }) {
  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 border-b border-gray-100 hover:bg-gray-50 cursor-pointer active:bg-gray-100 transition-colors ${
        product.is_low_stock ? "bg-red-50 hover:bg-red-50" : ""
      }`}
      onClick={() => onEdit(product)}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium text-gray-900 truncate">{product.name}</p>
          {product.is_tobacco && <span className="text-xs">🚬</span>}
          {product.is_low_stock && (
            <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium flex-shrink-0">
              мало
            </span>
          )}
        </div>
        {product.barcode && (
          <p className="text-xs text-gray-400 font-mono">{product.barcode}</p>
        )}
      </div>

      <div className="text-center flex-shrink-0">
        <p className={`text-sm font-bold ${product.is_low_stock ? "text-red-500" : "text-gray-700"}`}>
          {product.stock_qty} {product.unit}
        </p>
        <p className="text-xs text-gray-400">остаток</p>
      </div>

      <div className="text-right flex-shrink-0">
        <p className="font-bold text-gray-900">{fmt(product.sell_price)}</p>
        <p className="text-xs text-green-600 font-medium">{product.margin}% маржа</p>
      </div>
    </div>
  );
}

// ── Главный экран ────────────────────────────────────────────────────────────

export default function ProductsScreen() {
  const [products, setProducts]     = useState([]);
  const [filtered, setFiltered]     = useState([]);
  const [search, setSearch]         = useState("");
  const [loading, setLoading]       = useState(true);
  const [editing, setEditing]       = useState(null);   // null | {} | product
  const [showForm, setShowForm]     = useState(false);
  const [filter, setFilter]         = useState("all");  // all | low_stock

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await productsApi.list();
      setProducts(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Фильтрация на клиенте
  useEffect(() => {
    let list = [...products];
    if (filter === "low_stock") list = list.filter((p) => p.is_low_stock);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.barcode && p.barcode.includes(q))
      );
    }
    setFiltered(list);
  }, [products, search, filter]);

  const lowStockCount = products.filter((p) => p.is_low_stock).length;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Шапка */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="text-xl font-bold text-gray-900">🏪 Товары</h1>
          <p className="text-xs text-gray-400">{products.length} позиций</p>
        </div>
        <button
          onClick={() => { setEditing({}); setShowForm(true); }}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl font-medium text-sm hover:bg-blue-700 active:scale-95 transition-all"
        >
          + Добавить
        </button>
      </div>

      {/* Поиск и фильтры */}
      <div className="bg-white border-b border-gray-100 px-4 py-3 space-y-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Поиск по названию или штрихкоду"
          className="w-full px-4 py-2.5 bg-gray-50 border-2 border-gray-200 rounded-2xl text-sm outline-none focus:border-blue-500"
        />
        <div className="flex gap-2">
          <button
            onClick={() => setFilter("all")}
            className={`px-4 py-1.5 rounded-xl text-sm font-medium transition-all ${
              filter === "all"
                ? "bg-gray-800 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            Все ({products.length})
          </button>
          <button
            onClick={() => setFilter("low_stock")}
            className={`px-4 py-1.5 rounded-xl text-sm font-medium transition-all ${
              filter === "low_stock"
                ? "bg-red-500 text-white"
                : "bg-red-50 text-red-600 hover:bg-red-100"
            }`}
          >
            ⚠️ Мало ({lowStockCount})
          </button>
        </div>
      </div>

      {/* Список */}
      <div className="flex-1 bg-white overflow-y-auto">
        {loading ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-4xl mb-3">⏳</p>
            <p>Загружаем...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-5xl mb-3">📭</p>
            <p>Товаров не найдено</p>
            {search && (
              <button
                onClick={() => setSearch("")}
                className="mt-3 text-blue-600 text-sm hover:underline"
              >
                Сбросить поиск
              </button>
            )}
          </div>
        ) : (
          filtered.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onEdit={(prod) => { setEditing(prod); setShowForm(true); }}
            />
          ))
        )}
      </div>

      {/* Форма */}
      {showForm && (
        <ProductForm
          product={editing}
          onSave={() => { setShowForm(false); setEditing(null); load(); }}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}
    </div>
  );
}
