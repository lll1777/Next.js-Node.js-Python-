import http from 'http';
import { createApp } from './app';
import { connectDatabase } from './config/database';
import { setupSocketIO } from './socket/socketHandler';
import { env, isDevelopment } from './config/env';
import { seedInitialData } from './utils/seedData';

async function startServer(): Promise<void> {
  try {
    await connectDatabase();
    
    if (isDevelopment) {
      await seedInitialData();
    }
    
    const app = createApp();
    const httpServer = http.createServer(app);
    
    setupSocketIO(httpServer);
    
    const PORT = env.PORT || 3001;
    
    httpServer.listen(PORT, () => {
      console.log(`🚀 服务器运行在端口 ${PORT}`);
      console.log(`📍 环境: ${env.NODE_ENV}`);
      console.log(`🔗 API 地址: http://localhost:${PORT}`);
    });
    
    process.on('unhandledRejection', (err: Error) => {
      console.error('❌ 未处理的拒绝:', err);
      process.exit(1);
    });
    
    process.on('uncaughtException', (err: Error) => {
      console.error('❌ 未捕获的异常:', err);
      process.exit(1);
    });
    
    process.on('SIGTERM', () => {
      console.log('🔔 收到 SIGTERM 信号，优雅关闭');
      httpServer.close(() => {
        console.log('✅ HTTP 服务器已关闭');
        process.exit(0);
      });
    });
    
    process.on('SIGINT', () => {
      console.log('🔔 收到 SIGINT 信号，优雅关闭');
      httpServer.close(() => {
        console.log('✅ HTTP 服务器已关闭');
        process.exit(0);
      });
    });
    
  } catch (error) {
    console.error('❌ 服务器启动失败:', error);
    process.exit(1);
  }
}

startServer();

export { startServer };
