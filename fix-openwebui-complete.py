#!/usr/bin/env python3
# ============================================================================
# Полное исправление Open WebUI - правильный формат подключений
# ============================================================================

import sqlite3
import os
import sys
from datetime import datetime
import uuid
import json

DB_PATH = "/app/backend/data/webui.db"

def fix_connections():
    """Исправляет подключения в правильном формате для Open WebUI"""
    
    if not os.path.exists(DB_PATH):
        print(f"❌ База данных не найдена: {DB_PATH}")
        return False
    
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        now = datetime.now().isoformat()
        
        # Удаляем все старые подключения
        cursor.execute("DELETE FROM connections")
        print("Очистка старых подключений...")
        
        # 1. Ollama подключение - правильный формат
        print("Добавление Ollama...")
        ollama_id = str(uuid.uuid4()).replace('-', '')
        cursor.execute("""
            INSERT INTO connections (
                id, name, type, base_url, api_key, models, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            ollama_id,
            'Ollama',
            'ollama',
            'http://ollama:11434',
            '',
            '[]',  # Пустой массив - модели обнаружатся автоматически
            now,
            now
        ))
        print("   ✅ Ollama добавлен")
        
        # 2. n8n-proxy подключение
        print("Добавление n8n-rag-agent...")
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
            '[]',  # Пустой массив - модели обнаружатся автоматически через /v1/models
            now,
            now
        ))
        print("   ✅ n8n-rag-agent добавлен")
        
        conn.commit()
        conn.close()
        
        print()
        print("✅ Все подключения исправлены!")
        return True
        
    except Exception as e:
        print(f"❌ Ошибка: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    print("=" * 60)
    print("ПОЛНОЕ ИСПРАВЛЕНИЕ ПОДКЛЮЧЕНИЙ OPEN WEBUI")
    print("=" * 60)
    print()
    
    success = fix_connections()
    
    if success:
        print()
        print("Перезапустите Open WebUI:")
        print("  docker-compose restart open-webui")
        sys.exit(0)
    else:
        sys.exit(1)
