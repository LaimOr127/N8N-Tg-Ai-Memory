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
const path = require('path');            // Работа с путями к файлам

// Создаем Express приложение
const app = express();
const PORT = 3002;  // Порт, на котором будет работать прокси-сервер

// Конфигурация n8n webhook - URL для отправки запросов в n8n workflow
// Можно переопределить через переменную окружения N8N_WEBHOOK_URL
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://n8n:5678/webhook/bf4dd093-bb02-472c-9454-7ab9af97bd1d';
// Папка для общих файлов - здесь n8n будет искать документы для обработки
const SHARED_FOLDER = process.env.SHARED_FOLDER || '/data/shared';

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
  } catch (error) {
    console.error('Error uploading files:', error.message);
    res.status(500).json({ 
      error: 'Failed to upload files',
      message: error.message 
    });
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

    // Перенаправляем запрос в n8n webhook
    const response = await axios.post(N8N_WEBHOOK_URL, {
      chatInput: chatInput,
      sessionId: sessionId
    }, {
      timeout: 300000  // Таймаут 5 минут для обработки RAG запросов
    });

    // Преобразуем ответ от n8n в формат OpenAI API
    // n8n может вернуть ответ в разных форматах, поэтому проверяем все варианты
    const assistantMessage = typeof response.data === 'string' 
      ? response.data 
      : (response.data.output || response.data.text || response.data.message || JSON.stringify(response.data));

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
          content: assistantMessage           // Текст ответа от n8n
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
