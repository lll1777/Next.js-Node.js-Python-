import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';

import { env, isDevelopment } from './config/env';
import { errorHandler, notFoundHandler, AppError } from './middleware/errorHandler';
import routes from './routes';

export function createApp(): Application {
  const app: Application = express();

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: env.FRONTEND_URL || 'http://localhost:3000',
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
    })
  );

  app.use(helmet({
    contentSecurityPolicy: isDevelopment ? false : undefined,
    crossOriginEmbedderPolicy: false,
  }));

  app.use(compression());

  if (isDevelopment) {
    app.use(morgan('dev'));
  } else {
    app.use(morgan('combined'));
  }

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  app.get('/', (_req: Request, res: Response) => {
    res.json({
      success: true,
      message: '医疗在线问诊平台 API',
      version: '1.0.0',
      environment: env.NODE_ENV,
    });
  });

  app.use('/api', routes);

  app.use(notFoundHandler);

  app.use((err: AppError | Error, _req: Request, res: Response, _next: NextFunction) => {
    errorHandler(err as AppError, _req, res, _next);
  });

  return app;
}

export default createApp;
