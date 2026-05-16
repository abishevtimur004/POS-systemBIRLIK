import { useState, useEffect } from "react";
import api from "../../api/client";

const ROLE_LABELS = {
  owner:   { label: "Владелец",  color: "bg-purple-100 text-purple-700" },
  cashier: { label: "Кассир",    color: "bg-blue-100 text-blue-700" },
  viewer:  { label: "Просмотр",  color: "bg-gray-100 text-gray-600" },
};

function UserForm({ user, onSave, onClose }) {
  const [form, setForm] = useState({
    name:     user?.name     ?? "",
    username: user?.username ?? "",
    password: "",
    role:     user?.role     ?? "cashier",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState("");

  const handleSave = async () => {
    if (!form.name || (!user && (!form.username || !form.password))) {
      setError("Заполните все обязательные поля");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (user?.id) {
        const payload = { name: form.name, role: form.role };
        if (form.password) payload.password = form.password;
        await api.patch(`/users/${user.id}`, payload);
      } else {
        await api.post("/users", form);
      }
      onSave();
    } catch (e) {
      setError(e.response?.data?.detail || "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl">
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-bold text-gray-900">
            {user?.id ? "Изменить пользователя" : "Новый пользователь"}
          </h2>
          <button onClick={onClose} className="text-gray-400 text-2xl">×</button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Имя *</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Например: Айгерим"
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-blue-500"
              autoFocus
            />
          </div>

          {!user?.id && (
            <div>
              <label className="text-sm text-gray-500 mb-1 block">Логин *</label>
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="Только латинские буквы"
                className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 font-mono outline-none focus:border-blue-500"
              />
            </div>
          )}

          <div>
            <label className="text-sm text-gray-500 mb-1 block">
              {user?.id ? "Новый пароль (если хотите изменить)" : "Пароль *"}
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={user?.id ? "Оставьте пустым, чтобы не менять" : "Минимум 6 символов"}
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="text-sm text-gray-500 mb-2 block">Роль</label>
            <div className="flex gap-2">
              {Object.entries(ROLE_LABELS).map(([value, { label }]) => (
                <button
                  key={value}
                  onClick={() => setForm({ ...form, role: value })}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    form.role === value
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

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

export default function UsersScreen({ onClose }) {
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const currentUsername = localStorage.getItem("user_name");

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/users");
      setUsers(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDeactivate = async (user) => {
    if (!confirm(`Деактивировать ${user.name}?`)) return;
    await api.patch(`/users/${user.id}`, { is_active: false });
    load();
  };

  return (
    <div className="fixed inset-0 bg-white z-50 overflow-y-auto">
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0">
        <h1 className="text-xl font-bold text-gray-900">👥 Пользователи</h1>
        <div className="flex gap-2">
          <button
            onClick={() => { setEditing({}); setShowForm(true); }}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700"
          >
            + Добавить
          </button>
          <button onClick={onClose} className="text-gray-400 text-3xl hover:text-gray-600">×</button>
        </div>
      </div>

      <div className="p-4 max-w-md mx-auto space-y-3 pb-8">
        {loading ? (
          <div className="text-center py-12 text-gray-400">Загружаем...</div>
        ) : (
          users.map((user) => {
            const roleInfo = ROLE_LABELS[user.role] || { label: user.role, color: "bg-gray-100 text-gray-600" };
            const isSelf = user.username === currentUsername;
            return (
              <div
                key={user.id}
                className={`bg-white border rounded-2xl p-4 ${
                  !user.is_active ? "opacity-50 border-gray-100" : "border-gray-200"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {/* Аватар */}
                    <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-600 text-base flex-shrink-0">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-gray-900">{user.name}</p>
                        {isSelf && (
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Вы</span>
                        )}
                        {!user.is_active && (
                          <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">Неактивен</span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 font-mono">{user.username}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${roleInfo.color}`}>
                      {roleInfo.label}
                    </span>
                    <button
                      onClick={() => { setEditing(user); setShowForm(true); }}
                      className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                      title="Редактировать"
                    >
                      ✏️
                    </button>
                    {!isSelf && user.is_active && (
                      <button
                        onClick={() => handleDeactivate(user)}
                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                        title="Деактивировать"
                      >
                        🚫
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {showForm && (
        <UserForm
          user={editing}
          onSave={() => { setShowForm(false); setEditing(null); load(); }}
          onClose={() => { setShowForm(false); setEditing(null); }}
        />
      )}
    </div>
  );
}
