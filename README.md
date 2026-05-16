# 🛒 POS-система для малого магазина

Простая и быстрая система учёта продаж, закупок и финансов.

---

## Быстрый старт

### 1. Требования
- Docker + Docker Compose
- Node.js 18+ (для фронтенда)

### 2. Запустить базу данных и бэкенд

```bash
cd pos-system
docker compose up -d
```

Бэкенд поднимется на http://localhost:8000  
API документация: http://localhost:8000/docs  
pgAdmin: http://localhost:5050 (admin@pos.local / admin)

### 3. Создать первого пользователя (владелец)

```bash
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Владелец",
    "username": "owner",
    "password": "secret123",
    "role": "owner"
  }'
```

Создать кассира:
```bash
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Кассир Айгерим",
    "username": "cashier1",
    "password": "pass123",
    "role": "cashier"
  }'
```

### 4. Запустить фронтенд

```bash
cd frontend
npm install
npm run dev
```

Откроется на http://localhost:5173

---

## Структура проекта

```
pos-system/
├── backend/
│   └── app/
│       ├── api/v1/        ← HTTP эндпоинты
│       ├── models/        ← SQLAlchemy ORM модели
│       ├── schemas/       ← Pydantic схемы
│       ├── services/      ← Бизнес-логика
│       └── repositories/  ← SQL-запросы
├── frontend/
│   └── src/
│       ├── features/
│       │   ├── pos/       ← Касса
│       │   ├── purchases/ ← Закупки
│       │   ├── finances/  ← Финансы и резервы
│       │   ├── reports/   ← Отчёты
│       │   └── auth/      ← Авторизация
│       └── api/           ← axios клиент
└── docker-compose.yml
```

---

## API эндпоинты

| Метод | URL | Описание |
|-------|-----|----------|
| POST | /api/v1/auth/login | Войти |
| POST | /api/v1/auth/register | Создать пользователя |
| GET | /api/v1/products | Список товаров |
| GET | /api/v1/products/barcode/{barcode} | Поиск по штрихкоду |
| POST | /api/v1/products | Создать товар |
| POST | /api/v1/sales | Создать продажу |
| GET | /api/v1/sales/today | Итог дня |
| GET | /api/v1/sales | История продаж |
| POST | /api/v1/purchases | Создать закупку |
| GET | /api/v1/finances/dashboard | Финансовый дашборд |
| GET | /api/v1/finances/report | Отчёт за период |
| POST | /api/v1/finances/expenses | Добавить расход |
| POST | /api/v1/finances/obligations | Добавить обязательный платёж |
| GET | /api/v1/finances/obligations/upcoming | Ближайшие платежи |
| POST | /api/v1/finances/reserves/transfer | Пополнить резерв |

---

## Роли пользователей

| Роль | Касса | Закупки | Финансы | Настройки |
|------|-------|---------|---------|-----------|
| owner | ✅ | ✅ | ✅ | ✅ |
| cashier | ✅ | ✅ | просмотр | ❌ |
| viewer | ❌ | ❌ | просмотр | ❌ |

---

## Добавить товар через API

```bash
# Получить токен
TOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -d "username=owner&password=secret123" | jq -r .access_token)

# Добавить товар
curl -X POST http://localhost:8000/api/v1/products \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Вода Bonaqua 0.5л",
    "barcode": "4607050855116",
    "cost_price": 85,
    "sell_price": 120,
    "stock_qty": 50,
    "min_stock": 10,
    "unit": "шт"
  }'
```
