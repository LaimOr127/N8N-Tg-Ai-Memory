#!/usr/bin/env python3
# ============================================================================
# Активация подключений в Open WebUI
# ============================================================================

import sqlite3
import os
import sys
from datetime import datetime

DB_PATH = "/app/backend/data/webui.db"

def activate_connections():
    """Активирует все подключения в Open WebUI"""
    
    if not os.path.exists(DB_PATH):
        print(f"❌ База данных не найдена: {DB_PATH}")
        return False
    
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # Проверяем структуру таблицы
        cursor.execute("PRAGMA table_info(connections)")
        columns = [col[1] for col in cursor.fetchall()]
        print(f"Колонки в таблице connections: {columns}")
        
        # Проверяем текущие подключения
        cursor.execute("SELECT name, type, base_url FROM connections")
        connections = cursor.fetchall()
        print(f"\nНайдено подключений: {len(connections)}")
        
        # Пробуем обновить подключения - возможно есть поле enabled или active
        # Если нет такого поля, просто обновим URL чтобы они были правильными
        
        now = datetime.now().isoformat()
        
        # Обновляем URL для n8n-proxy - используем имя контейнера вместо localhost
        cursor.execute("""
            UPDATE connections 
            SET base_url = 'http://n8n-proxy:3002/v1',
                updated_at = ?
            WHERE name = 'n8n-rag-agent' OR base_url LIKE '%3002%'
        """, (now,))
        
        # Обновляем URL для Ollama - используем имя контейнера
        cursor.execute("""
            UPDATE connections 
            SET base_url = 'http://ollama:11434',
                updated_at = ?
            WHERE type = 'ollama' OR base_url LIKE '%ollama%'
        """, (now,))
        
        # Если есть поле enabled или active, активируем их
        if 'enabled' in columns:
            cursor.execute("UPDATE connections SET enabled = 1")
            print("Активированы подключения через поле 'enabled'")
        elif 'active' in columns:
            cursor.execute("UPDATE connections SET active = 1")
            print("Активированы подключения через поле 'active'")
        elif 'status' in columns:
            cursor.execute("UPDATE connections SET status = 'active'")
            print("Активированы подключения через поле 'status'")
        else:
            print("Поле для активации не найдено, обновлены только URL")
        
        conn.commit()
        
        # Проверяем результат
        cursor.execute("SELECT name, type, base_url FROM connections")
        results = cursor.fetchall()
        print("\nОбновленные подключения:")
        for r in results:
            print(f"  ✓ {r[0]} ({r[1]}) - {r[2]}")
        
        conn.close()
        return True
        
    except Exception as e:
        print(f"❌ Ошибка: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    print("=" * 60)
    print("АКТИВАЦИЯ ПОДКЛЮЧЕНИЙ В OPEN WEBUI")
    print("=" * 60)
    print()
    
    success = activate_connections()
    
    if success:
        print()
        print("✅ Подключения обновлены!")
        print()
        print("Перезапустите Open WebUI:")
        print("  docker-compose restart open-webui")
        sys.exit(0)
    else:
        sys.exit(1)
