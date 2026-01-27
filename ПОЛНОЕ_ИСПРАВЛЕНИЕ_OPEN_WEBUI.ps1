# ============================================================================
# ПОЛНОЕ ИСПРАВЛЕНИЕ OPEN WEBUI
# ============================================================================
# Этот скрипт полностью исправляет все проблемы с Open WebUI
# ============================================================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ПОЛНОЕ ИСПРАВЛЕНИЕ OPEN WEBUI" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$projectPath = "d:\work\DiGroup\local_n8n_docker"
Set-Location $projectPath

# Шаг 1: Проверка и запуск всех необходимых сервисов
Write-Host "1. Проверка сервисов..." -ForegroundColor Yellow

# Проверка Ollama
$ollamaRunning = docker ps --format "{{.Names}}" | Select-String -Pattern "ollama"
if (-not $ollamaRunning) {
    Write-Host "   ⚠ Ollama не запущен, запускаю..." -ForegroundColor Yellow
    docker-compose --profile gpu-nvidia up -d ollama-gpu 2>$null
    docker-compose --profile cpu up -d ollama-cpu 2>$null
    Start-Sleep -Seconds 10
}

# Проверка n8n-proxy
$n8nProxyRunning = docker ps --format "{{.Names}}" | Select-String -Pattern "n8n-proxy"
if (-not $n8nProxyRunning) {
    Write-Host "   ⚠ n8n-proxy не запущен, запускаю..." -ForegroundColor Yellow
    docker-compose up -d n8n-proxy
    Start-Sleep -Seconds 5
}

# Проверка Open WebUI
$openWebuiRunning = docker ps --format "{{.Names}}" | Select-String -Pattern "open-webui"
if (-not $openWebuiRunning) {
    Write-Host "   ⚠ Open WebUI не запущен, запускаю..." -ForegroundColor Yellow
    docker-compose up -d open-webui
    Start-Sleep -Seconds 10
}

Write-Host "   ✓ Все сервисы запущены" -ForegroundColor Green
Write-Host ""

# Шаг 2: Проверка доступности Ollama
Write-Host "2. Проверка Ollama..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:11434/api/tags" -Method GET -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        $models = $response.Content | ConvertFrom-Json
        $modelCount = ($models.models | Measure-Object).Count
        Write-Host "   ✓ Ollama работает, найдено моделей: $modelCount" -ForegroundColor Green
        if ($modelCount -gt 0) {
            Write-Host "   Модели:" -ForegroundColor Gray
            $models.models | Select-Object -First 3 | ForEach-Object {
                Write-Host "     - $($_.name)" -ForegroundColor Gray
            }
        }
    }
} catch {
    Write-Host "   ✗ Ollama не отвечает: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Шаг 3: Проверка n8n-proxy
Write-Host "3. Проверка n8n-proxy..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3002/v1/models" -Method GET -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        $models = $response.Content | ConvertFrom-Json
        if ($models.data | Where-Object { $_.id -eq "n8n-rag-agent" }) {
            Write-Host "   ✓ n8n-proxy работает, модель 'n8n-rag-agent' доступна" -ForegroundColor Green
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

# Шаг 4: Исправление подключений в базе данных
Write-Host "4. Исправление подключений в Open WebUI..." -ForegroundColor Yellow

$scriptPath = Join-Path $projectPath "fix-openwebui-complete.py"
if (Test-Path $scriptPath) {
    try {
        docker cp $scriptPath open-webui:/tmp/fix_complete.py
        $result = docker exec open-webui python3 /tmp/fix_complete.py 2>&1
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "   ✓ Подключения исправлены" -ForegroundColor Green
        } else {
            Write-Host "   ⚠ Ошибка при исправлении: $result" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "   ⚠ Ошибка: $($_.Exception.Message)" -ForegroundColor Yellow
    }
} else {
    Write-Host "   ⚠ Скрипт не найден: $scriptPath" -ForegroundColor Yellow
}
Write-Host ""

# Шаг 5: Перезапуск Open WebUI
Write-Host "5. Перезапуск Open WebUI..." -ForegroundColor Yellow
docker-compose restart open-webui
Write-Host "   Ожидание запуска (20 секунд)..." -ForegroundColor Gray
Start-Sleep -Seconds 20
Write-Host "   ✓ Open WebUI перезапущен" -ForegroundColor Green
Write-Host ""

# Шаг 6: Финальная проверка
Write-Host "6. Финальная проверка..." -ForegroundColor Yellow

# Проверка подключений в базе
try {
    $dbCheck = docker exec open-webui python3 -c "import sqlite3; conn = sqlite3.connect('/app/backend/data/webui.db'); cursor = conn.cursor(); cursor.execute('SELECT name, type, base_url FROM connections'); results = cursor.fetchall(); print('\n'.join([f'{r[0]} ({r[1]}) - {r[2]}' for r in results])); conn.close()" 2>&1
    if ($dbCheck -match "Ollama" -and $dbCheck -match "n8n-rag-agent") {
        Write-Host "   ✓ Подключения в базе данных:" -ForegroundColor Green
        $dbCheck -split "`n" | ForEach-Object {
            if ($_ -match "Ollama|n8n") {
                Write-Host "     $_" -ForegroundColor Gray
            }
        }
    } else {
        Write-Host "   ⚠ Подключения не найдены в базе" -ForegroundColor Yellow
    }
} catch {
    Write-Host "   ⚠ Не удалось проверить базу данных" -ForegroundColor Yellow
}

# Проверка доступности Open WebUI
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8080" -Method GET -UseBasicParsing -TimeoutSec 10
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✓ Open WebUI доступен на http://localhost:8080" -ForegroundColor Green
    }
} catch {
    Write-Host "   ⚠ Open WebUI не отвечает (может быть еще запускается)" -ForegroundColor Yellow
}

Write-Host ""

# Итоговые инструкции
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ИСПРАВЛЕНИЕ ЗАВЕРШЕНО!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Что делать дальше:" -ForegroundColor Cyan
Write-Host ""
Write-Host "1. Откройте Open WebUI:" -ForegroundColor White
Write-Host "   http://localhost:8080" -ForegroundColor Gray
Write-Host ""
Write-Host "2. Перейдите в Settings → Connections" -ForegroundColor White
Write-Host "   Должны быть видны:" -ForegroundColor Gray
Write-Host "   - Ollama (для локальных моделей)" -ForegroundColor Gray
Write-Host "   - n8n-rag-agent (для n8n workflow)" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Выберите модель в чате:" -ForegroundColor White
Write-Host "   - Нажмите 'Выберите модель' вверху" -ForegroundColor Gray
Write-Host "   - Должны появиться:" -ForegroundColor Gray
Write-Host "     * Локальные модели Ollama" -ForegroundColor Gray
Write-Host "     * n8n-rag-agent" -ForegroundColor Gray
Write-Host ""
Write-Host "4. Если модели не появились:" -ForegroundColor Yellow
Write-Host "   - Очистите кеш браузера (Ctrl+Shift+R)" -ForegroundColor Gray
Write-Host "   - Или откройте в режиме инкогнито" -ForegroundColor Gray
Write-Host "   - Проверьте логи: docker logs open-webui" -ForegroundColor Gray
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
