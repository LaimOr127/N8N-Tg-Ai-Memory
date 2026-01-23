# 🔍 Проверка использования GPU в Ollama

## ✅ Подтверждение настройки GPU

### 1. Контейнер настроен правильно:
```json
{
  "Driver": "nvidia",
  "Count": 1,
  "Capabilities": [["gpu"]]
}
```

### 2. GPU обнаружен в логах:
```
inference compute id=GPU-... library=CUDA 
name=CUDA0 description="NVIDIA GeForce RTX 5060 Ti"
total="8.0 GiB" available="6.0 GiB"
```

## 📊 Проверка использования GPU

### Важно понимать:

**Ollama загружает модель в GPU память только при первом запросе!**

До первого запроса:
- GPU не используется активно
- Модель не загружена в память GPU
- В `nvidia-smi` нет процесса ollama

После первого запроса:
- Модель загружается в GPU память
- GPU начинает обрабатывать запросы
- Использование GPU увеличивается

### Как проверить использование GPU:

#### Метод 1: Отправить тестовый запрос

```powershell
# Отправьте запрос через n8n workflow
# Или напрямую через API:
Invoke-WebRequest -Uri "http://localhost:11434/api/generate" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"model":"qwen2.5:7b-instruct-q4_K_M","prompt":"Hello","stream":false}'
```

#### Метод 2: Мониторинг GPU в реальном времени

В одном терминале отправьте запрос, в другом смотрите:

```powershell
# Обновление каждую секунду
nvidia-smi -l 1
```

Вы увидите:
- Увеличение `GPU-Util` (загрузка GPU)
- Увеличение `Memory-Usage` (использование памяти GPU)
- Появление процесса ollama в списке процессов

#### Метод 3: Проверка через логи Ollama

```powershell
docker logs ollama --tail 50 | Select-String -Pattern "gpu|GPU|layer|loading"
```

При загрузке модели в GPU вы увидите:
- `loading model layers`
- `GPU layers: X` (количество слоев на GPU)
- `CPU layers: Y` (количество слоев на CPU)

## 🎯 Ожидаемое поведение

### При первом запросе:
1. Модель загружается в GPU память (5-10 секунд)
2. GPU Utilization увеличивается до 50-100%
3. Memory Usage увеличивается (для qwen2.5:7b ~2-3 GB)

### При последующих запросах:
1. Модель уже в памяти GPU
2. Быстрая обработка (1-5 секунд)
3. GPU Utilization увеличивается только во время обработки

## 💡 Оптимизация использования GPU

### Настройка количества слоев на GPU:

Для модели `qwen2.5:7b-instruct-q4_K_M` с 8GB VRAM можно загрузить все слои на GPU.

Добавьте в `docker-compose.yml` для `ollama-gpu`:

```yaml
environment:
  - OLLAMA_GPU_LAYERS=35  # Все слои на GPU для qwen2.5:7b
```

Или для автоматического определения:
```yaml
environment:
  - OLLAMA_GPU_LAYERS=-1  # Автоматически загрузить все что помещается
```

## 🔍 Диагностика проблем

### Если GPU не используется:

1. **Проверьте доступ к GPU из контейнера:**
   ```powershell
   docker exec ollama nvidia-smi
   ```

2. **Проверьте логи на ошибки:**
   ```powershell
   docker logs ollama --tail 100 | Select-String -Pattern "error|Error|failed|Failed"
   ```

3. **Проверьте версию CUDA:**
   ```powershell
   docker exec ollama nvcc --version
   ```

### Если модель загружается на CPU:

Проверьте логи - должно быть:
```
GPU layers: X
CPU layers: 0
```

Если видите `CPU layers: Y` где Y > 0, значит часть модели на CPU.

## ✅ Итоговая проверка

После отправки запроса через n8n:

1. **Проверьте nvidia-smi:**
   ```powershell
   nvidia-smi
   ```
   Должны увидеть увеличение Memory-Usage и GPU-Util

2. **Проверьте скорость:**
   - С GPU: 5-15 секунд на запрос
   - Без GPU: 30-60+ секунд на запрос

3. **Проверьте логи:**
   ```powershell
   docker logs ollama --tail 30 | Select-String -Pattern "GPU|gpu"
   ```

---

**Важно:** GPU используется только во время обработки запросов. Когда запросов нет, GPU может быть неактивен, но это нормально.
