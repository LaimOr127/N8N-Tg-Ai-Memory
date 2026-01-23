# 🚀 Переключение на GPU для ускорения работы моделей

## Текущая ситуация

**Обнаружен GPU:** NVIDIA GeForce RTX 5060 Ti (8GB VRAM)

**Текущая конфигурация:** CPU версия Ollama (медленная)

**Рекомендация:** Переключиться на GPU версию для ускорения работы моделей в 5-10 раз!

## ✅ Переключение на GPU

### Автоматическое переключение (выполнено):

```powershell
# Остановить CPU версию
docker-compose --profile cpu stop ollama-cpu ollama-pull-llama-cpu

# Запустить GPU версию
docker-compose --profile gpu-nvidia up -d ollama-gpu ollama-pull-llama-gpu
```

### Проверка работы GPU:

```powershell
# Проверка использования GPU
nvidia-smi

# Проверка логов Ollama на использование GPU
docker logs ollama --tail 30 | Select-String -Pattern "gpu|GPU|cuda"
```

## 📊 Ожидаемые улучшения

После переключения на GPU:

- ✅ **Скорость обработки:** в 5-10 раз быстрее
- ✅ **Время ответа:** 5-15 секунд вместо 30-60 секунд
- ✅ **Загрузка CPU:** значительно снизится
- ✅ **Параллельная обработка:** возможность обрабатывать несколько запросов одновременно

## 🔍 Проверка использования GPU

### В n8n:

n8n **не использует GPU напрямую** - он работает через API с Ollama. Ollama использует GPU для работы с моделями.

**Цепочка:**
```
n8n → Ollama API → GPU (для обработки моделей)
```

### Проверка в реальном времени:

1. **Откройте n8n:** http://localhost:5678
2. **Отправьте запрос** через workflow
3. **В другом терминале выполните:**
   ```powershell
   nvidia-smi -l 1
   ```
4. **Вы увидите** увеличение использования GPU во время обработки запроса

## ⚙️ Настройки GPU в docker-compose.yml

GPU версия уже настроена:

```yaml
ollama-gpu:
  profiles: ["gpu-nvidia"]
  deploy:
    resources:
      reservations:
        devices:
          - driver: nvidia
            count: 1
            capabilities: [gpu]
```

## 🐛 Если GPU не используется

### Проверка 1: Docker поддерживает GPU

```powershell
docker run --rm --gpus all nvidia/cuda:11.0.3-base-ubuntu20.04 nvidia-smi
```

Если команда не работает, установите NVIDIA Container Toolkit.

### Проверка 2: Проверка логов

```powershell
docker logs ollama --tail 50 | Select-String -Pattern "gpu|GPU|cuda|CUDA"
```

Должны быть сообщения об использовании GPU.

### Проверка 3: Использование памяти GPU

```powershell
nvidia-smi
```

Во время обработки запроса должна увеличиваться "Memory-Usage".

## 💡 Оптимизация для GPU

### В docker-compose.yml для GPU версии:

Можно добавить дополнительные настройки:

```yaml
environment:
  - OLLAMA_NUM_GPU=1  # Использовать 1 GPU
  - OLLAMA_GPU_LAYERS=35  # Количество слоев на GPU (для qwen2.5:7b)
```

### Рекомендации по моделям:

- **qwen2.5:7b-instruct-q4_K_M** - отлично работает на GPU
- **gpt-oss:20b** - требует больше VRAM, но работает быстрее на GPU
- **nomic-embed-text** - небольшая модель, но тоже ускоряется на GPU

## ✅ Проверка после переключения

1. **Проверьте статус:**
   ```powershell
   docker ps | findstr ollama
   ```

2. **Отправьте тестовый запрос** в n8n workflow

3. **Проверьте использование GPU:**
   ```powershell
   nvidia-smi
   ```

4. **Сравните скорость:** должно быть заметно быстрее!

## 🔄 Возврат на CPU (если нужно)

Если по какой-то причине нужно вернуться на CPU:

```powershell
docker-compose --profile gpu-nvidia stop ollama-gpu
docker-compose --profile cpu up -d ollama-cpu
```

---

**Важно:** После переключения на GPU подождите 30 секунд для загрузки модели в память GPU. Первый запрос может быть медленнее.
