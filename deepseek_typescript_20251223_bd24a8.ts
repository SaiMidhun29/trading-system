import { createClient } from 'redis';
import { executeOrder } from './order-executor';

const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
});

export const startOrderConsumer = async () => {
  try {
    await redisClient.connect();
    console.log('✅ Execution Service connected to Redis');

    // Subscribe to order commands
    const subscriber = redisClient.duplicate();
    await subscriber.connect();

    await subscriber.subscribe('commands:order:submit', async (message) => {
      try {
        const command = JSON.parse(message);
        console.log(`📥 Received order command: ${command.orderId}`);
        
        // Execute order
        await executeOrder(command);
      } catch (error) {
        console.error('Error processing order command:', error);
      }
    });

    console.log('👂 Listening for order commands on channel: commands:order:submit');
  } catch (error) {
    console.error('Failed to start Redis consumer:', error);
    process.exit(1);
  }
};