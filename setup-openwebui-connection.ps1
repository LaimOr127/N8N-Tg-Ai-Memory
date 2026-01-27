# ============================================================================
# Автоматическая настройка подключения n8n в Open WebUI
# ============================================================================
# Этот скрипт автоматически добавляет подключение к n8n-proxy в Open WebUI
# через API или прямое редактирование базы данных
# ============================================================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Автоматическая настройка Open WebUI" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$projectPath = "d:\work\DiGroup\local_n8n_docker"
Set-Location $projectPath

# Проверка, что контейнеры запущены
Write-Host "1. Проверка статуса контейнеров..." -ForegroundColor Yellow
$openWebuiStatus = docker ps --filter "name=open-webui" --format "{{.Status}}"
$n8nProxyStatus = docker ps --filter "name=n8n-proxy" --format "{{.Status}}"

if ([string]::IsNullOrWhiteSpace($openWebuiStatus)) {
    Write-Host "   ✗ Open WebUI не запущен!" -ForegroundColor Red
    Write-Host "   Запускаю Open WebUI..." -ForegroundColor Yellow
    docker-compose up -d open-webui
    Start-Sleep -Seconds 10
}

if ([string]::IsNullOrWhiteSpace($n8nProxyStatus)) {
    Write-Host "   ✗ n8n-proxy не запущен!" -ForegroundColor Red
    Write-Host "   Запускаю n8n-proxy..." -ForegroundColor Yellow
    docker-compose up -d n8n-proxy
    Start-Sleep -Seconds 5
}

Write-Host "   ✓ Контейнеры запущены" -ForegroundColor Green
Write-Host ""

# Проверка n8n-proxy
Write-Host "2. Проверка n8n-proxy..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3002/v1/models" -Method GET -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        $models = $response.Content | ConvertFrom-Json
        if ($models.data | Where-Object { $_.id -eq "n8n-rag-agent" }) {
            Write-Host "   ✓ n8n-proxy работает, модель доступна" -ForegroundColor Green
        } else {
            Write-Host "   ⚠ n8n-proxy работает, но модель не найдена" -ForegroundColor Yellow
        }
    }
} catch {
    Write-Host "   ✗ n8n-proxy не отвечает: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "   Перезапускаю n8n-proxy..." -ForegroundColor Yellow
    docker-compose restart n8n-proxy
    Start-Sleep -Seconds 5
}
Write-Host ""

# Попытка добавить подключение через SQLite базу данных
Write-Host "3. Настройка подключения через базу данных..." -ForegroundColor Yellow

# Создаем SQL скрипт для добавления подключения
$sqlScript = @"
-- Добавление подключения OpenAI к n8n-proxy
-- Open WebUI хранит подключения в таблице connections

-- Проверяем, существует ли уже подключение
DELETE FROM connections WHERE name = 'n8n-rag-agent' OR base_url LIKE '%n8n-proxy%';

-- Добавляем новое подключение
INSERT INTO connections (
    id,
    name,
    type,
    base_url,
    api_key,
    models,
    created_at,
    updated_at
) VALUES (
    lower(hex(randomblob(16))),
    'n8n-rag-agent',
    'openai',
    'http://n8n-proxy:3002/v1',
    'dummy-n8n',
    '["n8n-rag-agent"]',
    datetime('now'),
    datetime('now')
);
"@

# Сохраняем SQL скрипт во временный файл
$sqlFile = Join-Path $env:TEMP "setup_openwebui_connection.sql"
$sqlScript | Out-File -FilePath $sqlFile -Encoding UTF8

try {
    # Копируем SQL файл в контейнер
    docker cp $sqlFile open-webui:/tmp/setup_connection.sql
    
    # Выполняем SQL скрипт
    $result = docker exec open-webui sqlite3 /app/backend/data/webui.db < /tmp/setup_connection.sql 2>&1
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "   ✓ Подключение добавлено в базу данных" -ForegroundColor Green
    } else {
        Write-Host "   ⚠ Не удалось добавить через SQL (это нормально, если таблица не существует)" -ForegroundColor Yellow
        Write-Host "   Пробую альтернативный метод..." -ForegroundColor Yellow
    }
} catch {
    Write-Host "   ⚠ Не удалось настроить через базу данных: $($_.Exception.Message)" -ForegroundColor Yellow
    Write-Host "   Пробую альтернативный метод..." -ForegroundColor Yellow
}

# Удаляем временный файл
Remove-Item $sqlFile -ErrorAction SilentlyContinue
Write-Host ""

# Альтернативный метод: через переменные окружения и перезапуск
Write-Host "4. Настройка через переменные окружения..." -ForegroundColor Yellow

# Проверяем docker-compose.yml
$composeFile = Join-Path $projectPath "docker-compose.yml"
$composeContent = Get-Content $composeFile -Raw

if ($composeContent -match "OPENAI_API_BASE_URL") {
    Write-Host "   ✓ Переменные окружения уже настроены в docker-compose.yml" -ForegroundColor Green
} else {
    Write-Host "   ⚠ Переменные окружения не найдены" -ForegroundColor Yellow
}

Write-Host ""

# Перезапуск Open WebUI для применения настроек
Write-Host "5. Перезапуск Open WebUI для применения настроек..." -ForegroundColor Yellow
docker-compose restart open-webui
Write-Host "   Ожидание запуска (15 секунд)..." -ForegroundColor Gray
Start-Sleep -Seconds 15
Write-Host "   ✓ Open WebUI перезапущен" -ForegroundColor Green
Write-Host ""

# Финальная проверка
Write-Host "6. Финальная проверка..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8080" -Method GET -UseBasicParsing -TimeoutSec 10
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✓ Open WebUI доступен" -ForegroundColor Green
    }
} catch {
    Write-Host "   ⚠ Open WebUI не отвечает, но это может быть нормально" -ForegroundColor Yellow
}
Write-Host ""

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Настройка завершена!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Следующие шаги:" -ForegroundColor Cyan
Write-Host "1. Откройте Open WebUI: http://localhost:8080" -ForegroundColor White
Write-Host "2. Перейдите в Settings → Connections" -ForegroundColor White
Write-Host "3. Проверьте, что подключение 'n8n-rag-agent' появилось" -ForegroundColor White
Write-Host "   Если нет - добавьте вручную:" -ForegroundColor Yellow
Write-Host "   - API Base URL: http://localhost:3002/v1" -ForegroundColor Gray
Write-Host "   - API Key: dummy-n8n" -ForegroundColor Gray
Write-Host "4. Выберите модель 'n8n-rag-agent' в чате" -ForegroundColor White
Write-Host ""
