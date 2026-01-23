# 🔧 Автоматическое исправление credentials в n8n

## Проблема
Credentials не сохраняются - после сохранения данные сбрасываются к старым значениям.

## ✅ Решение

### Вариант 1: Исправление через браузер (РЕКОМЕНДУЕТСЯ)

1. **Откройте http://localhost:5678**
2. **Очистите кеш браузера:**
   - `Ctrl+Shift+Delete` → Очистить кеш → Обновить страницу (`F5`)

3. **Исправьте каждый credential:**

#### Postgres account:
- **Host:** `postgres` (НЕ localhost!)
- **Database:** `postgres`
- **User:** `postgres`
- **Password:** `SecurePostgres2024!`
- **Port:** `5432`
- **Test** → **Save**
- **Подождите 5 секунд** перед закрытием

#### OpenAi account:
- **Base URL:** `http://ollama:11434/v1` (с `/v1`!)
- **API Key:** `ollama-local` (любое значение)
- **Test** → **Save**
- **Подождите 5 секунд** перед закрытием

#### Ollama account:
- **Base URL:** `http://ollama:11434/v1` (с `/v1`!)
- **Test** → **Save**
- **Подождите 5 секунд** перед закрытием

4. **После каждого сохранения:**
   - Подождите 5 секунд
   - Обновите страницу (`F5`)
   - Откройте credential снова
   - Проверьте, что данные сохранились

### Вариант 2: Удаление и создание заново

Если данные все еще не сохраняются:

1. **Удалите старый credential:**
   - Credentials → Найдите credential → Удалите

2. **Создайте новый:**
   - Credentials → Add Credential
   - Выберите тип (Postgres/OpenAI/Ollama)
   - Введите правильные данные (см. выше)
   - Test → Save

3. **В workflow обновите credential:**
   - Откройте каждый узел, использующий credential
   - Выберите новый credential из списка
   - Сохраните workflow

## 🔍 Диагностика

### Проверка текущих credentials:

```powershell
# Список всех credentials
docker exec postgres psql -U postgres -c "SELECT name, type, updated_at FROM credentials_entity ORDER BY name;"
```

### Проверка логов n8n:

```powershell
docker logs n8n --tail 50 | Select-String -Pattern "credential|save|error" -Context 2
```

### Проверка прав доступа:

```powershell
docker exec n8n ls -la /home/node/.n8n/config
```

Должно быть: `-rw-------` (600)

## 💡 Возможные причины проблемы

1. **Кеш браузера** - очистите кеш
2. **Проблема с шифрованием** - проверьте `N8N_ENCRYPTION_KEY` в `.env`
3. **Проблема с правами доступа** - уже исправлено автоматически
4. **Конфликт версий** - перезапустите n8n

## ✅ Проверка после исправления

1. Откройте каждый credential
2. Убедитесь, что данные правильные:
   - Postgres: Host = `postgres`, Password = `SecurePostgres2024!`
   - OpenAi: Base URL = `http://ollama:11434/v1`
   - Ollama: Base URL = `http://ollama:11434/v1`
3. Выполните Test для каждого credential
4. Убедитесь, что все тесты проходят успешно

## 🚀 После исправления

1. **Активируйте workflow:**
   - Откройте "V3 Local Agentic RAG AI Agent"
   - Включите переключатель активации (зелёный)

2. **Проверьте работу:**
   - Отправьте тестовое сообщение через чат
   - Должен прийти ответ без ошибок

---

**Важно:** Если проблема сохраняется после всех шагов, создайте новые credentials с другими именами и обновите workflow для использования новых credentials.
