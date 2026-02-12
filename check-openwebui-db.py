#!/usr/bin/env python3
# ============================================================================
# Диагностика структуры базы данных Open WebUI
# ============================================================================
# Этот скрипт выполняет детальный анализ SQLite базы данных Open WebUI:
# 1. Показывает список всех таблиц в базе
# 2. Детально отображает структуру таблицы connections (поля и типы)
# 3. Выводит содержимое таблицы connections и других связанных таблиц
# 
# Используется для глубокой диагностики когда возникают проблемы с
# подключениями или для понимания структуры данных Open WebUI.
# ============================================================================

import sqlite3  # Для работы с SQLite базой данных
import json  # Для форматирования JSON данных (если они есть в полях)

# Путь к базе данных Open WebUI
DB_PATH = "/app/backend/data/webui.db"

# Открываем соединение с базой
conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()

# ============================================================================
# Шаг 1: Получаем список ВСЕХ таблиц в базе данных
# ============================================================================
# sqlite_master - системная таблица SQLite, содержащая метаданные о всех объектах
print("=== ВСЕ ТАБЛИЦЫ ===")
cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = cursor.fetchall()
# Выводим каждую таблицу с отступом для читаемости
for table in tables:
    print(f"  - {table[0]}")

# ============================================================================
# Шаг 2: Проверяем структуру таблицы connections
# ============================================================================
# Проверяем существование таблицы connections в списке
if any('connections' in str(t) for t in tables):
    print("\n=== СТРУКТУРА ТАБЛИЦЫ connections ===")
    # PRAGMA table_info возвращает информацию о колонках:
    # cid, name, type, notnull, dflt_value, pk
    cursor.execute("PRAGMA table_info(connections)")
    columns = cursor.fetchall()
    # Выводим каждую колонку с её типом данных
    for col in columns:
        # col[1] - имя колонки, col[2] - тип данных (TEXT, INTEGER и т.д.)
        print(f"  {col[1]} ({col[2]})")
    
    # Выводим все записи из таблицы connections
    print("\n=== ДАННЫЕ В ТАБЛИЦЕ connections ===")
    cursor.execute("SELECT * FROM connections")
    rows = cursor.fetchall()
    # Выводим каждую строку целиком (все поля)
    for row in rows:
        print(f"  {row}")

# ============================================================================
# Шаг 3: Проверяем другие возможные таблицы для подключений
# ============================================================================
# В разных версиях Open WebUI могут использоваться разные названия таблиц
# Проверяем альтернативные варианты: connection, providers, models, settings
for table_name in ['connection', 'providers', 'models', 'settings']:
    # Проверяем существование таблицы
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name=?", (table_name,))
    if cursor.fetchone():
        # Если таблица существует, выводим её содержимое
        print(f"\n=== ТАБЛИЦА {table_name} ===")
        # Ограничиваем вывод 5 строками чтобы не захламлять консоль
        cursor.execute(f"SELECT * FROM {table_name} LIMIT 5")
        rows = cursor.fetchall()
        for row in rows:
            print(f"  {row}")

# Закрываем соединение с базой
conn.close()
