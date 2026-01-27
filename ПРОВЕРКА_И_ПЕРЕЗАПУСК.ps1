# ============================================================================
# Скрипт для проверки и перезапуска сервисов
# ============================================================================
# Этот скрипт проверяет статус всех сервисов и перезапускает их при необходимости
# ============================================================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Проверка и перезапуск сервисов" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Переходим в директорию проекта
$projectPath = "d:\work\DiGroup\local_n8n_docker"
Set-Location $projectPath

# Проверка статуса сервисов
Write-Host "1. Проверка статуса сервисов..." -ForegroundColor Yellow
docker-compose ps
Write-Host ""

# Проверка n8n-proxy
Write-Host "2. Проверка n8n-proxy..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3002/health" -Method GET -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✓ n8n-proxy работает" -ForegroundColor Green
        Write-Host "   Ответ: $($response.Content)" -ForegroundColor Gray
    }
} catch {
    Write-Host "   ✗ n8n-proxy не отвечает" -ForegroundColor Red
    Write-Host "   Ошибка: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Проверка списка моделей
Write-Host "3. Проверка списка моделей..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3002/v1/models" -Method GET -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        $models = $response.Content | ConvertFrom-Json
        Write-Host "   ✓ Модели доступны" -ForegroundColor Green
        foreach ($model in $models.data) {
            Write-Host "   - $($model.id)" -ForegroundColor Cyan
        }
    }
} catch {
    Write-Host "   ✗ Не удалось получить список моделей" -ForegroundColor Red
    Write-Host "   Ошибка: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Проверка n8n
Write-Host "4. Проверка n8n..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:5678" -Method GET -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✓ n8n доступен" -ForegroundColor Green
    }
} catch {
    Write-Host "   ✗ n8n не доступен" -ForegroundColor Red
}
Write-Host ""

# Проверка Open WebUI
Write-Host "5. Проверка Open WebUI..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8080" -Method GET -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "   ✓ Open WebUI доступен" -ForegroundColor Green
    }
} catch {
    Write-Host "   ✗ Open WebUI не доступен" -ForegroundColor Red
}
Write-Host ""

# Вопрос о перезапуске
Write-Host "========================================" -ForegroundColor Cyan
$restart = Read-Host "Перезапустить сервисы? (y/n)"
if ($restart -eq "y" -or $restart -eq "Y") {
    Write-Host ""
    Write-Host "Перезапуск сервисов..." -ForegroundColor Yellow
    
    # Определяем профиль
    $profile = Read-Host "Выберите профиль (gpu-nvidia/cpu/gpu-amd) [по умолчанию: gpu-nvidia]"
    if ([string]::IsNullOrWhiteSpace($profile)) {
        $profile = "gpu-nvidia"
    }
    
    Write-Host "Остановка сервисов..." -ForegroundColor Yellow
    docker-compose --profile $profile down
    
    Write-Host "Запуск сервисов..." -ForegroundColor Yellow
    docker-compose --profile $profile up -d
    
    Write-Host ""
    Write-Host "Ожидание запуска сервисов (30 секунд)..." -ForegroundColor Yellow
    Start-Sleep -Seconds 30
    
    Write-Host ""
    Write-Host "Проверка статуса после перезапуска..." -ForegroundColor Yellow
    docker-compose ps
    
    Write-Host ""
    Write-Host "✓ Перезапуск завершен!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Следующие шаги:" -ForegroundColor Cyan
    Write-Host "1. Откройте Open WebUI: http://localhost:8080" -ForegroundColor White
    Write-Host "2. Перейдите в Settings → Connections" -ForegroundColor White
    Write-Host "3. Добавьте OpenAI подключение:" -ForegroundColor White
    Write-Host "   - API Base URL: http://localhost:3002/v1" -ForegroundColor Gray
    Write-Host "   - API Key: dummy-n8n" -ForegroundColor Gray
    Write-Host "4. Выберите модель 'n8n-rag-agent' в чате" -ForegroundColor White
} else {
    Write-Host "Перезапуск отменен." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Готово!" -ForegroundColor Green
