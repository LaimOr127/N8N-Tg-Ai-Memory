# 🔧 ИСПРАВЛЕНИЕ N8N: Ошибка в узле "Ollama (Change Base URL)"

## Проблема

Ошибка: **"Error in sub-node 'Ollama (Change Base URL)'"**

Этот узел использует credentials "OpenAi account" с измененным Base URL для подключения к Ollama.

## ✅ РЕШЕНИЕ

### Шаг 1: Проверьте и исправьте credentials в n8n

1. Откройте n8n: `http://localhost:5678`
2. Перейдите в **Credentials** (иконка ключа в левом меню)
3. Найдите credentials **"OpenAi account"**
4. Откройте их для редактирования

### Шаг 2: Проверьте настройки credentials

Убедитесь, что в credentials "OpenAi account" указано:

- **Base URL**: `http://ollama:11434/v1`
  - ⚠️ **ВАЖНО**: Используйте имя контейнера `ollama`, а не `localhost`
- **API Key**: Может быть любым (например, `ollama` или `dummy`)
  - Для локального Ollama API key не используется

### Шаг 3: Проверьте доступность Ollama из n8n

Убедитесь, что контейнер n8n может обращаться к контейнеру ollama:

```powershell
# Проверка сети
docker network inspect local_n8n_docker_default | Select-String -Pattern "ollama|n8n"
```

Если ollama не в той же сети, подключите его:
```powershell
docker network connect local_n8n_docker_default ollama
```

### Шаг 4: Перезапустите n8n

После исправления credentials:

```powershell
docker-compose restart n8n
```

### Шаг 5: Проверьте workflow

1. Откройте workflow "V3 Local Agentic RAG AI Agent"
2. Найдите узел "Ollama (Change Base URL)"
3. Убедитесь, что выбран правильный credential: "OpenAi account"
4. Попробуйте выполнить workflow снова

## 🔍 Альтернативное решение: Создайте новые credentials

Если проблема сохраняется:

1. В n8n перейдите в **Credentials** → **Add Credential** → **OpenAI**
2. Название: `Ollama Local`
3. Base URL: `http://ollama:11434/v1`
4. API Key: `ollama` (любое значение)
5. Сохраните
6. В workflow "V3 Local Agentic RAG AI Agent" найдите узел "Ollama (Change Base URL)"
7. Измените credential на новый "Ollama Local"

## ✅ Проверка

После исправления:

1. Откройте workflow
2. Ошибка должна исчезнуть
3. Workflow должен работать корректно

## 📝 Важные замечания

- **Base URL должен быть**: `http://ollama:11434/v1` (не `localhost`)
- **Ollama должен быть в той же Docker сети**, что и n8n
- **API Key не важен** для локального Ollama, но должен быть указан
