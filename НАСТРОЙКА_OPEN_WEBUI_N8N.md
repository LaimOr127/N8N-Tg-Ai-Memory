# 🔧 Настройка Open WebUI для работы с n8n

## Проблема: Модель n8n-rag-agent не появляется автоматически

Если модель не появилась автоматически после перезапуска, выполните ручную настройку:

## ✅ Решение 1: Ручная настройка через интерфейс Open WebUI

### Шаг 1: Откройте Open WebUI
1. Откройте браузер: `http://localhost:8080` (или `http://YOUR_IP:8080`)
2. Войдите в систему (если требуется)

### Шаг 2: Добавьте OpenAI-совместимый провайдер
1. Нажмите на **шестеренку (Settings)** в левом верхнем углу
2. Перейдите в раздел **"Connections"** или **"Admin Settings"** → **"Connections"**
3. Найдите секцию **"OpenAI"** или нажмите **"Add Connection"**
4. Выберите **"OpenAI"** из списка провайдеров

### Шаг 3: Настройте подключение
Заполните следующие поля:

- **Connection Name**: `n8n RAG Agent` (любое имя)
- **API Base URL**: `http://n8n-proxy:3002/v1`
  - ⚠️ **ВАЖНО**: Если настраиваете с другого устройства, используйте IP адрес:
    - `http://YOUR_IP:3002/v1` (например, `http://192.168.1.100:3002/v1`)
- **API Key**: `dummy-n8n` (любой текст, не используется)
- **Models**: Оставьте пустым (модели обнаружатся автоматически)

### Шаг 4: Сохраните и проверьте
1. Нажмите **"Save"** или **"Test Connection"**
2. Вернитесь в главное окно чата
3. Нажмите на выпадающий список **"Выберите модель"**
4. Должна появиться модель **"n8n-rag-agent"**

---

## ✅ Решение 2: Проверка через API напрямую

### Проверка работы n8n-proxy

1. **Проверьте, что n8n-proxy работает:**
   ```powershell
   # Проверка health endpoint
   curl http://localhost:3002/health
   # Должен вернуть: {"status":"ok","service":"n8n-proxy"}
   ```

2. **Проверьте список моделей:**
   ```powershell
   # Проверка списка моделей
   curl http://localhost:3002/v1/models
   # Должен вернуть JSON с моделью "n8n-rag-agent"
   ```

3. **Проверьте работу n8n webhook:**
   ```powershell
   # Тестовый запрос к n8n
   curl -X POST http://localhost:3002/api/chat -H "Content-Type: application/json" -d "{\"chatInput\":\"Привет\",\"sessionId\":\"test-123\"}"
   ```

---

## ✅ Решение 3: Перезапуск всех сервисов

Если ничего не помогло, перезапустите все сервисы:

```powershell
# Остановить все сервисы
docker-compose --profile gpu-nvidia down
# или для CPU:
docker-compose --profile cpu down

# Запустить заново
docker-compose --profile gpu-nvidia up -d
# или для CPU:
docker-compose --profile cpu up -d

# Проверить логи n8n-proxy
docker-compose logs n8n-proxy

# Проверить логи open-webui
docker-compose logs open-webui
```

---

## ✅ Решение 4: Проверка конфигурации docker-compose

Убедитесь, что в `docker-compose.yml` правильно настроены переменные:

```yaml
open-webui:
  environment:
    - OPENAI_API_BASE_URLS=http://n8n-proxy:3002/v1
    - OPENAI_API_KEYS=dummy-n8n
    - OPENAI_API_BASE_URL=http://n8n-proxy:3002/v1  # Альтернативный формат
    - OPENAI_API_KEY=dummy-n8n
```

После изменения конфигурации:
```powershell
docker-compose restart open-webui
```

---

## 🔍 Диагностика проблем

### Проблема: Модель не появляется в списке

**Проверьте:**
1. ✅ n8n-proxy запущен: `docker ps | findstr n8n-proxy`
2. ✅ n8n-proxy доступен: `curl http://localhost:3002/health`
3. ✅ Модели доступны: `curl http://localhost:3002/v1/models`
4. ✅ n8n workflow опубликован (активен)
5. ✅ Open WebUI видит n8n-proxy в сети Docker

### Проблема: Ошибка при отправке сообщения

**Проверьте:**
1. ✅ n8n workflow активен (опубликован)
2. ✅ Webhook URL правильный: `http://n8n:5678/webhook/e104e40e-6134-4825-a6f0-8a646d882662/chat`
3. ✅ Логи n8n-proxy: `docker-compose logs n8n-proxy`
4. ✅ Логи n8n: `docker-compose logs n8n`

### Проблема: Доступ с другого устройства

**Если настраиваете с другого устройства:**
- Используйте IP адрес вместо `localhost`:
  - `http://YOUR_IP:8080` для Open WebUI
  - `http://YOUR_IP:3002/v1` для API Base URL в настройках

---

## 📝 Проверка 4 пункта: Улучшенный RAG поиск

### Что было улучшено:

1. **Многоуровневая стратегия поиска:**
   - Точный поиск → Частичный поиск → Поиск по всем полям → Полное сканирование

2. **Новые SQL запросы в описании инструмента:**
   - Получение всех уникальных наименований
   - Поиск по нескольким полям одновременно
   - Анализ всех данных в базе

3. **Обновленный системный промпт:**
   - Инструкции по использованию множественных стратегий поиска
   - Автоматическое переключение между стратегиями

### Как проверить:

1. **Импортируйте обновленный workflow в n8n:**
   - Откройте n8n: `http://localhost:5678`
   - Импортируйте workflow из `n8n/backup/workflows/V3_Local_Agentic_RAG_AI_Agent.json`
   - Убедитесь, что workflow **активен** (опубликован)

2. **Проверьте описание инструмента "Query Document Rows":**
   - Откройте workflow в n8n
   - Найдите ноду "Query Document Rows"
   - Проверьте, что в "Tool Description" есть раздел "СТРАТЕГИЯ ПОИСКА ПО ВСЕМ ДАННЫМ"

3. **Проверьте системный промпт:**
   - Найдите ноду "RAG AI Agent"
   - Проверьте System Message
   - Должна быть инструкция: "КРИТИЧЕСКИ ВАЖНО: Проходись по ВСЕМ данным в базе"

---

## 🚀 Быстрый старт после настройки

1. **Откройте Open WebUI:** `http://localhost:8080`
2. **Выберите модель:** "n8n-rag-agent" из списка
3. **Задайте вопрос:** Например, "Сколько времени нужно для сборки шкафа с панелями X, Y, Z?"
4. **Система автоматически:**
   - Отправит запрос в n8n через прокси
   - n8n выполнит поиск в базе данных
   - Вернет ответ через Open WebUI

---

## 📞 Если ничего не помогает

1. Проверьте логи всех сервисов:
   ```powershell
   docker-compose logs n8n-proxy
   docker-compose logs open-webui
   docker-compose logs n8n
   ```

2. Убедитесь, что все контейнеры запущены:
   ```powershell
   docker-compose ps
   ```

3. Проверьте сеть Docker:
   ```powershell
   docker network ls
   docker network inspect local_n8n_docker_default
   ```

4. Пересоздайте контейнеры:
   ```powershell
   docker-compose down
   docker-compose --profile gpu-nvidia up -d --build
   ```
