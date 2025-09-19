import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import ingestRoutes from './routes/ingestRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { extractTenant, requireTenantAuth } from './middleware/tenantMiddleware.js';

// Create Express app
const app = express();

// Global error handler
const errorHandler = (err, req, res, next) => {
  console.error('Global error:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    query: req.query
  });
  res.status(500).json({ error: 'Internal Server Error', details: err.message });
};

// Request logger
const requestLogger = (req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`, {
    query: req.query,
    body: req.method === 'POST' ? req.body : undefined,
    headers: {
      'content-type': req.headers['content-type'],
      'authorization': req.headers.authorization ? '[PRESENT]' : '[MISSING]'
    }
  });
  next();
};

// Verify database connection
import supabase from './config/db.js';

// Test database connection with retries
async function testDatabaseConnection() {
  let retries = 3;
  while (retries > 0) {
    try {
      console.log('Testing database connection...');
      
      // First verify Supabase configuration
      if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
        throw new Error('Missing Supabase configuration. SUPABASE_URL and SUPABASE_ANON_KEY are required.');
      }

      // Test basic connection
      const { data, error } = await supabase.from('orders').select('order_id').limit(1);
      if (error) {
        throw new Error(`Database query failed: ${error.message} (Code: ${error.code})`);
      }

      console.log('Successfully connected to Supabase database', {
        url: process.env.SUPABASE_URL.split('@')[0] + '...',  // Log partial URL for verification
        configPresent: {
          url: !!process.env.SUPABASE_URL,
          key: !!process.env.SUPABASE_ANON_KEY
        }
      });
      return true;
    } catch (error) {
      console.error(`Connection attempt failed (${retries} retries left):`, {
        message: error.message,
        code: error?.code,
        details: error?.details,
        stack: error.stack
      });
      retries--;
      if (retries === 0) return false;
      // Wait 2 seconds before retrying
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  return false;
}

// Enable CORS for frontend
app.use(cors({
  origin: [
    'http://localhost:5173', // Vite dev server
    /\.vercel\.app$/, // Allow Vercel deployments
    /\.netlify\.app$/ // Allow Netlify deployments
  ],
  credentials: true
}));

app.use(express.json({ limit: '2mb' }));

// Import and use the request logger
// import { requestLogger } from './middleware/requestLogger.js';
// app.use(requestLogger);

// Add request logging middleware
app.use((req, res, next) => {
  const startTime = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    console.log('Request completed:', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`
    });
  });
  next();
});

// Health check (no tenant required)
app.get('/health', (_req, res) => res.json({ 
  status: 'ok',
  timestamp: new Date().toISOString(),
  dbConnected: !!supabase // Check if Supabase client exists
}));

// Apply tenant middleware to all ingest routes
app.use('/ingest', extractTenant, requireTenantAuth, ingestRoutes);

// Dashboard routes (with lighter tenant validation)
app.use('/api/dashboard', extractTenant, dashboardRoutes);

const PORT = process.env.PORT || 4000;

// Start server after verifying database connection
async function startServer() {
  const isConnected = await testDatabaseConnection();
  if (!isConnected) {
    console.error('Unable to start server: Database connection failed');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Multi-tenant Ingest API listening on port ${PORT}`);
  });
}

startServer().catch(error => {
  console.error('Failed to start server:', error);
  process.exit(1);
});