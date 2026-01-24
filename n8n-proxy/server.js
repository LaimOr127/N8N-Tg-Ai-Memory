const express = require('express');
const cors = require('cors');
const multer = require('multer');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3002;

// n8n webhook configuration
const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://n8n:5678/webhook/chat/e104e40e-6134-4825-a6f0-8a646d882662';
const SHARED_FOLDER = process.env.SHARED_FOLDER || '/data/shared';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Ensure shared folder exists
    if (!fs.existsSync(SHARED_FOLDER)) {
      fs.mkdirSync(SHARED_FOLDER, { recursive: true });
    }
    cb(null, SHARED_FOLDER);
  },
  filename: function (req, file, cb) {
    // Keep original filename with timestamp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'n8n-proxy' });
});

// Proxy endpoint for chat messages
app.post('/api/chat', async (req, res) => {
  try {
    const { chatInput, sessionId } = req.body;
    
    if (!chatInput) {
      return res.status(400).json({ error: 'chatInput is required' });
    }

    // Forward request to n8n webhook
    const response = await axios.post(N8N_WEBHOOK_URL, {
      chatInput: chatInput,
      sessionId: sessionId || `session-${Date.now()}`
    }, {
      timeout: 300000 // 5 minutes timeout
    });

    res.json(response.data);
  } catch (error) {
    console.error('Error proxying to n8n:', error.message);
    res.status(500).json({ 
      error: 'Failed to connect to n8n',
      message: error.message 
    });
  }
});

// File upload endpoint
app.post('/api/upload', upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const uploadedFiles = req.files.map(file => ({
      filename: file.filename,
      originalname: file.originalname,
      size: file.size,
      path: file.path
    }));

    // Optionally notify n8n about new files
    // Files will be automatically processed by Local File Trigger in n8n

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

// Combined endpoint: upload files and send message
app.post('/api/chat-with-files', upload.array('files', 10), async (req, res) => {
  try {
    const { chatInput, sessionId } = req.body;
    const files = req.files || [];

    // If files were uploaded, they're already saved to shared folder
    if (files.length > 0) {
      console.log(`Uploaded ${files.length} file(s) to ${SHARED_FOLDER}`);
    }

    // Send message to n8n
    if (chatInput) {
      const response = await axios.post(N8N_WEBHOOK_URL, {
        chatInput: chatInput || 'Обработай загруженные файлы',
        sessionId: sessionId || `session-${Date.now()}`,
        files: files.map(f => f.filename)
      }, {
        timeout: 300000
      });

      res.json({
        ...response.data,
        uploadedFiles: files.map(f => ({
          filename: f.filename,
          originalname: f.originalname
        }))
      });
    } else {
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

// OpenAI-compatible API endpoint for Open WebUI
app.post('/v1/chat/completions', async (req, res) => {
  try {
    const { messages, model, stream } = req.body;
    
    if (!messages || messages.length === 0) {
      return res.status(400).json({ error: 'messages are required' });
    }

    // Get the last user message
    const userMessage = messages.filter(m => m.role === 'user').pop();
    const chatInput = userMessage ? userMessage.content : messages[messages.length - 1].content;
    
    // Generate session ID from conversation
    const sessionId = `open-webui-${Date.now()}`;

    // Forward request to n8n webhook
    const response = await axios.post(N8N_WEBHOOK_URL, {
      chatInput: chatInput,
      sessionId: sessionId
    }, {
      timeout: 300000 // 5 minutes timeout
    });

    // Format response in OpenAI-compatible format
    const assistantMessage = typeof response.data === 'string' 
      ? response.data 
      : (response.data.output || response.data.text || response.data.message || JSON.stringify(response.data));

    res.json({
      id: `chatcmpl-${Date.now()}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: model || 'n8n-rag-agent',
      choices: [{
        index: 0,
        message: {
          role: 'assistant',
          content: assistantMessage
        },
        finish_reason: 'stop'
      }],
      usage: {
        prompt_tokens: 0,
        completion_tokens: 0,
        total_tokens: 0
      }
    });
  } catch (error) {
    console.error('Error in OpenAI-compatible endpoint:', error.message);
    res.status(500).json({ 
      error: {
        message: 'Failed to connect to n8n',
        type: 'server_error',
        code: 'n8n_connection_error'
      }
    });
  }
});

// Models endpoint (for Open WebUI to discover the model)
app.get('/v1/models', (req, res) => {
  res.json({
    object: 'list',
    data: [{
      id: 'n8n-rag-agent',
      object: 'model',
      created: Math.floor(Date.now() / 1000),
      owned_by: 'n8n',
      permission: [],
      root: 'n8n-rag-agent',
      parent: null
    }]
  });
});

// Serve HTML interface
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../n8n-webui-interface.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`n8n Proxy Server running on port ${PORT}`);
  console.log(`N8N Webhook URL: ${N8N_WEBHOOK_URL}`);
  console.log(`Shared Folder: ${SHARED_FOLDER}`);
});
