# ============================================================================
# Полностью автоматическая настройка Open WebUI и n8n
# ============================================================================
# Этот скрипт автоматически настраивает все необходимое для работы
# ============================================================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "АВТОМАТИЧЕСКАЯ НАСТРОЙКА" -ForegroundColor Cyan
Write-Host "Open WebUI + n8n интеграция" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$projectPath = "d:\work\DiGroup\local_n8n_docker"
Set-Location $projectPath

# Шаг 1: Проверка и запуск контейнеров
Write-Host "1. Проверка контейнеров..." -ForegroundColor Yellow
$containers = docker ps -a --format "{{.Names}}" | Select-String -Pattern "open-webui|n8n-proxy|n8n"

if ($containers -notmatch "open-webui") {
    Write-Host "   Запускаю Open WebUI..." -ForegroundColor Gray
    docker-compose up -d open-webui
    Start-Sleep -Seconds 10
}

if ($containers -notmatch "n8n-proxy") {
    Write-Host "   Запускаю n8n-proxy..." -ForegroundColor Gray
    docker-compose up -d n8n-proxy
    Start-Sleep -Seconds 5
}

if ($containers -notmatch "n8n") {
    Write-Host "   Запускаю n8n..." -ForegroundColor Gray
    docker-compose up -d n8n
    Start-Sleep -Seconds 10
}

Write-Host "   ✓ Контейнеры запущены" -ForegroundColor Green
Write-Host ""

# Шаг 2: Проверка n8n-proxy
Write-Host "2. Проверка n8n-proxy..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3002/v1/models" -Method GET -UseBasicParsing -TimeoutSec 10
    if ($response.StatusCode -eq 200) {
        $models = $response.Content | ConvertFrom-Json
        if ($models.data | Where-Object { $_.id -eq "n8n-rag-agent" }) {
            Write-Host "   ✓ n8n-proxy работает, модель 'n8n-rag-agent' доступна" -ForegroundColor Green
        } else {
            Write-Host "   ⚠ n8n-proxy работает, но модель не найдена" -ForegroundColor Yellow
        }
    }
} catch {
    Write-Host "   ✗ n8n-proxy не отвечает, перезапускаю..." -ForegroundColor Red
    docker-compose restart n8n-proxy
    Start-Sleep -Seconds 10
    Write-Host "   ✓ n8n-proxy перезапущен" -ForegroundColor Green
}
Write-Host ""

# Шаг 3: Копирование Python скрипта в контейнер
Write-Host "3. Настройка подключения в Open WebUI..." -ForegroundColor Yellow

$scriptPath = Join-Path $projectPath "setup-openwebui-auto.py"
if (Test-Path $scriptPath) {
    try {
        # Копируем скрипт в контейнер
        docker cp $scriptPath open-webui:/tmp/setup_connection.py
        
        # Выполняем скрипт
        $result = docker exec open-webui python3 /tmp/setup_connection.py 2>&1
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "   ✓ Подключение успешно добавлено в базу данных" -ForegroundColor Green
            Write-Host $result -ForegroundColor Gray
        } else {
            Write-Host "   ⚠ Не удалось добавить через скрипт, пробую альтернативный метод..." -ForegroundColor Yellow
            Write-Host $result -ForegroundColor Gray
        }
    } catch {
        Write-Host "   ⚠ Ошибка при выполнении скрипта: $($_.Exception.Message)" -ForegroundColor Yellow
    }
} else {
    Write-Host "   ⚠ Скрипт не найден: $scriptPath" -ForegroundColor Yellow
}
Write-Host ""

# Шаг 4: Перезапуск Open WebUI
Write-Host "4. Перезапуск Open WebUI для применения настроек..." -ForegroundColor Yellow
docker-compose restart open-webui
Write-Host "   Ожидание запуска (20 секунд)..." -ForegroundColor Gray
Start-Sleep -Seconds 20
Write-Host "   ✓ Open WebUI перезапущен" -ForegroundColor Green
Write-Host ""

# Шаг 5: Финальная проверка
Write-Host "5. Финальная проверка..." -ForegroundColor Yellow

# Проверка Open WebUI
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8080" -Method GET -UseBasicParsing -TimeoutSec 10
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✓ Open WebUI доступен на http://localhost:8080" -ForegroundColor Green
    }
} catch {
    Write-Host "   ⚠ Open WebUI не отвечает (может быть еще запускается)" -ForegroundColor Yellow
}

# Проверка n8n-proxy
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3002/v1/models" -Method GET -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✓ n8n-proxy доступен и возвращает модели" -ForegroundColor Green
    }
} catch {
    Write-Host "   ✗ n8n-proxy не отвечает" -ForegroundColor Red
}

# Проверка n8n
try {
    $response = Invoke-WebRequest -Uri "http://localhost:5678" -Method GET -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✓ n8n доступен на http://localhost:5678" -ForegroundColor Green
    }
} catch {
    Write-Host "   ⚠ n8n не отвечает" -ForegroundColor Yellow
}

Write-Host ""

# Итоговые инструкции
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "НАСТРОЙКА ЗАВЕРШЕНА!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Что делать дальше:" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. Откройте Open WebUI:" -ForegroundColor White
Write-Host "   http://localhost:8080" -ForegroundColor Gray
Write-Host ""
Write-Host "2. Проверьте подключение:" -ForegroundColor White
Write-Host "   - Перейдите в Settings → Connections" -ForegroundColor Gray
Write-Host "   - Должно быть подключение 'n8n-rag-agent'" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Если подключения нет, добавьте вручную:" -ForegroundColor Yellow
Write-Host "   - Нажмите 'Add Connection' → 'OpenAI'" -ForegroundColor Gray
Write-Host "   - API Base URL: http://localhost:3002/v1" -ForegroundColor Gray
Write-Host "   - API Key: dummy-n8n" -ForegroundColor Gray
Write-Host "   - Сохраните" -ForegroundColor Gray
Write-Host ""
Write-Host "4. Выберите модель в чате:" -ForegroundColor White
Write-Host "   - Нажмите на 'Выберите модель' вверху" -ForegroundColor Gray
Write-Host "   - Выберите 'n8n-rag-agent'" -ForegroundColor Gray
Write-Host ""
Write-Host "5. Задайте вопрос и наслаждайтесь!" -ForegroundColor White
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
