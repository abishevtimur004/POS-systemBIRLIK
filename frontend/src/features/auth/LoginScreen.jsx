import { useState } from "react";
import { authApi } from "../../api/client";

export default function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await authApi.login(username, password);
      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem("user_name", data.user_name);
      localStorage.setItem("user_role", data.user_role);
      onLogin();
    } catch {
      setError("Неверный логин или пароль");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-600 to-blue-800 flex items-center justify-center p-6">
      <div className="bg-white rounded-3xl p-8 w-full max-w-sm shadow-2xl">
        <div className="text-center mb-8">
          <p className="text-5xl mb-3">🛒</p>
          <h1 className="text-2xl font-bold text-gray-900">Мой Магазин</h1>
          <p className="text-gray-400 text-sm mt-1">Система учёта</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Логин</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Введите логин"
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-lg outline-none focus:border-blue-500"
              autoFocus
              autoComplete="username"
            />
          </div>
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Пароль</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Введите пароль"
              className="w-full border-2 border-gray-200 rounded-2xl px-4 py-3 text-lg outline-none focus:border-blue-500"
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3 text-red-600 text-sm text-center">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !username || !password}
            className="w-full py-4 bg-blue-600 text-white font-bold text-xl rounded-2xl hover:bg-blue-700 disabled:opacity-50 active:scale-95 transition-all mt-2"
          >
            {loading ? "Входим..." : "Войти"}
          </button>
        </form>
      </div>
    </div>
  );
}
