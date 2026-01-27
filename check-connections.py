#!/usr/bin/env python3
import sqlite3

DB_PATH = "/app/backend/data/webui.db"

conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()
cursor.execute("SELECT name, type, base_url FROM connections ORDER BY name")
results = cursor.fetchall()

print("=== ПОДКЛЮЧЕНИЯ В БАЗЕ ===")
for r in results:
    print(f"{r[0]} ({r[1]}) - {r[2]}")

conn.close()
