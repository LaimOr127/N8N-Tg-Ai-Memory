#!/usr/bin/env python3
# ============================================================================
# Полное исправление подключений в Open WebUI
# ============================================================================
# Этот скрипт добавляет ВСЕ необходимые подключения:
# 1. Ollama (локальные модели)
# 2. n8n-proxy (n8n-rag-agent)
# ============================================================================

import sqlite3
import os
import sys
from datetime import datetime
import uuid

# Путь к базе данных Open WebUI
DB_PATH = "/app/backend/data/webui.db"

def setup_all_connections():
    """Добавляет все необходимые подключения в Open WebUI"""
    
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
        
        now = datetime.now().isoformat()
        connections_added = 0
        
        # 1. Подключение к Ollama (локальные модели)
        print("Добавление подключения к Ollama...")
        cursor.execute("""
            DELETE FROM connections 
            WHERE name = 'Ollama Local' 
            OR (type = 'ollama' AND base_url LIKE '%ollama%')
        """)
        
        ollama_id = str(uuid.uuid4()).replace('-', '')
        cursor.execute("""
            INSERT INTO connections (
                id, name, type, base_url, api_key, models, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            ollama_id,
            'Ollama Local',
            'ollama',
            'http://ollama:11434',
            '',
            '[]',
            now,
            now
        ))
        connections_added += 1
        print("   ✅ Ollama подключение добавлено")
        
        # 2. Подключение к n8n-proxy (n8n-rag-agent)
        print("Добавление подключения к n8n-proxy...")
        cursor.execute("""
            DELETE FROM connections 
            WHERE name = 'n8n-rag-agent' 
            OR base_url LIKE '%n8n-proxy%'
            OR base_url LIKE '%3002%'
        """)
        
        n8n_id = str(uuid.uuid4()).replace('-', '')
        cursor.execute("""
            INSERT INTO connections (
                id, name, type, base_url, api_key, models, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            n8n_id,
            'n8n-rag-agent',
            'openai',
            'http://n8n-proxy:3002/v1',
            'dummy-n8n',
            '["n8n-rag-agent"]',
            now,
            now
        ))
        connections_added += 1
        print("   ✅ n8n-rag-agent подключение добавлено")
        
        conn.commit()
        conn.close()
        
        print()
        print(f"✅ Успешно добавлено {connections_added} подключений!")
        return True
        
    except sqlite3.Error as e:
        print(f"❌ Ошибка при работе с базой данных: {e}")
        return False
    except Exception as e:
        print(f"❌ Неожиданная ошибка: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    print("=" * 60)
    print("ИСПРАВЛЕНИЕ ПОДКЛЮЧЕНИЙ В OPEN WEBUI")
    print("=" * 60)
    print()
    
    success = setup_all_connections()
    
    if success:
        print()
        print("=" * 60)
        print("✅ ИСПРАВЛЕНИЕ ЗАВЕРШЕНО УСПЕШНО!")
        print("=" * 60)
        print()
        print("Добавленные подключения:")
        print("  1. Ollama Local - для локальных моделей")
        print("  2. n8n-rag-agent - для n8n workflow")
        print()
        print("Следующие шаги:")
        print("1. Перезапустите Open WebUI: docker restart open-webui")
        print("2. Откройте http://localhost:8080")
        print("3. Перейдите в Settings → Connections")
        print("4. Проверьте подключения:")
        print("   - Ollama Local")
        print("   - n8n-rag-agent")
        print("5. Выберите модель в чате")
        sys.exit(0)
    else:
        print()
        print("=" * 60)
        print("❌ ИСПРАВЛЕНИЕ НЕ УДАЛОСЬ")
        print("=" * 60)
        sys.exit(1)
