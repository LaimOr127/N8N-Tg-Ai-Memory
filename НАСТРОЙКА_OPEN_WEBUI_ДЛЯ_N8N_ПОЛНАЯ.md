# 🔗 Полная настройка Open WebUI как интерфейса для n8n

## 📋 Текущая ситуация

- ✅ n8n запущен и доступен на http://localhost:5678
- ✅ Open WebUI запущен и доступен на http://localhost:8080
- ✅ Workflow "V3 Local Agentic RAG AI Agent" опубликован
- ✅ Webhook ID: `e104e40e-6134-4825-a6f0-8a646d882662`
- ⚠️ Автоматическое соединение не работает (Open WebUI не имеет встроенной поддержки n8n)

## 🎯 Решение: Настройка через кастомную модель

Open WebUI не имеет встроенной интеграции с n8n, но мы можем создать кастомную модель, которая будет отправлять запросы на webhook n8n.

### Вариант 1: Настройка через Custom Model (рекомендуется)

#### Шаг 1: Откройте Open WebUI

1. Перейдите на http://localhost:8080
2. Войдите в свой аккаунт

#### Шаг 2: Добавьте кастомную модель

1. Перейдите в **Settings** (⚙️) → **Models**
2. Нажмите **"Add Model"** или **"Custom Model"**
3. Заполните:
   - **Model ID**: `n8n-rag-agent`
   - **Model Name**: `n8n RAG Agent` (или любое имя)
   - **API Base URL**: `http://n8n:5678` (внутри Docker) или `http://localhost:5678` (снаружи)
   - **API Type**: `Custom` или `OpenAI Compatible`
   - **API Key**: оставьте пустым (если n8n без аутентификации)

#### Шаг 3: Настройте Function Calling (для отправки на webhook)

К сожалению, Open WebUI не поддерживает прямую отправку на webhook через кастомную модель. Нужен другой подход.

### Вариант 2: Использование через Function Calling (лучший способ)

#### Шаг 1: Создайте Function в Open WebUI

1. В Open WebUI перейдите в **Settings** → **Functions** (если доступно)
2. Или используйте встроенный редактор функций

#### Шаг 2: Создайте скрипт для отправки на webhook

Создайте файл `n8n-webhook-function.js`:

```javascript
// Функция для отправки запросов в n8n
async function callN8nWebhook(chatInput, sessionId) {
  const webhookUrl = 'http://n8n:5678/webhook/chat/e104e40e-6134-4825-a6f0-8a646d882662';
  
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      chatInput: chatInput,
      sessionId: sessionId || 'default-session'
    })
  });
  
  return await response.json();
}
```

### Вариант 3: Использование через API напрямую (самый простой)

#### Настройка через веб-интерфейс Open WebUI

1. **Откройте Open WebUI**: http://localhost:8080
2. **Создайте новый чат**
3. **В настройках чата** (если доступно):
   - Выберите **"Custom API"** или **"External Service"**
   - URL: `http://localhost:5678/webhook/chat/e104e40e-6134-4825-a6f0-8a646d882662`
   - Method: POST
   - Content-Type: application/json

#### Или используйте curl/Postman для тестирования:

```powershell
# Тест отправки сообщения в n8n
Invoke-RestMethod -Uri "http://localhost:5678/webhook/chat/e104e40e-6134-4825-a6f0-8a646d882662" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{
    "chatInput": "Привет, это тест из Open WebUI",
    "sessionId": "open-webui-session-123"
  }'
```

### Вариант 4: Создание промежуточного API (рекомендуется для продакшена)

Создайте простой Node.js сервис, который будет:
1. Принимать запросы от Open WebUI
2. Отправлять их в n8n webhook
3. Возвращать ответы обратно в Open WebUI

## 📁 Загрузка файлов

### Способ 1: Прямая загрузка в папку shared

1. Скопируйте файл в папку:
   ```
   D:\work\DiGroup\local_n8n_docker\shared\
   ```
2. Workflow автоматически обработает файл при добавлении (через Local File Trigger)

### Способ 2: Через API с файлом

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
    fileName = "test.pdf"
  } | ConvertTo-Json)
```

## 🔧 Автоматическая настройка через скрипт

Создайте файл `setup-open-webui-n8n.ps1`:

```powershell
# Скрипт для настройки Open WebUI для работы с n8n

