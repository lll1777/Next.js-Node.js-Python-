import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().default(3001),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  
  MONGODB_URI: z.string().url().default('mongodb://localhost:27017/medical_teleconsultation'),
  MONGODB_URI_TEST: z.string().url().optional(),
  
  JWT_SECRET: z.string().min(32).default('your-super-secret-jwt-key-change-this-in-production-please'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),
  
  PYTHON_API_URL: z.string().url().default('http://localhost:5001'),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  
  BCRYPT_SALT_ROUNDS: z.coerce.number().default(10),
  
  REDIS_URL: z.string().url().optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ 环境变量配置错误:', parsedEnv.error.format());
  process.exit(1);
}

export const env = parsedEnv.data;

export const isDevelopment = env.NODE_ENV === 'development';
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
