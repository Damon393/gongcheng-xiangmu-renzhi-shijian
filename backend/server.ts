import 'dotenv/config';
import speechRoutes from './routes/speech';
import express, { ErrorRequestHandler } from 'express';
import cors from 'cors';
import { existsSync } from 'fs';
import path from 'path';
import passport from 'passport';

import { SERVER_CONFIG } from './config/constants';
import { errorHandler } from './middleware/errorHandler';
import './config/passport';

import authRoutes from './routes/auth';
import foodRoutes from './routes/foods';
import nutritionRoutes from './routes/nutrition';

const app = express();
const allowedOrigins = (
  process.env.CORS_ORIGIN ||
  'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/**
 * Body Parsers
 */
app.use(
  cors((req, callback) => {
    const origin = req.get('Origin');
    const forwardedProtocol = req.get('X-Forwarded-Proto')?.split(',')[0]?.trim();
    const requestOrigin = `${forwardedProtocol || req.protocol}://${req.get('host')}`;

    if (!origin || origin === requestOrigin || allowedOrigins.includes(origin)) {
      return callback(null, { origin: true });
    }

    return callback(new Error(`CORS blocked origin: ${origin}`));
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * Passport initialization
 */
app.use(passport.initialize());

/**
 * Static Files
 */
const REACT_BUILD_FOLDER = path.join(process.cwd(), 'frontend', 'dist');
const frontendIndexFile = path.join(REACT_BUILD_FOLDER, 'index.html');
const hasFrontendBuild = existsSync(frontendIndexFile);

if (hasFrontendBuild) {
  app.use(
    express.static(REACT_BUILD_FOLDER, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.css') || filePath.endsWith('.js')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
      },
    })
  );

  app.use(
    '/assets',
    express.static(path.join(REACT_BUILD_FOLDER, 'assets'), {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.css') || filePath.endsWith('.js')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
      },
    })
  );
}

/**
 * API Routes
 */
app.use('/api/auth', authRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/nutrition', nutritionRoutes);
app.use('/api/speech', speechRoutes);

/**
 * SPA Fallback Route
 */
if (hasFrontendBuild) {
  app.get('*', (_req, res) => {
    res.sendFile(frontendIndexFile);
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      success: true,
      message: 'Backend is running. Build frontend/dist or run Vite dev server for the UI.',
    });
  });
}

/**
 * Error Handler
 */
app.use(errorHandler as ErrorRequestHandler);

/**
 * Start Server
 */
app.listen(SERVER_CONFIG.PORT, () => {
  console.log(`Server ready on port ${SERVER_CONFIG.PORT}`);
});

export default app;