Write-Host "Настройка Open WebUI для работы с n8n..." -ForegroundColor Cyan

# Проверка доступности сервисов
Write-Host "`nПроверка доступности сервисов..." -ForegroundColor Yellow
try {
    $n8nHealth = Invoke-RestMethod -Uri "http://localhost:5678/api/v1/health" -Method GET
    Write-Host "  ✓ n8n доступен" -ForegroundColor Green
} catch {
    Write-Host "  ✗ n8n недоступен: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

try {
    $webuiHealth = Invoke-RestMethod -Uri "http://localhost:8080/api/v1/health" -Method GET -ErrorAction SilentlyContinue
    Write-Host "  ✓ Open WebUI доступен" -ForegroundColor Green
} catch {
    Write-Host "  ⚠ Open WebUI может быть недоступен через API" -ForegroundColor Yellow
}

# Тест webhook
Write-Host "`nТест webhook n8n..." -ForegroundColor Yellow
$webhookId = "e104e40e-6134-4825-a6f0-8a646d882662"
$webhookUrl = "http://localhost:5678/webhook/chat/$webhookId"

try {
    $response = Invoke-RestMethod -Uri $webhookUrl `
        -Method POST `
        -ContentType "application/json" `
        -Body '{"chatInput": "Тест подключения", "sessionId": "setup-test"}' `
        -TimeoutSec 10
    Write-Host "  ✓ Webhook работает!" -ForegroundColor Green
    Write-Host "  Ответ: $($response | ConvertTo-Json -Compress)" -ForegroundColor Gray
} catch {
    Write-Host "  ✗ Webhook не работает: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "  Проверьте, что workflow активирован в n8n" -ForegroundColor Yellow
}

Write-Host "`n=== Инструкция по настройке ===" -ForegroundColor Cyan
Write-Host "1. Откройте Open WebUI: http://localhost:8080" -ForegroundColor White
Write-Host "2. Войдите в аккаунт" -ForegroundColor White
Write-Host "3. Используйте один из вариантов подключения:" -ForegroundColor White
Write-Host "   - Вариант 1: Прямой вызов webhook через API" -ForegroundColor Gray
Write-Host "   - Вариант 2: Загрузка файлов в папку shared/" -ForegroundColor Gray
Write-Host "   - Вариант 3: Создание промежуточного API сервиса" -ForegroundColor Gray
Write-Host "`nWebhook URL: $webhookUrl" -ForegroundColor Yellow
```

## 🎯 Рекомендуемое решение: Промежуточный API сервис

Создайте простой Node.js/Express сервис, который будет:
1. Принимать запросы от Open WebUI
2. Отправлять их в n8n
3. Обрабатывать файлы
4. Возвращать ответы

Это самый надежный способ интеграции.

## ✅ Проверка работы

### 1. Проверка webhook

```powershell
Invoke-RestMethod -Uri "http://localhost:5678/webhook/chat/e104e40e-6134-4825-a6f0-8a646d882662" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"chatInput": "Привет", "sessionId": "test123"}'
```

### 2. Проверка загрузки файлов

1. Скопируйте файл в `shared/`
2. Проверьте логи n8n:
   ```powershell
   docker logs n8n --tail 50 | Select-String "Local File Trigger"
   ```

### 3. Проверка ответов

Откройте n8n → Workflows → V3 Local Agentic RAG AI Agent → Executions
Проверьте, что запросы обрабатываются.

## 📝 Итоговая конфигурация

После настройки должно работать:

1. ✅ Open WebUI доступен на http://localhost:8080
2. ✅ n8n доступен на http://localhost:5678
3. ✅ Webhook n8n работает: `http://localhost:5678/webhook/chat/e104e40e-6134-4825-a6f0-8a646d882662`
4. ✅ Файлы можно загружать в папку `shared/`
5. ✅ Workflow обрабатывает запросы

## ⚠️ Важные замечания

1. **Open WebUI не имеет встроенной поддержки n8n** - нужна дополнительная настройка
2. **Для полноценной интеграции** рекомендуется создать промежуточный API сервис
3. **Загрузка файлов** работает через папку `shared/` и Local File Trigger
4. **Webhook должен быть активирован** в n8n workflow
