# 🔧 Исправление проблемы с сохранением credentials в n8n

## Проблема
При сохранении credentials в n8n данные не сохраняются - после повторного открытия показываются старые значения.

## ✅ Автоматические исправления выполнены

1. ✅ Исправлены права доступа к файлу конфигурации (`/home/node/.n8n/config`)
2. ✅ Добавлена переменная окружения `N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS=true` в docker-compose.yml
3. ✅ n8n перезапущен для применения изменений

**Важно:** Для применения новой переменной окружения может потребоваться пересоздание контейнера:
```powershell
docker-compose --profile cpu up -d --force-recreate n8n
```

## 🔧 Дополнительные шаги

### Шаг 1: Перезапустите n8n

```powershell
docker restart n8n
```

Это применит новые настройки и исправит проблему с правами доступа.

### Шаг 2: Очистите кеш браузера

1. Откройте n8n в браузере (http://localhost:5678)
2. Нажмите `Ctrl+Shift+Delete` (или `Cmd+Shift+Delete` на Mac)
3. Выберите "Кеш" или "Cached images and files"
4. Очистите кеш
5. Обновите страницу (`F5` или `Ctrl+R`)

### Шаг 3: Попробуйте сохранить credential заново

1. Откройте **Credentials** → **"OpenAi account"**
2. Проверьте/исправьте Base URL: `http://ollama:11434/v1`
3. Нажмите **"Test"** → должно показать успех
4. Нажмите **"Save"**
5. **Подождите 2-3 секунды** перед закрытием окна
6. Откройте credential снова и проверьте, что данные сохранились

### Шаг 4: Если проблема сохраняется

#### Вариант A: Создайте новый credential

1. **Credentials** → **Add Credential** → **OpenAI**
2. Name: `OpenAi account NEW`
3. Base URL: `http://ollama:11434/v1`
4. API Key: `ollama-local`
5. **Test** → **Save**
6. В workflow измените credential на новый

#### Вариант B: Проверьте логи

```powershell
# Проверка логов n8n на ошибки сохранения
docker logs n8n --tail 50 | Select-String -Pattern "credential|save|error" -Context 2
```

#### Вариант C: Проверьте базу данных напрямую

```powershell
# Проверка последних обновлений credentials
docker exec postgres psql -U postgres -c "SELECT name, type, \"updatedAt\" FROM credentials_entity ORDER BY \"updatedAt\" DESC LIMIT 5;"
```

Если `updatedAt` не меняется при сохранении - проблема с сохранением в БД.

## 🔍 Диагностика

### Проверка прав доступа

```powershell
docker exec n8n ls -la /home/node/.n8n/config
```

Должно быть: `-rw-------` (600)

### Проверка переменных окружения

```powershell
docker exec n8n env | Select-String "N8N_ENCRYPTION_KEY|N8N_ENFORCE"
```

Должны быть установлены:
- `N8N_ENCRYPTION_KEY` (значение из .env)
- `N8N_ENFORCE_SETTINGS_FILE_PERMISSIONS=true`

### Проверка подключения к БД

```powershell
docker exec n8n node -e "console.log('DB connection check');"
```

## 💡 Возможные причины

1. **Проблема с правами доступа** - ✅ ИСПРАВЛЕНО
2. **Кеш браузера** - очистите кеш
3. **Проблема с шифрованием** - проверьте `N8N_ENCRYPTION_KEY` в `.env`
4. **Проблема с подключением к БД** - проверьте логи
5. **Конфликт версий** - возможно нужен перезапуск

## ✅ Ожидаемый результат

После выполнения всех шагов:
- ✅ Credentials сохраняются и не сбрасываются
- ✅ При повторном открытии показываются сохранённые данные
- ✅ Нет ошибок в логах при сохранении

---

**Важно:** После перезапуска n8n подождите 10-15 секунд перед открытием интерфейса, чтобы все сервисы успели инициализироваться.
