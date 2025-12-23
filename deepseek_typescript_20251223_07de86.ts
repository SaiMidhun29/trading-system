import { createClient } from 'redis';

const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
});

redisClient.on('error', (err) => console.error('Redis Client Error:', err));

// Connect to Redis
(async () => {
  await redisClient.connect();
  console.log('✅ Connected to Redis');
})();

export const publishToRedis = async (channel: string, message: any) => {
  try {
    await redisClient.publish(channel, JSON.stringify(message));
    console.log(`📤 Published to ${channel}:`, message.orderId);
  } catch (error) {
    console.error('Redis publish error:', error);
    throw error;
  }
};

export const getRedisClient = () => redisClient;