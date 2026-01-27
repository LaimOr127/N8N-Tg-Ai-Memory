# ⚡ БЫСТРОЕ ИСПРАВЛЕНИЕ N8N

## 🔴 Проблема
Ошибка: **"Error in sub-node 'Ollama (Change Base URL)'"**

## ✅ РЕШЕНИЕ (2 минуты)

### Шаг 1: Откройте n8n
```
http://localhost:5678
```

### Шаг 2: Откройте Credentials
1. В левом меню нажмите на **иконку ключа** (Credentials)
2. Найдите **"OpenAi account"**
3. Нажмите на него для редактирования

### Шаг 3: Исправьте настройки

**Проверьте и исправьте:**

1. **Base URL**: Должно быть `http://ollama:11434/v1`
   - ❌ НЕ `http://localhost:11434/v1`
   - ❌ НЕ `http://127.0.0.1:11434/v1`
   - ✅ ДА `http://ollama:11434/v1`

2. **API Key**: Может быть любым (например, `ollama` или `dummy`)
   - Для локального Ollama API key не используется, но поле должно быть заполнено

### Шаг 4: Сохраните
Нажмите **"Save"** или **"Update"**

### Шаг 5: Проверьте workflow
1. Вернитесь в workflow "V3 Local Agentic RAG AI Agent"
2. Ошибка должна исчезнуть
3. Если ошибка осталась - перезагрузите страницу (F5)

## 🔍 Если проблема сохраняется

### Вариант 1: Создайте новые credentials

1. **Credentials** → **Add Credential** → **OpenAI**
2. Название: `Ollama Local`
3. Base URL: `http://ollama:11434/v1`
4. API Key: `ollama`
5. Сохраните
6. В workflow найдите узел **"Ollama (Change Base URL)"**
7. Измените credential на **"Ollama Local"**

### Вариант 2: Проверьте доступность Ollama

```powershell
# Проверка из контейнера n8n
docker exec n8n ping -c 1 ollama

# Проверка API Ollama
curl http://localhost:11434/api/tags
```

### Вариант 3: Перезапустите n8n

```powershell
docker-compose restart n8n
```

## ✅ Проверка что все работает

После исправления:
1. Откройте workflow
2. Ошибка должна исчезнуть
3. Workflow должен работать

## 📝 Важно

- **Base URL**: `http://ollama:11434/v1` (имя контейнера, не localhost!)
- **Ollama уже в сети** - это проверено
- **API Key**: Любое значение (не используется локально)

---

**Главное действие:** Откройте credentials "OpenAi account" в n8n и убедитесь, что Base URL = `http://ollama:11434/v1`
