# 🌐 Настройка облачных моделей в n8n

## ⚠️ Важно понимать

**Локальные модели** (через Ollama) и **облачные модели** (OpenRouter, Ollama Cloud, OpenAI) - это **разные сервисы**!

- **Локальные модели** доступны через credential "OpenAi account" с Base URL `http://ollama:11434/v1`
- **Облачные модели** требуют **отдельные credentials** с их собственными API ключами

---

## 📋 Текущая ситуация

### Локальные модели (установлены в Ollama):
- ✅ `nomic-embed-text:latest` - видна в n8n
- ✅ `qwen2.5:7b-instruct-q4_K_M` - видна в n8n
- ✅ `gpt-oss:20b` - видна в n8n

### Облачные модели (НЕ установлены локально):
- ❌ `gpt-oss:120b-cloud` - требует Ollama Cloud API ключ
- ❌ `mistralai/devstral-2:2512` - требует OpenRouter API ключ
- ❌ Модели OpenAI - требуют OpenAI API ключ

---

## 🔧 Решение: Настройка облачных моделей

### Вариант 1: OpenRouter (бесплатные облачные модели)

1. **Получите API ключ:**
   - Перейдите на https://openrouter.ai/keys
   - Создайте аккаунт и получите ключ

2. **Создайте credential в n8n:**
   - n8n → **Credentials** → **Add Credential** → **OpenAI**
   - **Name**: `OpenRouter account`
   - **API Key**: ваш ключ от OpenRouter (начинается с `sk-or-v1-...`)
   - **Base URL**: `https://openrouter.ai/api/v1`
   - **Save**

3. **Используйте в workflow:**
   - В узле OpenAI выберите credential "OpenRouter account"
   - Модели появятся автоматически:
     - `mistralai/devstral-2:2512` (free)
     - `nex-ai/deepseek-v3.1-nex-n1` (free)
     - `google/gemma-2-27b-it:free` (free)
     - И другие на https://openrouter.ai/models

### Вариант 2: Ollama Cloud (платные облачные модели)

1. **Получите API ключ:**
   - Перейдите на https://ollama.com/cloud
   - Создайте аккаунт и получите ключ

2. **Создайте credential в n8n:**
   - n8n → **Credentials** → **Add Credential** → **OpenAI**
   - **Name**: `Ollama Cloud account`
   - **API Key**: ваш ключ от Ollama Cloud
   - **Base URL**: `https://api.ollama.com/v1`
   - **Save**

3. **Используйте в workflow:**
   - В узле OpenAI выберите credential "Ollama Cloud account"
   - Модели появятся автоматически:
     - `gpt-oss:120b-cloud` (120B параметров)
     - `qwen3-coder:480b-cloud` (480B параметров)
     - И другие на https://ollama.com/search?c=cloud

### Вариант 3: OpenAI (GPT-4, GPT-3.5)

1. **Получите API ключ:**
   - Перейдите на https://platform.openai.com/api-keys
   - Создайте ключ

2. **Создайте credential в n8n:**
   - n8n → **Credentials** → **Add Credential** → **OpenAI**
   - **Name**: `OpenAI account`
   - **API Key**: ваш ключ от OpenAI (начинается с `sk-...`)
   - **Base URL**: оставьте пустым (используется по умолчанию)
   - **Save**

3. **Используйте в workflow:**
   - В узле OpenAI выберите credential "OpenAI account"
   - Модели появятся автоматически:
     - `gpt-4`
     - `gpt-3.5-turbo`
     - И другие модели OpenAI

---

## 🔍 Почему n8n не видит облачные модели?

**Проблема:** n8n показывает только те модели, которые доступны через выбранный credential.

- Если выбран credential "OpenAi account" с Base URL `http://ollama:11434/v1` → видны только **локальные модели** из Ollama
- Для облачных моделей нужен **отдельный credential** с правильным Base URL и API ключом

**Решение:** Создайте отдельные credentials для каждого провайдера облачных моделей.

---

## ✅ Рекомендации

1. **Для локальных моделей:** используйте credential "OpenAi account" (Base URL: `http://ollama:11434/v1`)
2. **Для бесплатных облачных:** создайте credential "OpenRouter account" (Base URL: `https://openrouter.ai/api/v1`)
3. **Для мощных облачных:** создайте credential "Ollama Cloud account" (Base URL: `https://api.ollama.com/v1`)

После создания credentials, модели появятся в списке при выборе соответствующего credential в узле OpenAI.
