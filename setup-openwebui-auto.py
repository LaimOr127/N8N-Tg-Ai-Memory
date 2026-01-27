#!/usr/bin/env python3
# ============================================================================
# Автоматическая настройка подключения n8n в Open WebUI
# ============================================================================
# Этот скрипт автоматически добавляет подключение к n8n-proxy в Open WebUI
# через прямое редактирование SQLite базы данных
# ============================================================================

import sqlite3
import os
import sys
from datetime import datetime
import uuid

# Путь к базе данных Open WebUI
DB_PATH = "/app/backend/data/webui.db"

def setup_connection():
    """Добавляет подключение к n8n-proxy в Open WebUI"""
    
    if not os.path.exists(DB_PATH):
        print(f"❌ База данных не найдена: {DB_PATH}")
        return False
    
    try:
        # Подключаемся к базе данных
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # Проверяем структуру таблицы connections
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='connections'")
        table_exists = cursor.fetchone()
        
        if not table_exists:
            print("⚠️  Таблица 'connections' не существует, создаю...")
            # Создаем таблицу connections если её нет
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS connections (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    type TEXT NOT NULL,
                    base_url TEXT,
                    api_key TEXT,
                    models TEXT,
                    created_at TEXT,
                    updated_at TEXT
                )
            """)
            conn.commit()
        
        # Удаляем старое подключение если есть
        cursor.execute("""
            DELETE FROM connections 
            WHERE name = 'n8n-rag-agent' 
            OR base_url LIKE '%n8n-proxy%'
            OR base_url LIKE '%3002%'
        """)
        
        # Генерируем уникальный ID
        connection_id = str(uuid.uuid4()).replace('-', '')
        
        # Добавляем новое подключение
        now = datetime.now().isoformat()
        cursor.execute("""
            INSERT INTO connections (
                id, name, type, base_url, api_key, models, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            connection_id,
            'n8n-rag-agent',
            'openai',
            'http://n8n-proxy:3002/v1',
            'dummy-n8n',
            '["n8n-rag-agent"]',
            now,
            now
        ))
        
        conn.commit()
        conn.close()
        
        print("✅ Подключение 'n8n-rag-agent' успешно добавлено в базу данных!")
        return True
        
    except sqlite3.Error as e:
        print(f"❌ Ошибка при работе с базой данных: {e}")
        return False
    except Exception as e:
        print(f"❌ Неожиданная ошибка: {e}")
        return False

if __name__ == "__main__":
    print("=" * 50)
    print("Автоматическая настройка Open WebUI")
    print("=" * 50)
    print()
    
    success = setup_connection()
    
    if success:
        print()
        print("✅ Настройка завершена успешно!")
        print()
        print("Следующие шаги:")
        print("1. Перезапустите Open WebUI: docker restart open-webui")
        print("2. Откройте http://localhost:8080")
        print("3. Перейдите в Settings → Connections")
        print("4. Проверьте, что подключение 'n8n-rag-agent' появилось")
        print("5. Выберите модель 'n8n-rag-agent' в чате")
        sys.exit(0)
    else:
        print()
        print("❌ Настройка не удалась. Попробуйте вручную.")
        sys.exit(1)
