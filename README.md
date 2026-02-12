# 🤖 Локальный AI стек - Полная инструкция

Полнофункциональный локальный стек для работы с AI моделями, автоматизацией и аналитикой. Включает n8n, Ollama, Open WebUI, Langfuse и другие инструменты.

## 📋 Содержание

1. [Быстрый старт](#быстрый-старт)
2. [Управление сервисами](#управление-сервисами)
3. [Настройка n8n](#настройка-n8n)
4. [Настройка Open WebUI](#настройка-open-webui)
5. [Рекомендации по моделям](#рекомендации-по-моделям)
6. [Доступные сервисы](#доступные-сервисы)
7. [Решение проблем](#решение-проблем)

---

## 🚀 Быстрый старт

### Предварительные требования

- **Docker Desktop** - [Скачать](https://www.docker.com/products/docker-desktop/)
- **Git** - для клонирования репозитория
- **Windows 10/11** или **Linux** или **macOS**

### Первый запуск

1. **Откройте терминал** в папке проекта:
   ```powershell
   cd D:\work\DiGroup\local_n8n_docker
   ```

2. **Проверьте файл `.env`** - он должен содержать все необходимые переменные (см. раздел "Переменные окружения")

3. **Запустите все сервисы**:
   
   **Для NVIDIA GPU:**
   ```powershell
   docker-compose --profile gpu-nvidia up -d
   ```
   
   **Для CPU (без GPU):**
   ```powershell
   docker-compose --profile cpu up -d
   ```
   
   **Для AMD GPU:**
   ```powershell
   docker-compose --profile gpu-amd up -d
   ```

4. **Дождитесь запуска** (30-60 секунд) и откройте:
   - **n8n**: http://localhost:5678
   - **Open WebUI**: http://localhost:8080
   - **Langfuse**: http://localhost:3000

---

## ⚙️ Управление сервисами

### Запуск всех сервисов

```powershell
# Для NVIDIA GPU
docker-compose --profile gpu-nvidia up -d

# Для CPU
docker-compose --profile cpu up -d

# Для AMD GPU
docker-compose --profile gpu-amd up -d
```

**Что делает команда:**
- `--profile gpu-nvidia` - запускает версию Ollama с поддержкой NVIDIA GPU
- `up` - создает и запускает контейнеры
- `-d` - запуск в фоновом режиме (detached)

### Остановка всех сервисов

```powershell
docker-compose --profile gpu-nvidia down
```

**Что делает команда:**
- `down` - останавливает и удаляет контейнеры
- **Важно**: Данные сохраняются в volumes, они не удаляются!

### Остановка с удалением данных

```powershell
docker-compose --profile gpu-nvidia down -v
```

**⚠️ ВНИМАНИЕ**: Флаг `-v` удаляет все volumes (данные, модели, настройки)!

### Перезапуск всех сервисов

```powershell
# Остановить
docker-compose --profile gpu-nvidia down

# Запустить заново
docker-compose --profile gpu-nvidia up -d
```

Или одной командой:
```powershell
docker-compose --profile gpu-nvidia restart
```

### Перезапуск отдельного сервиса

```powershell
# Перезапустить только n8n
docker restart n8n

# Перезапустить только Open WebUI
docker restart open-webui

# Перезапустить только Ollama
docker restart ollama
```

### Просмотр статуса сервисов

```powershell
# Все запущенные контейнеры
docker ps

# Все контейнеры (включая остановленные)
docker ps -a

# Статус конкретного сервиса
docker ps | findstr n8n
```

### Просмотр логов

```powershell
# Логи n8n
docker logs n8n

# Логи с обновлением в реальном времени
docker logs -f n8n

# Последние 50 строк логов
docker logs --tail 50 n8n

# Логи Open WebUI
docker logs open-webui

# Логи Ollama
docker logs ollama
```

### Обновление сервисов

```powershell
# Остановить все
docker-compose --profile gpu-nvidia down

# Загрузить новые версии образов
docker-compose --profile gpu-nvidia pull

# Запустить с новыми версиями
docker-compose --profile gpu-nvidia up -d
```

---

## 🔧 Настройка n8n

### Первый вход в n8n

1. Откройте http://localhost:5678
2. **Создайте локальный аккаунт** (это НЕ регистрация в интернете!):
   - Email: любой (например, `admin@local.com`)
   - Имя: ваше имя
   - Пароль: придумайте надежный пароль
3. После входа вы увидите интерфейс n8n

### Настройка Credentials (учетных данных)

#### 1. PostgreSQL Credentials

**Для чего**: Хранение данных workflows, executions, и для RAG workflows

1. Перейдите в **Credentials** (иконка ключа в левом меню)
2. Нажмите **"Add Credential"** → выберите **"Postgres"**
3. Заполните:
   - **Name**: `Postgres account` (или любое имя)
   - **Host**: `postgres` ⚠️ **ВАЖНО: не localhost!**
   - **Database**: `postgres`
   - **User**: `postgres`
   - **Password**: `SecurePostgres2024!` (из вашего .env файла)
   - **Port**: `5432`
4. Нажмите **"Test"** → должно показать успех
5. Нажмите **"Save"**

#### 2. Ollama Credentials

**Для чего**: Использование локальных LLM моделей в workflows

1. В **Credentials** нажмите **"Add Credential"** → выберите **"Ollama"**
2. Заполните:
   - **Name**: `Ollama account` (или любое имя)
   - **Base URL**: `http://ollama:11434/v1` ⚠️ **КРИТИЧЕСКИ ВАЖНО: с `/v1` в конце!**
   - **API Key**: можно оставить пустым (для локального Ollama не требуется)
3. Нажмите **"Test"** → должно показать успех
4. Нажмите **"Save"**

**Почему `/v1`?** n8n использует OpenAI-совместимый API, а Ollama предоставляет его на `/v1` endpoint.

#### 3. OpenAI Credentials (для Ollama через OpenAI API)

**Для чего**: Использование Ollama моделей в AI Agent узлах

1. В **Credentials** нажмите **"Add Credential"** → выберите **"OpenAI"**
2. Заполните:
   - **Name**: `OpenAi account` (или любое имя)
   - **API Key**: любое значение (например, `ollama-local`) - не используется
   - **Base URL**: `http://ollama:11434/v1` ⚠️ **С `/v1`!**
3. Нажмите **"Test"** → должно показать успех
4. Нажмите **"Save"**

### Настройка Workflow V3 Local Agentic RAG AI Agent

#### Шаг 1: Откройте workflow

1. В n8n перейдите в **Workflows**
2. Найдите **"V3 Local Agentic RAG AI Agent"**
3. Откройте его

#### Шаг 2: Настройте узлы

Проверьте каждый узел и выберите правильные credentials:

**Embeddings Ollama / Embeddings Ollama1:**
- **Credential**: выберите "Ollama account"
- **Model**: должен автоматически показать `nomic-embed-text:latest`

**Ollama (Change Base URL):**
- **Credential**: выберите "OpenAi account"
- **Model**: выберите модель `qwen2.5:7b-instruct-q4_K_M` (загружается автоматически при старте)

**Все Postgres узлы:**
- **Credential**: выберите "Postgres account"

**Postgres PGVector Store / Postgres PGVector Store1:**
- **Credential**: выберите "Postgres account"
- **Table Name**: `documents_pg` (уже создана)

#### Шаг 3: Создайте таблицы (один раз)

В workflow есть узлы для создания таблиц. Запустите их один раз:

1. Найдите узел **"Create Document Metadata Table"**
2. Нажмите **"Execute Node"** (кнопка справа)
3. Найдите узел **"Create Document Rows Table"**
4. Нажмите **"Execute Node"**

Эти узлы создадут необходимые таблицы в PostgreSQL.

#### Шаг 4: Активируйте workflow

**⚠️ КРИТИЧЕСКИ ВАЖНО**: Без активации webhook будет возвращать ошибку 404!

1. В правом верхнем углу workflow найдите **переключатель активации** (toggle switch)
2. **Активируйте workflow** (должен стать зелёным/активным)
3. После активации webhook будет доступен

#### Шаг 5: Проверьте Webhook URL

После активации workflow:

1. Найдите узел **"Webhook"** в workflow
2. Скопируйте **Production URL** (например: `http://localhost:5678/webhook/bf4dd093-bb02-472c-9454-7ab9af97bd1d`)
3. Этот URL можно использовать для вызова workflow извне

### Использование Workflow V3

#### Загрузка документов

1. Скопируйте файлы (PDF, TXT, CSV, Excel) в папку:
   ```
   D:\work\DiGroup\local_n8n_docker\shared\
   ```
2. Workflow автоматически обработает их при добавлении/изменении:
   - Извлечет текст
   - Создаст эмбеддинги
   - Сохранит в векторную базу данных

#### Использование через Chat

1. В workflow нажмите на узел **"When chat message received"**
2. Используйте встроенный чат интерфейс
3. Задавайте вопросы - агент будет использовать RAG для ответов

#### Использование через Webhook

```powershell
# Тест webhook
Invoke-WebRequest -Uri "http://localhost:5678/webhook/bf4dd093-bb02-472c-9454-7ab9af97bd1d" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"chatInput": "Привет, что ты умеешь?", "sessionId": "test123"}'
```

---

## 🎨 Настройка Open WebUI

### Первый вход в Open WebUI

1. Откройте http://localhost:8080
2. **Создайте аккаунт**:
   - Email: любой (например, `admin@local.com`)
   - Пароль: придумайте надежный пароль
3. После входа вы увидите интерфейс Open WebUI

### Настройка подключений (Connections)

#### 1. Ollama (локальные модели)

1. Перейдите в **Settings** → **Connections**
2. Найдите **Ollama** или нажмите **"Add Connection"**
3. Настройки:
   - **Base URL**: `http://ollama:11434`
   - **API Key**: не требуется
4. Сохраните

#### 2. OpenRouter (бесплатные облачные модели)

1. Получите API ключ на https://openrouter.ai/keys
2. Добавьте ключ в `.env` файл:
   ```env
   OPENROUTER_API_KEY=sk-or-v1-your-key-here
   ```
3. Перезапустите Open WebUI:
   ```powershell
   docker restart open-webui
   ```
4. В Open WebUI: **Settings** → **Connections** → **OpenRouter**
5. Модели появятся автоматически

**Бесплатные модели OpenRouter:**
- `mistralai/devstral-2:2512` (free)
- `nex-ai/deepseek-v3.1-nex-n1` (free)
- И другие на https://openrouter.ai/models

#### 3. Ollama Cloud (облачные модели Ollama)

1. Получите API ключ на https://ollama.com/cloud
2. Добавьте ключ в `.env` файл:
   ```env
   OLLAMA_CLOUD_API_KEY=your-ollama-cloud-key-here
   ```
3. Перезапустите Open WebUI
4. В Open WebUI: **Settings** → **Connections** → **Ollama Cloud**

**Облачные модели Ollama:**
- `gpt-oss:120b-cloud` - мощная модель OpenAI (120B параметров)
- `qwen3-coder:480b-cloud` - модель для программирования
- И другие на https://ollama.com/search?c=cloud

#### 4. Другие провайдеры (опционально)

**OpenAI:**
1. Получите ключ на https://platform.openai.com/api-keys
2. Добавьте в `.env`: `OPENAI_API_KEY=sk-your-key-here`
3. Перезапустите Open WebUI

**Anthropic (Claude):**
1. Получите ключ на https://console.anthropic.com/
2. Добавьте в `.env`: `ANTHROPIC_API_KEY=sk-ant-your-key-here`
3. Перезапустите Open WebUI

**Google (Gemini):**
1. Получите ключ на https://aistudio.google.com/app/apikey
2. Добавьте в `.env`: `GOOGLE_GENERATIVE_AI_API_KEY=your-key-here`
3. Перезапустите Open WebUI

### Интеграция с n8n

Open WebUI может использовать workflows из n8n:

1. В Open WebUI: **Settings** → **Integrations**
2. Найдите **n8n Integration**
3. Настройки:
   - **URL**: `http://n8n:5678` (или `http://localhost:5678`)
   - **API Key**: не требуется (если n8n без аутентификации)
4. Сохраните

Теперь вы можете использовать n8n workflows как "модели" в Open WebUI!

---

## 🎯 Рекомендации по моделям

### Локальные модели (Ollama)

#### Для чата и общих задач:

**Рекомендуемые модели:**

1. **qwen2.5:7b-instruct-q4_K_M** (4.7 GB) ⭐ **РЕКОМЕНДУЕТСЯ**
   - Отличное качество ответов
   - Быстрая работа
   - Поддерживает русский язык
   - Хорошо для большинства задач
   - **Загрузка**: `docker exec ollama ollama pull qwen2.5:7b-instruct-q4_K_M`

2. **llama3.1:8b** (4.9 GB)
   - Очень хорошее качество
   - Отличная поддержка кода
   - **Загрузка**: `docker exec ollama ollama pull llama3.1:8b`

3. **mistral:7b** (4.1 GB)
   - Быстрая и эффективная
   - Хорошо для простых задач
   - **Загрузка**: `docker exec ollama ollama pull mistral:7b`

#### Для программирования:

1. **deepseek-coder:6.7b** (3.8 GB)
   - Специализированная модель для кода
   - Отличное понимание программирования
   - **Загрузка**: `docker exec ollama ollama pull deepseek-coder:6.7b`

2. **codellama:7b** (3.8 GB)
   - От Meta, специализация на код
   - **Загрузка**: `docker exec ollama ollama pull codellama:7b`

#### Для эмбеддингов (векторный поиск):

**nomic-embed-text** (274 MB) ⭐ **ОБЯЗАТЕЛЬНО**
- Используется в RAG workflows
- Уже загружается автоматически
- **Загрузка**: `docker exec ollama ollama pull nomic-embed-text`

#### Для мощных задач (требует много памяти):

1. **qwen2.5:14b-instruct** (8.6 GB)
   - Лучшее качество, но медленнее
   - **Загрузка**: `docker exec ollama ollama pull qwen2.5:14b-instruct`

2. **llama3.1:70b** (40 GB) ⚠️ **Требует много RAM**
   - Очень мощная модель
   - Только для мощных систем
   - **Загрузка**: `docker exec ollama ollama pull llama3.1:70b`

### Облачные модели (OpenRouter - бесплатные)

**Рекомендуемые бесплатные модели:**

1. **Mistral: Devstral 2 2512** (free)
   - ID: `mistralai/devstral-2:2512`
   - Отличное качество
   - Хорошо для кода и общих задач

2. **Nex AGI: DeepSeek V3.1 Nex N1** (free)
   - ID: `nex-ai/deepseek-v3.1-nex-n1`
   - Очень мощная модель
   - Отличное качество ответов

3. **Google: Gemma 2 27B** (free)
   - ID: `google/gemma-2-27b-it:free`
   - Хорошее качество от Google

**Как использовать:**
1. Получите ключ на https://openrouter.ai/keys
2. Добавьте в `.env`: `OPENROUTER_API_KEY=sk-or-v1-your-key`
3. Перезапустите Open WebUI
4. Модели появятся в списке автоматически

### Облачные модели (Ollama Cloud)

**Рекомендуемые модели:**

1. **gpt-oss:120b-cloud** ⭐ **САМАЯ МОЩНАЯ**
   - 120 миллиардов параметров
   - Отличное качество
   - Требует API ключ Ollama Cloud

2. **qwen3-coder:480b-cloud**
   - Огромная модель для программирования
   - 480 миллиардов параметров

**Как использовать:**
1. Получите ключ на https://ollama.com/cloud
2. Добавьте в `.env`: `OLLAMA_CLOUD_API_KEY=your-key`
3. Перезапустите Open WebUI

### Рекомендации по выбору

**Для начала:**
- Локально: `qwen2.5:7b-instruct-q4_K_M` (быстро, качественно)
- Облако: `mistralai/devstral-2:2512` (бесплатно, отличное качество)

**Для серьезных задач:**
- Локально: `qwen2.5:14b-instruct` (если есть память)
- Облако: `gpt-oss:120b-cloud` (самое лучшее качество)

**Для программирования:**
- Локально: `deepseek-coder:6.7b`
- Облако: `qwen3-coder:480b-cloud`

**Для экономии ресурсов:**
- Используйте облачные бесплатные модели (OpenRouter)
- Или маленькие локальные модели (mistral:7b)

---

## 🌐 Доступные сервисы

| Сервис | URL | Описание | Порт |
|--------|-----|----------|------|
| **n8n** | http://localhost:5678 | Платформа автоматизации и AI workflows | 5678 |
| **Open WebUI** | http://localhost:8080 | Интерфейс для чата с AI моделями | 8080 |
| **Langfuse** | http://localhost:3000 | Аналитика и мониторинг AI | 3000 |
| **Flowise** | http://localhost:3001 | Визуальный конструктор AI агентов | 3001 |
| **Ollama API** | http://localhost:11434 | API для локальных моделей | 11434 |
| **Neo4j Browser** | http://localhost:7474 | Графовая база данных | 7474 |
| **Qdrant** | http://localhost:6333 | Векторная база данных | 6333 |
| **SearXNG** | http://localhost:8081 | Приватная поисковая система | 8081 |
| **PostgreSQL** | localhost:5432 | Основная база данных | 5432 |
| **MinIO Console** | http://localhost:9001 | S3-совместимое хранилище | 9001 |
| **Kodus AI API** | http://localhost:3331 | Kodus AI (опционально, профиль `kodus`) | 3331 |
| **Kodus AI Webhooks** | http://localhost:3333 | Webhook сервис Kodus AI (опционально, профиль `kodus`) | 3333 |

---

## 🧩 Интеграция Kodus AI (профиль `kodus`)

Kodus AI добавлен как отдельный набор сервисов для тестирования и интеграции.

**Запуск:**
```powershell
# Вместе с основным стеком (CPU)
docker compose --profile cpu --profile kodus up -d

# Или только Kodus AI
docker compose --profile kodus up -d
```

**Проверка:**
```powershell
curl http://localhost:3331/health
```

**n8n-тест:**  
В `n8n/backup/workflows` добавлен workflow `Kodus AI Health Check`. После импорта он доступен по webhook:
`http://localhost:5678/webhook/kodus-health`

**Caddy (опционально):**  
Можно проксировать через Caddy, используя переменные `KODUS_HOSTNAME` и `KODUS_WEBHOOKS_HOSTNAME`.

## 🔐 Переменные окружения (.env файл)

Файл `.env` должен содержать следующие переменные:

```env
############
# N8N Configuration
############
# Ключи шифрования для n8n (сгенерируйте через: openssl rand -hex 32)
N8N_ENCRYPTION_KEY=your-encryption-key-here
N8N_USER_MANAGEMENT_JWT_SECRET=your-jwt-secret-here

############
# Postgres Database
############
# Пароль для PostgreSQL (используется n8n, Langfuse, и RAG workflows)
POSTGRES_PASSWORD=SecurePostgres2024!
POSTGRES_HOST=postgres
POSTGRES_DB=postgres
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_VERSION=17

############
# Neo4j 
############
# Формат: username/password
NEO4J_AUTH=neo4j/SecureNeo4j2024!

############
# Langfuse credentials
############
# Сгенерируйте через: openssl rand -hex 32
CLICKHOUSE_PASSWORD=your-clickhouse-password
MINIO_ROOT_PASSWORD=your-minio-password
LANGFUSE_SALT=your-langfuse-salt
NEXTAUTH_SECRET=your-nextauth-secret
ENCRYPTION_KEY=your-encryption-key

############
# Flowise
############
FLOWISE_USERNAME=admin
FLOWISE_PASSWORD=SecureFlowise2024!

############
# Redis
############
REDIS_AUTH=LOCALONLYREDIS

############
# Облачные AI API ключи (опционально)
############
# OpenRouter - для бесплатных моделей
OPENROUTER_API_KEY=

# Ollama Cloud - для облачных моделей Ollama
OLLAMA_CLOUD_API_KEY=

# Другие провайдеры
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GOOGLE_GENERATIVE_AI_API_KEY=
```

**Как сгенерировать ключи:**

```powershell
# В PowerShell (для Windows)
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Minimum 0 -Maximum 256 }))

# Или используйте онлайн генератор: https://www.random.org/strings/
```

---

## 🐛 Решение проблем

### n8n не запускается

**Проблема**: Контейнер n8n постоянно перезапускается

**Решение**:
1. Проверьте логи: `docker logs n8n`
2. Проверьте, что PostgreSQL запущен: `docker ps | findstr postgres`
3. Проверьте пароль в `.env`: должен совпадать с `POSTGRES_PASSWORD`
4. Проверьте, что порт 5678 свободен: `netstat -an | findstr 5678`

### Ошибка "Couldn't connect" в Ollama credentials

**Проблема**: n8n не может подключиться к Ollama

**Решение**:
1. Проверьте URL: должен быть `http://ollama:11434/v1` (с `/v1`!)
2. Проверьте, что Ollama запущен: `docker ps | findstr ollama`
3. Проверьте логи Ollama: `docker logs ollama`

### Webhook возвращает 404

**Проблема**: `"The requested webhook is not registered"`

**Решение**:
1. **Workflow должен быть АКТИВИРОВАН!** (зелёный переключатель в правом верхнем углу)
2. Проверьте, что workflow сохранён
3. Перезапустите n8n: `docker restart n8n`

### Embeddings не загружает модели

**Проблема**: "Error fetching options from Embeddings Ollama"

**Решение**:
1. Проверьте Base URL: `http://ollama:11434/v1` (с `/v1`!)
2. Проверьте, что Ollama запущен
3. Проверьте, что модель загружена: `docker exec ollama ollama list`

### Open WebUI показывает ошибку 500

**Проблема**: Open WebUI не загружается или показывает ошибку

**Решение**:
1. Проверьте логи: `docker logs open-webui`
2. Перезапустите: `docker restart open-webui`
3. Подождите 1-2 минуты (первый запуск долгий)

### PostgreSQL ошибки

**Проблема**: Ошибки подключения к базе данных

**Решение**:
1. Проверьте, что контейнер запущен: `docker ps | findstr postgres`
2. Проверьте credentials в n8n (Host: `postgres`, не `localhost`)
3. Проверьте пароль в `.env`

### Модели Ollama не загружаются

**Проблема**: Модели не появляются в списке

**Решение**:
1. Проверьте загрузку: `docker logs ollama-pull-llama`
2. Загрузите вручную: `docker exec ollama ollama pull qwen2.5:7b-instruct-q4_K_M`
3. Проверьте список: `docker exec ollama ollama list`

---

## 📚 Дополнительные ресурсы

- [Документация n8n](https://docs.n8n.io/)
- [Документация Ollama](https://ollama.com/docs)
- [Документация Open WebUI](https://docs.openwebui.com/)
- [OpenRouter Models](https://openrouter.ai/models)
- [Ollama Cloud Models](https://ollama.com/search?c=cloud)

---

## 📝 Структура проекта

```
local_n8n_docker/
├── docker-compose.yml          # Основной файл конфигурации
├── .env                        # Переменные окружения (создайте из .env.example)
├── README.md                    # Эта инструкция
├── n8n/
│   └── backup/                 # Бэкапы workflows и credentials
│       └── workflows/         # Сохраненные workflows
├── shared/                     # Общая папка для документов (RAG workflows)
├── neo4j/                      # Данные Neo4j
└── searxng/                    # Конфигурация SearXNG
```

---

## 🔄 Обновление

Для обновления всех сервисов до последних версий:

```powershell
# Остановить все
docker-compose --profile gpu-nvidia down

# Загрузить новые версии
docker-compose --profile gpu-nvidia pull

# Запустить заново
docker-compose --profile gpu-nvidia up -d
```

**Важно**: Данные сохраняются в volumes, они не удаляются при обновлении!

---

## 💡 Полезные команды

```powershell
# Просмотр использования ресурсов
docker stats

# Очистка неиспользуемых образов
docker image prune -a

# Просмотр volumes
docker volume ls

# Удаление всех остановленных контейнеров
docker container prune

# Просмотр сетей
docker network ls
```

---

## 📞 Поддержка

Если возникли проблемы:
1. Проверьте логи: `docker logs <container_name>`
2. Проверьте статус: `docker ps -a`
3. Перезапустите сервис: `docker restart <container_name>`

---

**Удачной работы с локальным AI стеком! 🚀**
