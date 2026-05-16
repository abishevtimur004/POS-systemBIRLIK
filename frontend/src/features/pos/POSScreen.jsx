import { useState, useEffect, useRef, useCallback } from "react";
import { productsApi, salesApi } from "../../api/client";
import { printReceipt } from "./ReceiptPrint";

const fmt = (n) =>
  Number(n).toLocaleString("ru-KZ", { minimumFractionDigits: 0 }) + " ₸";

// ── Быстрые кнопки популярных товаров ────────────────────────────────────────

function QuickButtons({ onAdd }) {
  const [popular, setPopular] = useState([]);

  useEffect(() => {
    // Загружаем первые 12 активных товаров как "быстрые"
    // В реальной системе это будет топ по продажам
    productsApi.list().then(({ data }) => {
      setPopular(data.filter((p) => p.stock_qty > 0).slice(0, 12));
    }).catch(() => {});
  }, []);

  if (popular.length === 0) return null;

  return (
    <div className="border-t border-gray-100">
      <p className="text-xs text-gray-400 px-3 pt-2 pb-1">Быстрые товары</p>
      <div className="grid grid-cols-2 gap-1.5 p-2">
        {popular.map((p) => (
          <button
            key={p.id}
            onClick={() => onAdd(p)}
            className="text-left p-2 rounded-xl bg-gray-50 hover:bg-blue-50 active:bg-blue-100 transition-colors border border-gray-100 hover:border-blue-200"
          >
            <p className="text-xs font-medium text-gray-800 truncate leading-tight">{p.name}</p>
            <p className="text-xs text-blue-600 font-bold mt-0.5">{fmt(p.sell_price)}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Компонент товара в корзине ─────────────────────────────────────────────

function CartItem({ item, onQtyChange, onRemove }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-gray-100 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="font-medium text-gray-900 truncate">{item.name}</p>
        <p className="text-sm text-gray-500">{fmt(item.sell_price)} / {item.unit}</p>
      </div>

      {/* Кнопки количества */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => onQtyChange(item.id, item.qty - 1)}
          className="w-9 h-9 rounded-xl bg-gray-100 text-gray-700 text-xl font-bold flex items-center justify-center hover:bg-gray-200 active:scale-95 transition-all"
        >
          −
        </button>
        <span className="w-8 text-center font-bold text-lg">{item.qty}</span>
        <button
          onClick={() => onQtyChange(item.id, item.qty + 1)}
          className="w-9 h-9 rounded-xl bg-gray-100 text-gray-700 text-xl font-bold flex items-center justify-center hover:bg-gray-200 active:scale-95 transition-all"
        >
          +
        </button>
      </div>

      <div className="w-24 text-right font-bold text-gray-900">
        {fmt(item.sell_price * item.qty)}
      </div>

      <button
        onClick={() => onRemove(item.id)}
        className="text-gray-300 hover:text-red-400 transition-colors text-xl ml-1"
      >
        ×
      </button>
    </div>
  );
}

// ── Модальное окно оплаты ──────────────────────────────────────────────────

function PaymentModal({ total, onConfirm, onClose, loading }) {
  const [paymentType, setPaymentType] = useState("cash");
  const [cashGiven, setCashGiven] = useState("");

  const change = cashGiven ? Math.max(0, Number(cashGiven) - total) : 0;

  const quickAmounts = [
    Math.ceil(total / 1000) * 1000,
    Math.ceil(total / 1000) * 1000 + 1000,
    Math.ceil(total / 1000) * 1000 + 2000,
    Math.ceil(total / 5000) * 5000,
  ].filter((v, i, a) => a.indexOf(v) === i && v >= total).slice(0, 4);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl">
        <h2 className="text-2xl font-bold text-gray-900 mb-1">Оплата</h2>
        <p className="text-4xl font-bold text-green-600 mb-6">{fmt(total)}</p>

        {/* Способ оплаты */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          {[
            { value: "cash", label: "💵 Наличные" },
            { value: "kaspi_pos", label: "💳 Kaspi POS" },
            { value: "kaspi_qr", label: "📱 Kaspi QR" },
          ].map((opt) => (
            <button
              key={opt.value}
              onClick={() => setPaymentType(opt.value)}
              className={`py-3 px-2 rounded-2xl text-sm font-medium transition-all ${
                paymentType === opt.value
                  ? "bg-blue-600 text-white shadow-md"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Наличные — поле сдачи */}
        {paymentType === "cash" && (
          <div className="mb-4">
            <label className="text-sm text-gray-500 mb-1 block">Получено наличных</label>
            <input
              type="number"
              value={cashGiven}
              onChange={(e) => setCashGiven(e.target.value)}
              placeholder={String(total)}
              className="w-full text-2xl font-bold border-2 border-gray-200 rounded-2xl px-4 py-3 focus:border-blue-500 outline-none"
              autoFocus
            />
            {/* Быстрые суммы */}
            <div className="flex gap-2 mt-2 flex-wrap">
              {quickAmounts.map((amt) => (
                <button
                  key={amt}
                  onClick={() => setCashGiven(String(amt))}
                  className="px-3 py-1 bg-gray-100 rounded-lg text-sm font-medium hover:bg-gray-200"
                >
                  {fmt(amt)}
                </button>
              ))}
            </div>
            {cashGiven && Number(cashGiven) >= total && (
              <p className="mt-3 text-lg font-bold text-green-600">
                Сдача: {fmt(change)}
              </p>
            )}
          </div>
        )}

        {paymentType.startsWith("kaspi") && (
          <div className="bg-blue-50 rounded-2xl p-4 mb-4 text-center">
            <p className="text-blue-700 font-medium">
              Комиссия Kaspi: {fmt(Math.round(total * 0.015))}
            </p>
            <p className="text-blue-500 text-sm mt-1">автоматически учтётся в расчёте</p>
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-4 rounded-2xl bg-gray-100 text-gray-600 font-bold text-lg hover:bg-gray-200"
          >
            Отмена
          </button>
          <button
            onClick={() => onConfirm(paymentType)}
            disabled={loading || (paymentType === "cash" && cashGiven && Number(cashGiven) < total)}
            className="flex-1 py-4 rounded-2xl bg-green-500 text-white font-bold text-lg hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed active:scale-98 transition-all"
          >
            {loading ? "..." : "✓ Провести"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Модальное окно успеха ─────────────────────────────────────────────────

function SuccessModal({ sale, onClose }) {
  const storeName = localStorage.getItem("store_name") || "Мой Магазин";
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl p-8 w-full max-w-sm shadow-2xl text-center">
        <div className="text-6xl mb-4">✅</div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Продажа проведена!</h2>
        <p className="text-3xl font-bold text-green-600 mb-2">{fmt(sale.total_amount)}</p>
        <p className="text-gray-500 mb-1">
          {sale.payment_type === "cash" ? "💵 Наличные"
            : sale.payment_type === "kaspi_pos" ? "💳 Kaspi POS"
            : "📱 Kaspi QR"}
        </p>
        <p className="text-sm text-gray-400 mb-6">
          Прибыль: {fmt(sale.gross_profit)}
        </p>

        <div className="flex gap-3">
          <button
            onClick={() => printReceipt(sale, storeName)}
            className="flex-1 py-3 bg-gray-100 text-gray-700 font-medium rounded-2xl hover:bg-gray-200 active:scale-95 transition-all text-sm"
          >
            🖨️ Чек
          </button>
          <button
            onClick={onClose}
            className="flex-2 flex-1 py-3 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 active:scale-95 transition-all"
            autoFocus
          >
            Новая продажа
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Главный экран кассы ───────────────────────────────────────────────────

export default function POSScreen() {
  const [cart, setCart] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastSale, setLastSale] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const searchRef = useRef(null);
  const barcodeBuffer = useRef("");
  const barcodeTimer = useRef(null);

  // ── Итоги корзины ────────────────────────────────────────────────────────
  const total = cart.reduce((sum, item) => sum + item.sell_price * item.qty, 0);
  const itemsCount = cart.reduce((sum, item) => sum + item.qty, 0);

  // ── Добавление товара в корзину ──────────────────────────────────────────
  const addToCart = useCallback((product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
    setSearchQuery("");
    setSearchResults([]);
    searchRef.current?.focus();
  }, []);

  // ── Изменение количества ─────────────────────────────────────────────────
  const handleQtyChange = useCallback((productId, newQty) => {
    if (newQty <= 0) {
      setCart((prev) => prev.filter((i) => i.id !== productId));
    } else {
      setCart((prev) =>
        prev.map((i) => (i.id === productId ? { ...i, qty: newQty } : i))
      );
    }
  }, []);

  // ── Удаление из корзины ──────────────────────────────────────────────────
  const removeFromCart = useCallback((productId) => {
    setCart((prev) => prev.filter((i) => i.id !== productId));
  }, []);

  // ── Поиск по штрихкоду ───────────────────────────────────────────────────
  const lookupBarcode = useCallback(async (barcode) => {
    if (!barcode.trim()) return;
    try {
      const { data } = await productsApi.byBarcode(barcode.trim());
      addToCart(data);
    } catch {
      setError(`Товар не найден: ${barcode}`);
      setTimeout(() => setError(null), 3000);
    }
  }, [addToCart]);

  // ── Обработчик ввода в поле поиска (штрихкод + ручной поиск) ────────────
  const handleSearchInput = useCallback(async (e) => {
    const value = e.target.value;
    setSearchQuery(value);

    if (!value.trim()) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const { data } = await productsApi.search(value);
      setSearchResults(data.slice(0, 6));
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  // ── Сканер: перехватываем быстрый ввод (сканер как клавиатура) ───────────
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Если фокус не на поле — собираем символы в буфер
      if (document.activeElement !== searchRef.current) {
        if (e.key === "Enter") {
          if (barcodeBuffer.current.length > 3) {
            lookupBarcode(barcodeBuffer.current);
          }
          barcodeBuffer.current = "";
          clearTimeout(barcodeTimer.current);
        } else if (e.key.length === 1) {
          barcodeBuffer.current += e.key;
          clearTimeout(barcodeTimer.current);
          barcodeTimer.current = setTimeout(() => {
            barcodeBuffer.current = "";
          }, 100);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lookupBarcode]);

  // ── Enter в поле поиска — если один результат, добавить ─────────────────
  const handleSearchKeyDown = async (e) => {
    if (e.key === "Enter") {
      if (searchResults.length === 1) {
        addToCart(searchResults[0]);
      } else if (searchQuery.trim()) {
        await lookupBarcode(searchQuery.trim());
      }
    }
    if (e.key === "Escape") {
      setSearchResults([]);
      setSearchQuery("");
    }
  };

  // ── Провести продажу ─────────────────────────────────────────────────────
  const confirmSale = async (paymentType) => {
    setLoading(true);
    try {
      const { data } = await salesApi.create({
        payment_type: paymentType,
        items: cart.map((item) => ({
          product_id: item.id,
          qty: item.qty,
          price: item.sell_price,
        })),
      });
      setLastSale(data);
      setCart([]);
      setShowPayment(false);
      setShowSuccess(true);
    } catch (err) {
      setError(err.response?.data?.detail || "Ошибка при проведении продажи");
      setTimeout(() => setError(null), 4000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen bg-gray-50 flex flex-col">
      {/* ── Шапка ── */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">🛒 Касса</h1>
        <div className="text-right">
          <p className="text-xs text-gray-400">
            {new Date().toLocaleDateString("ru-KZ", {
              weekday: "long", day: "numeric", month: "long",
            })}
          </p>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* ── Левая панель: поиск товаров ── */}
        <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
          {/* Поле поиска / сканера */}
          <div className="p-3 border-b border-gray-100">
            <div className="relative">
              <input
                ref={searchRef}
                value={searchQuery}
                onChange={handleSearchInput}
                onKeyDown={handleSearchKeyDown}
                placeholder="🔍 Штрихкод или название..."
                className="w-full px-4 py-3 text-base bg-gray-50 border-2 border-gray-200 rounded-2xl focus:border-blue-500 outline-none"
                autoFocus
              />
              {searching && (
                <div className="absolute right-3 top-3.5 text-gray-400 text-sm">...</div>
              )}
            </div>
          </div>

          {/* Результаты поиска */}
          <div className="flex-1 overflow-y-auto">
            {error && (
              <div className="mx-3 mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
                {error}
              </div>
            )}

            {searchResults.length > 0 && (
              <div className="p-2">
                {searchResults.map((product) => (
                  <button
                    key={product.id}
                    onClick={() => addToCart(product)}
                    className="w-full text-left p-3 rounded-xl hover:bg-blue-50 active:bg-blue-100 transition-colors mb-1 group"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 truncate group-hover:text-blue-700">
                          {product.name}
                        </p>
                        {product.barcode && (
                          <p className="text-xs text-gray-400">{product.barcode}</p>
                        )}
                      </div>
                      <div className="text-right ml-2">
                        <p className="font-bold text-blue-600">
                          {fmt(product.sell_price)}
                        </p>
                        <p className={`text-xs ${product.is_low_stock ? "text-red-500 font-medium" : "text-gray-400"}`}>
                          {product.stock_qty} {product.unit}
                          {product.is_low_stock && " ⚠️"}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {searchQuery && searchResults.length === 0 && !searching && (
              <div className="p-4 text-center text-gray-400 text-sm">
                Товар не найден
              </div>
            )}

            {!searchQuery && (
              <div className="p-4 text-center text-gray-400 text-sm mt-4">
                <p className="text-3xl mb-2">📷</p>
                <p>Отсканируйте штрихкод</p>
                <p>или введите название</p>
              </div>
            )}
            {!searchQuery && <QuickButtons onAdd={addToCart} />}
          </div>
        </div>

        {/* ── Правая панель: корзина ── */}
        <div className="flex-1 flex flex-col">
          {/* Список товаров */}
          <div className="flex-1 overflow-y-auto px-4 py-2">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-300">
                <p className="text-6xl mb-4">🛒</p>
                <p className="text-xl font-medium">Корзина пуста</p>
                <p className="text-sm mt-1">Добавьте товары через поиск</p>
              </div>
            ) : (
              cart.map((item) => (
                <CartItem
                  key={item.id}
                  item={item}
                  onQtyChange={handleQtyChange}
                  onRemove={removeFromCart}
                />
              ))
            )}
          </div>

          {/* ── Итог и кнопка оплаты ── */}
          <div className="bg-white border-t border-gray-200 p-4">
            <div className="flex justify-between items-center mb-3">
              <div>
                <p className="text-sm text-gray-500">
                  {itemsCount > 0 ? `${itemsCount} поз.` : ""}
                </p>
                <p className="text-3xl font-bold text-gray-900">{fmt(total)}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setCart([])}
                  disabled={cart.length === 0}
                  className="px-4 py-3 rounded-2xl bg-gray-100 text-gray-500 font-medium hover:bg-gray-200 disabled:opacity-40"
                >
                  Очистить
                </button>
                <button
                  onClick={() => setShowPayment(true)}
                  disabled={cart.length === 0}
                  className="px-8 py-3 rounded-2xl bg-green-500 text-white font-bold text-lg hover:bg-green-600 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-green-200"
                >
                  💰 Оплатить
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Модальные окна */}
      {showPayment && (
        <PaymentModal
          total={total}
          onConfirm={confirmSale}
          onClose={() => setShowPayment(false)}
          loading={loading}
        />
      )}

      {showSuccess && lastSale && (
        <SuccessModal
          sale={lastSale}
          onClose={() => {
            setShowSuccess(false);
            setLastSale(null);
            searchRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}
