# 🔗 Настройка Open WebUI как интерфейса для n8n

## ✅ Что уже настроено

1. **Docker Compose конфигурация:**
   - ✅ `N8N_API_URL=http://n8n:5678`
   - ✅ `N8N_WEBHOOK_URL=http://n8n:5678`
   - ✅ `ENABLE_N8N_INTEGRATION=true`
   - ✅ `N8N_CHAT_TRIGGER_ENABLED=true`
   - ✅ Volume для `/data/shared` (загрузка файлов)

2. **n8n workflow:**
   - ✅ Workflow "V3 Local Agentic RAG AI Agent" с chat trigger активирован

## 🔧 Настройка в Open WebUI

### Шаг 1: Перезапустите Open WebUI

```powershell
docker restart open-webui
```

### Шаг 2: Настройте интеграцию в Open WebUI

1. **Откройте Open WebUI:**
   - Перейдите на http://localhost:8080
   - Войдите в свой аккаунт

2. **Настройте интеграцию с n8n:**
   - Перейдите в **Settings** (⚙️) → **Integrations**
   - Найдите раздел **n8n Integration** или **Custom Integrations**
   - Если раздела нет, проверьте версию Open WebUI (нужна версия с поддержкой n8n)

3. **Альтернативный способ (через Admin Settings):**
   - Если вы администратор, перейдите в **Admin Settings**
   - Найдите **Integrations** или **External Services**
   - Добавьте n8n:
     - **Name**: `n8n`
     - **URL**: `http://n8n:5678` (внутри Docker) или `http://localhost:5678` (снаружи)
     - **API Key**: оставьте пустым (если n8n без аутентификации)

### Шаг 3: Настройте n8n workflow как модель

1. **В Open WebUI:**
   - Перейдите в **Settings** → **Models**
   - Или в **Admin Settings** → **Models**

2. **Добавьте n8n workflow:**
   - Нажмите **"Add Model"** или **"Custom Model"**
   - **Model ID**: `n8n-rag-agent` (или любое имя)
   - **API Base URL**: `http://n8n:5678`
   - **API Type**: `Custom` или `OpenAI Compatible`
   - **Model Name**: `V3 Local Agentic RAG AI Agent`

### Шаг 4: Использование через Chat Trigger (рекомендуется)

Если Open WebUI поддерживает n8n chat triggers напрямую:

1. **В Open WebUI:**
   - Создайте новый чат
   - В настройках чата выберите **"n8n Workflow"** или **"Custom Integration"**
   - Выберите workflow: `V3 Local Agentic RAG AI Agent`

2. **Или используйте API напрямую:**
   - Open WebUI будет отправлять запросы на webhook n8n
   - URL webhook: `http://n8n:5678/webhook/chat/e104e40e-6134-4825-a6f0-8a646d882662`

## 📁 Загрузка файлов

### Способ 1: Через Open WebUI (если поддерживается)

1. В чате Open WebUI нажмите на иконку **📎** (прикрепить файл)
2. Выберите файл (PDF, TXT, CSV, Excel)
3. Файл будет автоматически загружен в `/data/shared` и обработан workflow

### Способ 2: Прямая загрузка в папку

1. Скопируйте файл в папку:
   ```
   D:\work\DiGroup\local_n8n_docker\shared\
   ```
2. Workflow автоматически обработает файл при добавлении

### Способ 3: Через API (программно)

```powershell
# Загрузка файла через n8n API
$filePath = "D:\work\DiGroup\local_n8n_docker\shared\test.pdf"
$fileContent = [System.IO.File]::ReadAllBytes($filePath)
$base64 = [Convert]::ToBase64String($fileContent)

Invoke-RestMethod -Uri "http://localhost:5678/webhook/chat/e104e40e-6134-4825-a6f0-8a646d882662" `
  -Method POST `
  -ContentType "application/json" `
  -Body (@{
    chatInput = "Обработай этот файл"
    sessionId = "test123"
    file = $base64
  } | ConvertTo-Json)
```

## 🔍 Проверка интеграции

### 1. Проверьте доступность n8n из Open WebUI

```powershell
# Проверка из контейнера Open WebUI
docker exec open-webui wget -qO- http://n8n:5678/api/v1/health
```

Должен вернуться статус `{"status":"ok"}`

### 2. Проверьте webhook n8n

```powershell
# Тест webhook напрямую
Invoke-RestMethod -Uri "http://localhost:5678/webhook/chat/e104e40e-6134-4825-a6f0-8a646d882662" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"chatInput": "Привет, это тест", "sessionId": "test123"}'
```

### 3. Проверьте логи

```powershell
# Логи Open WebUI
docker logs open-webui --tail 50

# Логи n8n
docker logs n8n --tail 50
```

## 🎯 Использование

### Через Open WebUI интерфейс:

1. Откройте http://localhost:8080
2. Создайте новый чат
3. Выберите модель (если настроена) или используйте chat trigger
4. Введите вопрос или загрузите файл
5. Получите ответ от n8n workflow

### Примеры запросов:

- "Сколько будет собираться шкаф, содержащий вот эти наименования: [список]"
- "Обработай файл test.csv"
- "Найди информацию о проекте X"

## ⚠️ Устранение проблем

### Проблема: Open WebUI не видит n8n

**Решение:**
1. Проверьте, что оба контейнера запущены:
   ```powershell
   docker ps | Select-String "n8n|open-webui"
   ```

2. Проверьте сеть Docker:
   ```powershell
   docker network inspect local_n8n_docker_default | Select-String "n8n|open-webui"
   ```

3. Перезапустите оба контейнера:
   ```powershell
   docker restart n8n open-webui
   ```

### Проблема: Файлы не загружаются

**Решение:**
1. Проверьте права доступа к папке `shared`:
   ```powershell
   ls -la shared
   ```

2. Проверьте, что volume смонтирован:
   ```powershell
   docker inspect open-webui | Select-String "shared"
   ```

3. Убедитесь, что workflow активирован в n8n

### Проблема: Chat trigger не работает

**Решение:**
1. Проверьте, что workflow активирован в n8n
2. Проверьте webhook URL в ноде "When chat message received"
3. Убедитесь, что `N8N_CHAT_TRIGGER_ENABLED=true` в docker-compose.yml

## 📝 Дополнительная настройка

### Настройка через переменные окружения (если нужно)

Если Open WebUI не подхватывает настройки автоматически, можно добавить в `.env`:

```env
# Open WebUI n8n Integration
OPEN_WEBUI_N8N_URL=http://n8n:5678
OPEN_WEBUI_N8N_ENABLED=true
```

И перезапустить:
```powershell
docker-compose restart open-webui
```

## ✅ Итоговая проверка

После настройки должно работать:

1. ✅ Open WebUI доступен на http://localhost:8080
2. ✅ n8n доступен на http://localhost:5678
3. ✅ Open WebUI может отправлять запросы в n8n
4. ✅ Файлы можно загружать через Open WebUI или в папку `shared`
5. ✅ Workflow обрабатывает запросы и возвращает ответы
