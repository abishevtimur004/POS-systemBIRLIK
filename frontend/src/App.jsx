import { useState, useEffect } from "react";
import POSScreen        from "./features/pos/POSScreen";
import PurchaseScreen   from "./features/purchases/PurchaseScreen";
import FinanceDashboard from "./features/finances/FinanceDashboard";
import ReportsScreen    from "./features/reports/ReportsScreen";
import ProductsScreen   from "./features/products/ProductsScreen";
import ObligationsScreen from "./features/obligations/ObligationsScreen";
import CashCloseScreen  from "./features/cashclose/CashCloseScreen";
import ReturnScreen     from "./features/pos/ReturnScreen";
import UsersScreen      from "./features/settings/UsersScreen";
import AuditScreen      from "./features/settings/AuditScreen";
import KaspiAnalytics   from "./features/finances/KaspiAnalytics";
import LoginScreen      from "./features/auth/LoginScreen";

const TABS = [
  { key: "pos",       label: "Касса",   icon: "🛒" },
  { key: "products",  label: "Товары",  icon: "🏪" },
  { key: "purchases", label: "Закупки", icon: "📦" },
  { key: "finances",  label: "Финансы", icon: "💰" },
  { key: "reports",   label: "Отчёты",  icon: "📊" },
];

export default function App() {
  const [tab, setTab]               = useState("pos");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [checking, setChecking]     = useState(true);
  const [showClose, setShowClose]   = useState(false);
  const [showObligs, setShowObligs] = useState(false);
  const [showReturn, setShowReturn] = useState(false);
  const [showUsers, setShowUsers]   = useState(false);
  const [showAudit, setShowAudit]   = useState(false);
  const [showKaspi, setShowKaspi]   = useState(false);
  const [showMenu, setShowMenu]     = useState(false);
  const [userName, setUserName]     = useState("");
  const [userRole, setUserRole]     = useState("");

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    setIsLoggedIn(!!token);
    setUserName(localStorage.getItem("user_name") || "");
    setUserRole(localStorage.getItem("user_role") || "");
    setChecking(false);
  }, []);

  const handleLogout = () => { localStorage.clear(); setIsLoggedIn(false); };

  if (checking) return null;
  if (!isLoggedIn) {
    return (
      <LoginScreen
        onLogin={() => {
          setIsLoggedIn(true);
          setUserName(localStorage.getItem("user_name") || "");
          setUserRole(localStorage.getItem("user_role") || "");
        }}
      />
    );
  }

  const isOwner = userRole === "owner";

  return (
    <div className="flex flex-col h-screen bg-gray-50 overflow-hidden">

      {/* ── Верхняя панель ── */}
      <header className="bg-white border-b border-gray-100 px-4 py-2 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-xl">🛒</span>
          <span className="font-bold text-gray-800 text-sm hidden sm:block">Мой Магазин</span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Возврат — только на кассе */}
          {tab === "pos" && (
            <button
              onClick={() => setShowReturn(true)}
              className="px-3 py-1.5 text-xs font-medium bg-orange-50 text-orange-600 rounded-xl hover:bg-orange-100"
            >
              ↩️ Возврат
            </button>
          )}

          {/* Kaspi аналитика */}
          <button
            onClick={() => setShowKaspi(true)}
            className="px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 hidden sm:block"
          >
            💳 Kaspi
          </button>

          {/* Закрытие кассы */}
          <button
            onClick={() => setShowClose(true)}
            className="px-3 py-1.5 text-xs font-medium bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200"
          >
            🔒 Касса
          </button>

          {/* Меню (три точки) */}
          <div className="relative">
            <button
              onClick={() => setShowMenu((v) => !v)}
              className="w-8 h-8 rounded-xl bg-gray-50 text-gray-500 hover:bg-gray-100 flex items-center justify-center text-lg"
            >
              ⋮
            </button>
            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute right-0 top-10 z-40 bg-white border border-gray-200 rounded-2xl shadow-xl py-1.5 w-48">
                  <button
                    onClick={() => { setShowObligs(true); setShowMenu(false); }}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 flex items-center gap-2"
                  >
                    📋 Платежи и резервы
                  </button>
                  <button
                    onClick={() => { setShowKaspi(true); setShowMenu(false); }}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 flex items-center gap-2 sm:hidden"
                  >
                    💳 Kaspi аналитика
                  </button>
                  {isOwner && (
                    <>
                      <div className="border-t border-gray-100 my-1" />
                      <button
                        onClick={() => { setShowUsers(true); setShowMenu(false); }}
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 flex items-center gap-2"
                      >
                        👥 Пользователи
                      </button>
                      <button
                        onClick={() => { setShowAudit(true); setShowMenu(false); }}
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 flex items-center gap-2"
                      >
                        🕐 История действий
                      </button>
                    </>
                  )}
                  <div className="border-t border-gray-100 my-1" />
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-red-50 text-red-500 flex items-center gap-2"
                  >
                    ↩ Выйти ({userName})
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Контент ── */}
      <main className="flex-1 overflow-y-auto">
        {tab === "pos"       && <POSScreen />}
        {tab === "products"  && <ProductsScreen />}
        {tab === "purchases" && <PurchaseScreen />}
        {tab === "finances"  && <FinanceDashboard />}
        {tab === "reports"   && <ReportsScreen />}
      </main>

      {/* ── Нижняя навигация ── */}
      <nav className="bg-white border-t border-gray-200 flex flex-shrink-0">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 flex flex-col items-center py-2 gap-0.5 transition-colors ${
              tab === t.key ? "text-blue-600" : "text-gray-400 hover:text-gray-600"
            }`}
          >
            <span className="text-xl leading-none">{t.icon}</span>
            <span className="text-[10px] font-medium">{t.label}</span>
            {tab === t.key && <span className="w-1 h-1 rounded-full bg-blue-600" />}
          </button>
        ))}
      </nav>

      {/* ── Оверлеи ── */}
      {showReturn  && <ReturnScreen    onClose={() => setShowReturn(false)} />}
      {showClose   && <CashCloseScreen onClose={() => setShowClose(false)} />}
      {showKaspi   && <KaspiAnalytics  onClose={() => setShowKaspi(false)} />}
      {showUsers   && <UsersScreen     onClose={() => setShowUsers(false)} />}
      {showAudit   && <AuditScreen     onClose={() => setShowAudit(false)} />}
      {showObligs  && (
        <div className="fixed inset-0 z-50 bg-gray-50 overflow-y-auto">
          <ObligationsScreen />
          <button
            onClick={() => setShowObligs(false)}
            className="fixed top-3 right-4 z-50 w-9 h-9 flex items-center justify-center bg-white rounded-full shadow-lg text-gray-500 text-xl hover:text-gray-800"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
