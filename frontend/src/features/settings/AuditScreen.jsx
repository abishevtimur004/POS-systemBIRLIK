import { useState, useEffect } from "react";
import api from "../../api/client";

const ACTION_ICONS = {
  create_sale:          { icon: "🛒", color: "bg-green-100 text-green-700" },
  cancel_sale:          { icon: "↩️", color: "bg-red-100 text-red-700" },
  create_purchase:      { icon: "📦", color: "bg-blue-100 text-blue-700" },
  mark_obligation_paid: { icon: "✅", color: "bg-purple-100 text-purple-700" },
  login:                { icon: "🔑", color: "bg-gray-100 text-gray-600" },
};

function parseDetails(details) {
  if (!details) return null;
  try {
    const obj = JSON.parse(details);
    return Object.entries(obj)
      .map(([k, v]) => `${k}: ${v}`)
      .join(" · ");
  } catch {
    return details;
  }
}

export default function AuditScreen({ onClose }) {
  const [logs, setLogs]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage]       = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const PER_PAGE = 50;

  const load = async (reset = false) => {
    setLoading(true);
    const offset = reset ? 0 : page * PER_PAGE;
    try {
      const { data } = await api.get("/audit", { params: { limit: PER_PAGE, offset } });
      if (reset) {
        setLogs(data);
        setPage(1);
      } else {
        setLogs((prev) => [...prev, ...data]);
        setPage((p) => p + 1);
      }
      setHasMore(data.length === PER_PAGE);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(true); }, []);

  const grouped = logs.reduce((acc, log) => {
    const day = new Date(log.created_at).toLocaleDateString("ru-KZ", {
      weekday: "long", day: "numeric", month: "long",
    });
    if (!acc[day]) acc[day] = [];
    acc[day].push(log);
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 bg-white z-50 overflow-y-auto">
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0">
        <h1 className="text-xl font-bold text-gray-900">🕐 История действий</h1>
        <button onClick={onClose} className="text-gray-400 text-3xl hover:text-gray-600">×</button>
      </div>

      <div className="max-w-2xl mx-auto pb-8">
        {loading && logs.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-4xl mb-3">⏳</p>
            <p>Загружаем историю...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <p className="text-4xl mb-3">📋</p>
            <p>История пуста</p>
          </div>
        ) : (
          <>
            {Object.entries(grouped).map(([day, dayLogs]) => (
              <div key={day}>
                <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{day}</p>
                </div>
                {dayLogs.map((log) => {
                  const meta = ACTION_ICONS[log.action] || { icon: "📋", color: "bg-gray-100 text-gray-600" };
                  const details = parseDetails(log.details);
                  return (
                    <div key={log.id} className="flex items-start gap-3 px-4 py-3 border-b border-gray-100 hover:bg-gray-50">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0 ${meta.color}`}>
                        {meta.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium text-gray-900 text-sm">{log.action_label}</p>
                          <p className="text-xs text-gray-400 flex-shrink-0">
                            {new Date(log.created_at).toLocaleTimeString("ru-KZ", {
                              hour: "2-digit", minute: "2-digit",
                            })}
                          </p>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          👤 {log.user_name}
                          {details && <span className="text-gray-400"> · {details}</span>}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}

            {hasMore && (
              <div className="p-4 text-center">
                <button
                  onClick={() => load(false)}
                  disabled={loading}
                  className="px-6 py-3 bg-gray-100 text-gray-600 rounded-xl font-medium hover:bg-gray-200 disabled:opacity-50"
                >
                  {loading ? "Загружаем..." : "Загрузить ещё"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
