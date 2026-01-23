# 🔄 Восстановление пропавших workflows в n8n

## Проблема
Workflows пропали из интерфейса n8n, показываются ошибки "Can't connect to n8n".

## ✅ РЕШЕНИЕ

### Шаг 1: Проверка статуса n8n

```powershell
# Проверка контейнера
docker ps | findstr n8n

# Проверка доступности
Invoke-WebRequest -Uri "http://localhost:5678/healthz" -UseBasicParsing
```

### Шаг 2: Проверка workflows в базе данных

```powershell
# Количество workflows в БД
docker exec postgres psql -U postgres -c "SELECT COUNT(*) FROM workflow_entity;"

# Список всех workflows
docker exec postgres psql -U postgres -c "SELECT name, active FROM workflow_entity ORDER BY name;"
```

### Шаг 3: Импорт workflows заново

```powershell
# Импорт workflows из backup
docker exec n8n n8n import:workflow --separate --input=/backup/workflows --force
```

### Шаг 4: Перезапуск n8n

```powershell
docker-compose --profile gpu-nvidia restart n8n
```

Подождите 15-20 секунд и обновите страницу в браузере.

## 🔍 Диагностика

### Если workflows не появляются:

1. **Проверьте логи:**
   ```powershell
   docker logs n8n --tail 50
   ```

2. **Проверьте права доступа:**
   ```powershell
   docker exec n8n ls -la /home/node/.n8n/
   ```

3. **Проверьте подключение к БД:**
   ```powershell
   docker exec n8n env | Select-String "POSTGRES"
   ```

### Если ошибка "Can't connect to n8n":

1. **Проверьте, что n8n запущен:**
   ```powershell
   docker ps | findstr n8n
   ```

2. **Проверьте порт:**
   ```powershell
   netstat -an | findstr 5678
   ```

3. **Перезапустите n8n:**
   ```powershell
   docker restart n8n
   ```

## 💡 Быстрое восстановление

Если ничего не помогает:

```powershell
# Остановить n8n
docker-compose --profile gpu-nvidia stop n8n

# Удалить контейнер
docker-compose --profile gpu-nvidia rm n8n

# Запустить заново
docker-compose --profile gpu-nvidia up -d n8n

# Подождать 20 секунд
Start-Sleep -Seconds 20

# Проверить доступность
Invoke-WebRequest -Uri "http://localhost:5678/healthz" -UseBasicParsing
```

## ✅ После восстановления

1. **Обновите страницу в браузере** (Ctrl+F5 для полной перезагрузки)
2. **Проверьте workflows:**
   - Должны появиться все workflows
   - "V3 Local Agentic RAG AI Agent" должен быть виден
3. **Активируйте workflows** если нужно

---

**Важно:** Workflows хранятся в базе данных, они не удаляются при перезапуске. Проблема обычно в том, что n8n не может их загрузить из-за проблем с подключением к БД или API.
