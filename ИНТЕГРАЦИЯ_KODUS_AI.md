# 🧩 Интеграция Kodus AI

Этот проект поддерживает запуск Kodus AI как отдельного профиля Docker Compose для тестирования и интеграции с n8n.

## ✅ Что уже добавлено

- `docker-compose.yml`: сервисы `kodus-api`, `kodus-worker`, `kodus-webhooks`, `kodus-postgres`, `kodus-mongodb`
- `kodus.env`: минимальный набор переменных окружения
- `caddy-addon/kodus.conf`: проксирование через Caddy (опционально)
- `n8n/backup/workflows/Kodus_AI_Health_Check.json`: тестовый workflow для проверки API

## 🚀 Запуск

```powershell
# Вместе с основным стеком
# (выберите нужный профиль GPU/CPU и добавьте kodus)
docker compose --profile cpu --profile kodus up -d

# Или только Kodus AI
# (без основного стека)
docker compose --profile kodus up -d
```

## 🔍 Проверка

```powershell
# Прямая проверка API
curl http://localhost:3331/health
```

## 🔧 n8n интеграция (тестовый webhook)

После импорта workflow (делается автоматически через `n8n-import`) вызовите:

```
http://localhost:5678/webhook/kodus-health
```

Ожидаемый результат — ответ из `http://kodus-api:3001/health`.

## 🌐 Caddy (опционально)

Если нужен доступ через Caddy, используйте переменные:

```
KODUS_HOSTNAME=:8010
KODUS_WEBHOOKS_HOSTNAME=:8011
```

Тогда будут доступны:
- `http://localhost:8010` → Kodus API
- `http://localhost:8011` → Kodus Webhooks

## 🔐 Настройка ключей и параметров

Файл `kodus.env` содержит минимальные настройки. Если вы используете LLM-функции Kodus, добавьте:

```
API_OPEN_AI_API_KEY=your_key_here
```

Также для запуска API требуются криптографические ключи (уже проставлены в `kodus.env`):

```
API_CRYPTO_KEY=...                # 32 bytes hex
CODE_MANAGEMENT_SECRET=...        # 32 bytes hex
CODE_MANAGEMENT_WEBHOOK_TOKEN=... # любой непустой токен
```

## ⚠️ Возможные проблемы

- **Образы GHCR не тянутся**: выполните `docker login ghcr.io` и повторите запуск.
- **Порты заняты**: измените `3331` и `3333` в `docker-compose.yml`.
- **Базы не поднимаются**: проверьте логи `kodus-postgres` и `kodus-mongodb`.
