#!/usr/bin/env python3
# ============================================================================
# Активация подключений в Open WebUI
# ============================================================================
# Этот скрипт активирует все подключения к внешним AI сервисам в Open WebUI.
# Он обновляет записи в SQLite базе данных, устанавливая правильные URL
# для подключения к n8n-proxy и Ollama через внутренние имена Docker контейнеров.
# ============================================================================

# Импорт необходимых модулей
import sqlite3  # Работа с SQLite базой данных Open WebUI
import os  # Проверка существования файлов
import sys  # Завершение работы скрипта с кодом возврата
from datetime import datetime  # Метки времени для обновления записей

# Путь к SQLite базе данных Open WebUI внутри Docker контейнера
# Open WebUI хранит все настройки подключений в этой базе
DB_PATH = "/app/backend/data/webui.db"

def activate_connections():
    """
    Активирует все подключения в Open WebUI.
    
    Функция выполняет следующие действия:
    1. Проверяет существование базы данных
    2. Читает структуру таблицы connections
    3. Обновляет URL подключений на правильные внутренние адреса Docker
    4. Активирует подключения если есть соответствующие поля в БД
    
    Returns:
        bool: True если обновление успешно, False при ошибке
    """
    
    # Проверяем существование файла базы данных
    # Если Open WebUI еще не создал БД, скрипт не сможет работать
    if not os.path.exists(DB_PATH):
        print(f"❌ База данных не найдена: {DB_PATH}")
        return False
    
    try:
        # Открываем соединение с SQLite базой данных
        conn = sqlite3.connect(DB_PATH)
        # Создаем курсор для выполнения SQL запросов
        cursor = conn.cursor()
        
        # Получаем структуру таблицы connections через PRAGMA команду
        # PRAGMA table_info возвращает информацию о всех колонках таблицы
        cursor.execute("PRAGMA table_info(connections)")
        # Извлекаем только имена колонок (индекс 1 в каждой строке результата)
        columns = [col[1] for col in cursor.fetchall()]
        # Выводим список колонок для отладки
        print(f"Колонки в таблице connections: {columns}")
        
        # Читаем все существующие подключения из базы данных
        # Выбираем только ключевые поля: имя, тип и базовый URL
        cursor.execute("SELECT name, type, base_url FROM connections")
        connections = cursor.fetchall()
        # Выводим количество найденных подключений
        print(f"\nНайдено подключений: {len(connections)}")
        
        # Пробуем обновить подключения - возможно есть поле enabled, active или status
        # Разные версии Open WebUI могут использовать разные поля для активации
        # Если нет поля активации, просто обновим URL на правильные
        
        # Получаем текущую дату и время в формате ISO для поля updated_at
        now = datetime.now().isoformat()
        
        # Обновляем URL для n8n-proxy подключения
        # ВАЖНО: Используем имя Docker контейнера 'n8n-proxy' вместо 'localhost'
        # Внутри Docker сети контейнеры общаются по именам, а не через localhost
        # Ищем подключение либо по имени 'n8n-rag-agent', либо по порту 3002 в URL
        cursor.execute("""
            UPDATE connections 
            SET base_url = 'http://n8n-proxy:3002/v1',
                updated_at = ?
            WHERE name = 'n8n-rag-agent' OR base_url LIKE '%3002%'
        """, (now,))
        
        # Обновляем URL для Ollama подключения
        # Ollama работает на порту 11434 внутри Docker сети
        # Ищем подключение либо по типу 'ollama', либо по упоминанию 'ollama' в URL
        cursor.execute("""
            UPDATE connections 
            SET base_url = 'http://ollama:11434',
                updated_at = ?
            WHERE type = 'ollama' OR base_url LIKE '%ollama%'
        """, (now,))
        
        # Активируем подключения в зависимости от структуры таблицы
        # Разные версии Open WebUI используют разные поля для хранения статуса
        if 'enabled' in columns:
            # Если есть поле 'enabled', устанавливаем его в 1 (включено)
            cursor.execute("UPDATE connections SET enabled = 1")
            print("Активированы подключения через поле 'enabled'")
        elif 'active' in columns:
            # Если есть поле 'active', устанавливаем его в 1 (активно)
            cursor.execute("UPDATE connections SET active = 1")
            print("Активированы подключения через поле 'active'")
        elif 'status' in columns:
            # Если есть поле 'status', устанавливаем строковое значение 'active'
            cursor.execute("UPDATE connections SET status = 'active'")
            print("Активированы подключения через поле 'status'")
        else:
            # Если ни одно из полей активации не найдено, просто сообщаем об этом
            # URL всё равно обновлены, что может быть достаточно
            print("Поле для активации не найдено, обновлены только URL")
        
        # Сохраняем все изменения в базе данных
        # Без commit изменения не будут применены
        conn.commit()
        
        # Проверяем результат обновления - читаем подключения заново
        cursor.execute("SELECT name, type, base_url FROM connections")
        results = cursor.fetchall()
        # Выводим список обновленных подключений
        print("\nОбновленные подключения:")
        for r in results:
            # r[0] = имя, r[1] = тип, r[2] = base_url
            print(f"  ✓ {r[0]} ({r[1]}) - {r[2]}")
        
        # Закрываем соединение с базой данных
        conn.close()
        # Возвращаем True - операция успешна
        return True
        
    except Exception as e:
        # Если произошла любая ошибка (SQL, файловая система и т.д.)
        print(f"❌ Ошибка: {e}")
        # Импортируем модуль traceback для детальной информации об ошибке
        import traceback
        # Выводим полный стек вызовов для отладки
        traceback.print_exc()
        # Возвращаем False - операция не удалась
        return False

# Точка входа в скрипт - выполняется только при прямом запуске файла
if __name__ == "__main__":
    # Выводим красивый заголовок для информативности
    print("=" * 60)
    print("АКТИВАЦИЯ ПОДКЛЮЧЕНИЙ В OPEN WEBUI")
    print("=" * 60)
    print()
    
    # Вызываем основную функцию активации подключений
    success = activate_connections()
    
    # Проверяем результат выполнения
    if success:
        print()
        print("✅ Подключения обновлены!")
        print()
        # Напоминаем пользователю о необходимости перезапуска контейнера
        # Без перезапуска Open WebUI не прочитает обновленные настройки из БД
        print("Перезапустите Open WebUI:")
        print("  docker-compose restart open-webui")
        # Завершаем работу с кодом 0 (успех)
        sys.exit(0)
    else:
        # Завершаем работу с кодом 1 (ошибка)
        # Это позволяет автоматизированным скриптам определить провал операции
        sys.exit(1)
