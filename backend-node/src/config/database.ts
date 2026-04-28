import mongoose from 'mongoose';
import { env, isDevelopment } from './env';

const mongooseOptions: mongoose.ConnectOptions = {
  autoIndex: isDevelopment,
};

export async function connectDatabase(): Promise<typeof mongoose> {
  try {
    const connection = await mongoose.connect(env.MONGODB_URI, mongooseOptions);
    
    if (isDevelopment) {
      console.log(`✅ MongoDB 连接成功: ${connection.connection.host}`);
    }
    
    mongoose.connection.on('error', (error) => {
      console.error('❌ MongoDB 连接错误:', error);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB 连接断开');
    });
    
    mongoose.connection.on('reconnected', () => {
      console.log('✅ MongoDB 重新连接成功');
    });
    
    return connection;
  } catch (error) {
    console.error('❌ MongoDB 连接失败:', error);
    process.exit(1);
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  console.log('MongoDB 已断开连接');
}

export default mongoose;
