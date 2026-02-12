// ============================================================================
// n8n Proxy Server - Прокси-сервис для интеграции Open WebUI с n8n
// ============================================================================
// Этот сервер предоставляет OpenAI-совместимый API для Open WebUI,
// который автоматически перенаправляет запросы в n8n workflow через webhook.
// Также обрабатывает загрузку файлов в общую папку для обработки n8n.
// ============================================================================

// Подключаем необходимые библиотеки
const express = require('express');      // Веб-фреймворк для создания API
const cors = require('cors');            // Разрешаем CORS запросы от Open WebUI
const multer = require('multer');        // Обработка загрузки файлов
const axios = require('axios');          // HTTP клиент для запросов к n8n
const fs = require('fs');               // Работа с файловой системой
const fsp = fs.promises;                // Promise-based fs for cleanup tasks
const path = require('path');            // Работа с путями к файлам
const crypto = require('crypto');        // Для дедупликации по хэшу

// Создаем Express приложение
const app = express();
const PORT = 3002;  // Порт, на котором будет работать прокси-сервер

// Конфигурация n8n webhook - URL для отправки запросов в n8n workflow
// Можно переопределить через переменную окружения N8N_WEBHOOK_URL
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://n8n:5678/webhook/bf4dd093-bb02-472c-9454-7ab9af97bd1d';
// Папка для общих файлов - здесь n8n будет искать документы для обработки
const SHARED_FOLDER = process.env.SHARED_FOLDER || '/data/shared';
const SHARED_GRAPH_FOLDER = process.env.SHARED_GRAPH_FOLDER || '/data/shared_graphrag';
const FILE_MAX_AGE_DAYS = parseInt(process.env.SHARED_FILE_MAX_AGE_DAYS || '30', 10);
const GRAPH_FILE_MAX_AGE_DAYS = parseInt(process.env.SHARED_GRAPH_FILE_MAX_AGE_DAYS || '0', 10);
const DEDUP_ENABLED = (process.env.SHARED_DEDUP_ENABLED || 'true').toLowerCase() === 'true';
const N8N_FILE_WEBHOOK_URL = process.env.N8N_FILE_WEBHOOK_URL || 'http://n8n:5678/webhook/file-upload';
const N8N_GRAPH_FILE_WEBHOOK_URL = process.env.N8N_GRAPH_FILE_WEBHOOK_URL || 'http://n8n:5678/webhook/graph-file-upload';
const N8N_GRAPH_WEBHOOK_URL = process.env.N8N_GRAPH_WEBHOOK_URL || 'http://n8n:5678/webhook/graphrag-chat';

// Настройка middleware для обработки запросов
app.use(cors());              // Разрешаем запросы с любого источника (для Open WebUI)
app.use(express.json());      // Парсим JSON в теле запросов
app.use(express.static('public'));  // Раздаем статические файлы из папки public

// Настройка multer для загрузки файлов
// Multer сохраняет файлы на диск в папку SHARED_FOLDER
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Проверяем существование папки, если нет - создаем
    // recursive: true создаст все промежуточные папки если их нет
    if (!fs.existsSync(SHARED_FOLDER)) {
      fs.mkdirSync(SHARED_FOLDER, { recursive: true });
    }
    // Указываем папку для сохранения файлов
    cb(null, SHARED_FOLDER);
  },
  filename: function (req, file, cb) {
    // Генерируем уникальное имя файла: поле_запроса-временная_метка-случайное_число.расширение
    // Это предотвращает конфликты при загрузке файлов с одинаковыми именами
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// Создаем middleware для загрузки файлов с ограничением размера 100MB
const upload = multer({ 
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 }  // Максимальный размер файла: 100MB
});

// ============================================================================
// Housekeeping: remove old files and deduplicate by content hash
// ============================================================================

async function ensureGraphFolder() {
  try {
    await fsp.mkdir(SHARED_GRAPH_FOLDER, { recursive: true });
  } catch {
    // ignore
  }
}

