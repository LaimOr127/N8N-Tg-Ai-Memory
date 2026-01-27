#!/usr/bin/env python3
import sqlite3
import json

DB_PATH = "/app/backend/data/webui.db"

conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()

# Проверяем все таблицы
print("=== ВСЕ ТАБЛИЦЫ ===")
cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = cursor.fetchall()
for table in tables:
    print(f"  - {table[0]}")

# Проверяем структуру таблицы connections если она есть
if any('connections' in str(t) for t in tables):
    print("\n=== СТРУКТУРА ТАБЛИЦЫ connections ===")
    cursor.execute("PRAGMA table_info(connections)")
    columns = cursor.fetchall()
    for col in columns:
        print(f"  {col[1]} ({col[2]})")
    
    print("\n=== ДАННЫЕ В ТАБЛИЦЕ connections ===")
    cursor.execute("SELECT * FROM connections")
    rows = cursor.fetchall()
    for row in rows:
        print(f"  {row}")

# Проверяем другие возможные таблицы для подключений
for table_name in ['connection', 'providers', 'models', 'settings']:
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name=?", (table_name,))
    if cursor.fetchone():
        print(f"\n=== ТАБЛИЦА {table_name} ===")
        cursor.execute(f"SELECT * FROM {table_name} LIMIT 5")
        rows = cursor.fetchall()
        for row in rows:
            print(f"  {row}")

conn.close()
