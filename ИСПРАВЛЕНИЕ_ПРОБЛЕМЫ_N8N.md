# 🔧 Автоматическое исправление проблемы n8n с Ollama

## Проблема
- Workflow неактивен (Inactive)
- Ошибка "Request timed out" в узле "Ollama (Change Base URL)"
- Запросы не обрабатываются

## ✅ Автоматическая проверка системы

Система проверена:
- ✅ Ollama контейнер запущен и работает
- ✅ Модели загружены: `qwen2.5:7b-instruct-q4_K_M`, `nomic-embed-text:latest`, `gpt-oss:20b`
- ✅ Ollama доступен из контейнера n8n по адресу `http://ollama:11434`
- ✅ PostgreSQL работает, таблицы созданы, данные есть

## 🔧 Шаги исправления (выполните в браузере)

### Шаг 1: Исправьте credential "OpenAi account"

1. Откройте **http://localhost:5678** в браузере
2. Перейдите в **Credentials** (иконка ключа в левом меню)
3. Найдите и откройте credential **"OpenAi account"**
4. **Исправьте Base URL:**
   ```
   http://ollama:11434/v1
   ```
   ⚠️ **КРИТИЧЕСКИ ВАЖНО:**
   - Должно быть `ollama`, НЕ `localhost`!
   - Должен быть `/v1` в конце!
5. **API Key:** можно оставить любое значение (например, `ollama-local`)
6. Нажмите **"Test"** → должно показать успех
7. Нажмите **"Save"**

### Шаг 2: Активируйте workflow

1. Вернитесь в **Workflows**
2. Откройте **"V3 Local Agentic RAG AI Agent"**
3. **АКТИВИРУЙТЕ workflow** (переключатель в правом верхнем углу)
   - Должен стать зелёным/активным
   - ⚠️ **БЕЗ АКТИВАЦИИ WORKFLOW НЕ РАБОТАЕТ!**

### Шаг 3: Проверьте узел "Ollama (Change Base URL)"

1. В workflow найдите узел **"Ollama (Change Base URL"**
2. Откройте его
3. Проверьте:
   - **Credential:** должен быть выбран "OpenAi account"
   - **Model:** должна быть `qwen2.5:7b-instruct-q4_K_M`
4. Сохраните workflow

### Шаг 4: Проверьте другие credentials (опционально)

Убедитесь, что все credentials настроены правильно:

**"Ollama account":**
- Base URL: `http://ollama:11434/v1`
- API Key: можно оставить пустым

**"Postgres account":**
- Host: `postgres` (НЕ `localhost`!)
- Database: `postgres`
- User: `postgres`
- Password: из вашего `.env` файла
- Port: `5432`

## 🧪 Тестирование

После исправления попробуйте отправить запрос через чат в workflow:

1. В workflow нажмите на узел **"When chat message received"**
2. Внизу откройте вкладку **"Chat"**
3. Отправьте тестовое сообщение: "Привет, что ты умеешь?"
4. Должен прийти ответ без ошибок

## 📊 Проверка статуса

Выполните в терминале:

```powershell
# Проверка статуса контейнеров
docker ps | findstr "n8n\|ollama\|postgres"

# Проверка моделей Ollama
docker exec ollama ollama list

# Проверка логов n8n (если есть ошибки)
docker logs n8n --tail 50

# Проверка подключения к Ollama из n8n
docker exec n8n wget -qO- --timeout=5 http://ollama:11434/api/tags
```

## 🐛 Если проблема сохраняется

1. **Проверьте логи n8n:**
   ```powershell
   docker logs n8n --tail 100
   ```

2. **Перезапустите n8n:**
   ```powershell
   docker restart n8n
   ```

3. **Проверьте, что все контейнеры запущены:**
   ```powershell
   docker ps
   ```

4. **Проверьте настройки в .env файле:**
   - Убедитесь, что `POSTGRES_PASSWORD` правильный
   - Убедитесь, что все необходимые переменные установлены

## ✅ Ожидаемый результат

После выполнения всех шагов:
- ✅ Workflow активирован (зелёный переключатель)
- ✅ Credential "OpenAi account" имеет Base URL `http://ollama:11434/v1`
- ✅ Запросы обрабатываются без таймаутов
- ✅ Чат в workflow работает

---

**Примечание:** Если вы не можете найти credential "OpenAi account", создайте его заново:
1. Credentials → Add Credential → OpenAI
2. Name: `OpenAi account`
3. Base URL: `http://ollama:11434/v1`
4. API Key: `ollama-local` (любое значение)
5. Test → Save