async function listGraphFiles() {
  try {
    const entries = await fsp.readdir(SHARED_GRAPH_FOLDER, { withFileTypes: true });
    return entries.filter(e => e.isFile()).map(e => path.join(SHARED_GRAPH_FOLDER, e.name));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

async function cleanupGraphFolder() {
  const files = await listGraphFiles();
  if (files.length === 0) return;
  const now = Date.now();
  const maxAgeMs = Math.max(GRAPH_FILE_MAX_AGE_DAYS, 0) * 24 * 60 * 60 * 1000;
  if (maxAgeMs <= 0) return;
  for (const filePath of files) {
    try {
      const stat = await fsp.stat(filePath);
      if (now - stat.mtimeMs > maxAgeMs) {
        await fsp.unlink(filePath);
      }
    } catch {
      // best-effort
    }
  }
}

// In-memory queue for files uploaded via Open WebUI (+) to be routed
// to the correct workflow after the next chat request.
const pendingFiles = [];
const PENDING_FILES_TTL_MS = 10 * 60 * 1000; // 10 minutes

async function copyToGraphFolder(files) {
  if (!files || files.length === 0) return [];
  await ensureGraphFolder();
  const out = [];
  for (const f of files) {
    const src = f.path || (f.filename ? path.join(SHARED_FOLDER, f.filename) : null);
    if (!src) continue;
    const dest = path.join(SHARED_GRAPH_FOLDER, path.basename(src));
    try {
      await fsp.copyFile(src, dest);
      out.push({ path: dest });
    } catch {
      // ignore copy errors per-file
    }
  }
  return out;
}

async function notifyFileWebhook(url, files) {
  if (!files || files.length === 0) return;
  const payload = { files: files.map(f => ({ path: f.path || f })) };
  try {
    await axios.post(url, payload, { timeout: 300000 });
  } catch (err) {
    console.error('Error notifying file webhook:', err.message);
  }
}
async function listSharedFiles() {
  try {
    const entries = await fsp.readdir(SHARED_FOLDER, { withFileTypes: true });
    return entries
      .filter(e => e.isFile())
      .map(e => path.join(SHARED_FOLDER, e.name));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

async function fileHash(filePath) {
  const hash = crypto.createHash('sha256');
  const stream = fs.createReadStream(filePath);
  return new Promise((resolve, reject) => {
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

async function cleanupSharedFolder() {
  const files = await listSharedFiles();
  if (files.length === 0) return;

  const now = Date.now();
  const maxAgeMs = Math.max(FILE_MAX_AGE_DAYS, 0) * 24 * 60 * 60 * 1000;

  if (maxAgeMs > 0) {
    for (const filePath of files) {
      try {
        const stat = await fsp.stat(filePath);
        if (now - stat.mtimeMs > maxAgeMs) {
          await fsp.unlink(filePath);
        }
      } catch {
        // best-effort cleanup
      }
    }
  }

  if (!DEDUP_ENABLED) return;

  const remaining = await listSharedFiles();
  const hashMap = new Map();

  for (const filePath of remaining) {
    try {
      const stat = await fsp.stat(filePath);
      const hash = await fileHash(filePath);
      const existing = hashMap.get(hash);
      if (!existing) {
        hashMap.set(hash, { filePath, mtimeMs: stat.mtimeMs });
        continue;
      }

      if (stat.mtimeMs > existing.mtimeMs) {
        await fsp.unlink(existing.filePath);
        hashMap.set(hash, { filePath, mtimeMs: stat.mtimeMs });
      } else {
        await fsp.unlink(filePath);
      }
    } catch {
      // best-effort cleanup
    }
  }
}

// ============================================================================
// API ENDPOINTS
// ============================================================================

// Health check endpoint - проверка работоспособности сервиса
// Используется для мониторинга и проверки доступности прокси-сервера
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'n8n-proxy' });
});

// Прокси-эндпоинт для чат-сообщений
// Принимает сообщения от Open WebUI и перенаправляет их в n8n workflow
app.post('/api/chat', async (req, res) => {
  try {
    // Извлекаем данные из запроса
    const { chatInput, sessionId } = req.body;
    
    // Проверяем наличие обязательного поля chatInput
    if (!chatInput) {
      return res.status(400).json({ error: 'chatInput is required' });
    }

    // Перенаправляем запрос в n8n webhook
    // Если sessionId не передан, генерируем новый на основе текущего времени
    const response = await axios.post(N8N_WEBHOOK_URL, {
      chatInput: chatInput,
      sessionId: sessionId || `session-${Date.now()}`
    }, {
      timeout: 300000  // Таймаут 5 минут - RAG поиск может занять время
    });

    // Возвращаем ответ от n8n как есть
    res.json(response.data);
  } catch (error) {
    // Логируем ошибку для отладки
    console.error('Error proxying to n8n:', error.message);
    // Возвращаем ошибку клиенту
    res.status(500).json({ 
      error: 'Failed to connect to n8n',
      message: error.message 
    });
  }
});

// Эндпоинт для загрузки файлов
// Загружает файлы в папку SHARED_FOLDER, откуда n8n workflow автоматически их обработает
// upload.array('files', 10) - принимает до 10 файлов в поле 'files'
app.post('/api/upload', upload.array('files', 10), async (req, res) => {
  try {
    // Проверяем, что файлы были загружены
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    // Формируем список загруженных файлов с метаданными
    const uploadedFiles = req.files.map(file => ({
      filename: file.filename,        // Имя файла на диске (с timestamp)
      originalname: file.originalname, // Оригинальное имя файла
      size: file.size,                 // Размер файла в байтах
      path: file.path                 // Полный путь к файлу
    }));

    // Файлы автоматически обработаются n8n workflow через Local File Trigger
    // который отслеживает изменения в папке /data/shared

    res.json({
      message: 'Files uploaded successfully',
      files: uploadedFiles,
      note: 'Files will be automatically processed by n8n workflow'
    });
    copyToGraphFolder(req.files).then(graphFiles => notifyFileWebhook(N8N_GRAPH_FILE_WEBHOOK_URL, graphFiles)).catch(() => {});
    notifyFileWebhook(N8N_FILE_WEBHOOK_URL, req.files).catch(() => {});
    cleanupSharedFolder().catch(() => {});
    cleanupGraphFolder().catch(() => {});
  } catch (error) {
    console.error('Error uploading files:', error.message);
    res.status(500).json({ 
      error: 'Failed to upload files',
      message: error.message 
    });
  }
});

// OpenAI-compatible files upload endpoint
// Open WebUI uses this endpoint for file attachments with OpenAI-compatible providers
// Accepts multipart/form-data with field "file" (single) or "files" (multiple)
app.post('/v1/files', upload.any(), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    // Always queue uploads; they will be routed only if the next chat
    // request uses an n8n model. Non-n8n chats clear the queue.
    const nowMs = Date.now();
    pendingFiles.push(
      ...req.files.map(file => ({
        filename: file.filename,
        originalname: file.originalname,
        path: file.path,
        uploadedAt: nowMs,
      }))
    );

    // Return OpenAI-style response; use stored filename as id
    const now = Math.floor(Date.now() / 1000);
    const files = req.files.map(file => ({
      id: file.filename,
      object: 'file',
      bytes: file.size,
      created_at: now,
      filename: file.originalname || file.filename,
      purpose: req.body?.purpose || 'assistants'
    }));

    // If a single file was uploaded, OpenAI returns a single object
    if (files.length === 1) {
      res.json(files[0]);
      return;
    }

    res.json({ object: 'list', data: files });
    return;
  } catch (error) {
    console.error('Error uploading files (OpenAI endpoint):', error.message);
    return res.status(500).json({ error: 'Failed to upload files' });
  }
});

// Optional: allow Open WebUI to fetch file metadata
app.get('/v1/files/:id', async (req, res) => {
  try {
    const filePath = path.join(SHARED_FOLDER, req.params.id);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    const stat = fs.statSync(filePath);
    return res.json({
      id: req.params.id,
      object: 'file',
      bytes: stat.size,
      created_at: Math.floor(stat.mtimeMs / 1000),
      filename: req.params.id,
      purpose: 'assistants'
    });
  } catch (error) {
    console.error('Error reading file metadata:', error.message);
    return res.status(500).json({ error: 'Failed to read file metadata' });
  }
});

// Optional: allow Open WebUI to download file content
app.get('/v1/files/:id/content', async (req, res) => {
  try {
    const filePath = path.join(SHARED_FOLDER, req.params.id);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    return res.sendFile(filePath);
  } catch (error) {
    console.error('Error sending file content:', error.message);
    return res.status(500).json({ error: 'Failed to send file content' });
  }
});

// Комбинированный эндпоинт: загрузка файлов и отправка сообщения одновременно
// Полезно когда пользователь хочет загрузить файлы и сразу задать вопрос
app.post('/api/chat-with-files', upload.array('files', 10), async (req, res) => {
  try {
    const { chatInput, sessionId } = req.body;
    const files = req.files || [];

    // Если файлы были загружены, они уже сохранены в shared папку
    if (files.length > 0) {
      console.log(`Uploaded ${files.length} file(s) to ${SHARED_FOLDER}`);
      copyToGraphFolder(files).then(graphFiles => notifyFileWebhook(N8N_GRAPH_FILE_WEBHOOK_URL, graphFiles)).catch(() => {});
      notifyFileWebhook(N8N_FILE_WEBHOOK_URL, files).catch(() => {});
    }

    // Если есть текст сообщения, отправляем его в n8n вместе с информацией о файлах
    if (chatInput) {
      const response = await axios.post(N8N_WEBHOOK_URL, {
        chatInput: chatInput || 'Обработай загруженные файлы',
        sessionId: sessionId || `session-${Date.now()}`,
        files: files.map(f => f.filename)  // Передаем имена файлов в n8n
      }, {
        timeout: 300000  // Таймаут 5 минут
      });

      // Возвращаем ответ от n8n вместе со списком загруженных файлов
      res.json({
        ...response.data,
        uploadedFiles: files.map(f => ({
          filename: f.filename,
          originalname: f.originalname
        }))
      });
      cleanupSharedFolder().catch(() => {});
    cleanupGraphFolder().catch(() => {});
    } else {
      // Если сообщения нет, просто подтверждаем загрузку файлов
      res.json({
        message: 'Files uploaded successfully',
        uploadedFiles: files.map(f => ({
          filename: f.filename,
          originalname: f.originalname
        })),
        note: 'Files will be automatically processed by n8n workflow'
      });
      cleanupSharedFolder().catch(() => {});
    cleanupGraphFolder().catch(() => {});
    }
  } catch (error) {
    console.error('Error:', error.message);
    res.status(500).json({ 
      error: 'Failed to process request',
      message: error.message 
    });
  }
});

// OpenAI-совместимый API эндпоинт для Open WebUI
// Open WebUI использует этот формат API для подключения к моделям
// Этот эндпоинт делает n8n workflow доступным как "модель" в Open WebUI
app.post('/v1/chat/completions', async (req, res) => {
  try {
    const { messages, model, stream } = req.body;
    
    // Проверяем наличие сообщений в запросе
    if (!messages || messages.length === 0) {
      return res.status(400).json({ error: 'messages are required' });
    }

    // Извлекаем последнее сообщение пользователя из истории диалога
    // Open WebUI отправляет всю историю разговора, нам нужно только последнее сообщение
    const userMessage = messages.filter(m => m.role === 'user').pop();
    const chatInput = userMessage ? userMessage.content : messages[messages.length - 1].content;
    
    // Генерируем уникальный session ID для отслеживания сессии
    const sessionId = `open-webui-${Date.now()}`;

    const isN8nModel = !!(model && model.toLowerCase().includes('n8n'));
    if (!isN8nModel) {
      pendingFiles.length = 0;
      return res.status(400).json({
        error: {
          message: 'Model not supported by n8n-proxy',
          type: 'invalid_request_error',
          code: 'model_not_supported'
        }
      });
    }

    // Выбираем webhook в зависимости от выбранной модели
    const targetWebhookUrl = model.toLowerCase().includes('graphrag')
      ? N8N_GRAPH_WEBHOOK_URL
      : N8N_WEBHOOK_URL;
    console.log('[n8n-proxy] model:', model, 'target:', targetWebhookUrl);

    // Route any pending file uploads to the correct workflow
    const nowMs = Date.now();
    const pending = pendingFiles.filter(f => nowMs - f.uploadedAt <= PENDING_FILES_TTL_MS);
    if (pendingFiles.length) {
      pendingFiles.length = 0;
    }
    if (pending.length > 0) {
      if (model && model.toLowerCase().includes('graphrag')) {
        copyToGraphFolder(pending)
          .then(graphFiles => notifyFileWebhook(N8N_GRAPH_FILE_WEBHOOK_URL, graphFiles))
          .catch(() => {});
      } else {
        notifyFileWebhook(N8N_FILE_WEBHOOK_URL, pending).catch(() => {});
      }
      cleanupSharedFolder().catch(() => {});
      cleanupGraphFolder().catch(() => {});
    }

    // Перенаправляем запрос в n8n webhook
    const response = await axios.post(targetWebhookUrl, {
      chatInput: chatInput,
      sessionId: sessionId
    }, {
      timeout: 300000  // Таймаут 5 минут для обработки RAG запросов
    });

    // Преобразуем ответ от n8n в формат OpenAI API
    // n8n может вернуть ответ в разных форматах, поэтому проверяем все варианты
    let assistantMessage;
    if (typeof response.data === 'string') {
      assistantMessage = response.data;
    } else if (response.data?.message?.content) {
      assistantMessage = response.data.message.content;
    } else if (response.data?.body?.message?.content) {
      assistantMessage = response.data.body.message.content;
    } else if (response.data?.output) {
      assistantMessage = response.data.output;
    } else if (response.data?.text) {
      assistantMessage = response.data.text;
    } else if (response.data?.message) {
      assistantMessage = response.data.message;
    } else {
      assistantMessage = JSON.stringify(response.data);
    }
    if (assistantMessage && typeof assistantMessage === 'object') {
      assistantMessage = assistantMessage.content || JSON.stringify(assistantMessage);
    }
    const finalContent = typeof assistantMessage === 'string'
      ? assistantMessage
      : (assistantMessage?.content ?? JSON.stringify(assistantMessage));

    // Формируем ответ в формате OpenAI Chat Completions API
    res.json({
      id: `chatcmpl-${Date.now()}`,           // Уникальный ID ответа
      object: 'chat.completion',             // Тип объекта (стандарт OpenAI)
      created: Math.floor(Date.now() / 1000), // Время создания (Unix timestamp)
      model: model || 'n8n-rag-agent',       // Имя модели (будет отображаться в Open WebUI)
      choices: [{
        index: 0,
        message: {
          role: 'assistant',
          content: finalContent               // Текст ответа от n8n
        },
        finish_reason: 'stop'                // Причина завершения (всегда 'stop' для n8n)
      }],
      usage: {
        prompt_tokens: 0,                    // Токены промпта (не считаем для n8n)
        completion_tokens: 0,                 // Токены ответа (не считаем для n8n)
        total_tokens: 0                       // Всего токенов
      }
    });
  } catch (error) {
    console.error('Error in OpenAI-compatible endpoint:', error.message);
    // Возвращаем ошибку в формате OpenAI API
    res.status(500).json({ 
      error: {
        message: 'Failed to connect to n8n',
        type: 'server_error',
        code: 'n8n_connection_error'
      }
    });
  }
});

// Эндпоинт для получения списка доступных моделей
// Open WebUI вызывает этот эндпоинт при подключении, чтобы узнать какие модели доступны
// Здесь мы регистрируем n8n workflow как модель "n8n-rag-agent"
app.get('/v1/models', (req, res) => {
  res.json({
    object: 'list',
    data: [{
      id: 'n8n-rag-agent',                    // ID модели (будет отображаться в Open WebUI)
      object: 'model',                         // Тип объекта
      created: Math.floor(Date.now() / 1000),  // Время создания
      owned_by: 'n8n',                         // Владелец модели
      permission: [],                          // Права доступа (пусто = доступно всем)
      root: 'n8n-rag-agent',                   // Корневое имя модели
      parent: null                             // Родительская модель (нет)
    },{
      id: 'n8n-graphrag-agent',
      object: 'model',
      created: Math.floor(Date.now() / 1000),
      owned_by: 'n8n',
      permission: [],
      root: 'n8n-graphrag-agent',
      parent: null
    }]
  });
});

// Отдаем HTML интерфейс для прямого доступа к n8n агенту
// Можно открыть http://localhost:3002 и использовать агента напрямую
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../n8n-webui-interface.html'));
});

// Запускаем сервер на всех сетевых интерфейсах (0.0.0.0)
// Это позволяет подключаться не только с localhost, но и с других устройств в сети
app.listen(PORT, '0.0.0.0', () => {
  console.log(`n8n Proxy Server running on port ${PORT}`);
  console.log(`N8N Webhook URL: ${N8N_WEBHOOK_URL}`);
  console.log(`Shared Folder: ${SHARED_FOLDER}`);
});
