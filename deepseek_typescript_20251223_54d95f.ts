import { createClient } from 'redis';
import { PrismaClient } from '@prisma/client';
import { decrypt } from '../utils/encryption';
import { BinanceClient } from '../binance/client';

const prisma = new PrismaClient();
const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
});

export const executeOrder = async (command: any) => {
  const { orderId, userId, symbol, side, type, quantity } = command;
  
  try {
    console.log(`⚡ Executing order: ${orderId}`);

    // Get user's API keys
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error(`User ${userId} not found`);
    }

    // Decrypt API keys
    const apiKey = decrypt(user.apiKey);
    const secretKey = decrypt(user.secretKey);

    // Initialize Binance client
    const binanceClient = new BinanceClient(apiKey, secretKey);

    // Place order on Binance Testnet
    const orderResult = await binanceClient.placeOrder({
      symbol,
      side,
      type,
      quantity,
    });

    console.log(`✅ Order ${orderId} executed:`, orderResult);

    // Publish order event
    const event = {
      orderId,
      userId,
      status: orderResult.status || 'FILLED',
      symbol,
      side,
      quantity,
      price: orderResult.price || orderResult.avgPrice,
      timestamp: new Date().toISOString(),
    };

    await redisClient.connect();
    await redisClient.publish('events:order:status', JSON.stringify(event));
    await redisClient.disconnect();

    // Store event in database
    await prisma.orderEvent.create({
      data: {
        id: orderId, // Using same ID for simplicity
        orderId,
        userId,
        status: event.status,
        symbol,
        side,
        quantity,
        price: event.price,
        timestamp: new Date(event.timestamp),
      },
    });

    // Update order command status
    await prisma.orderCommand.update({
      where: { orderId },
      data: { status: event.status },
    });

  } catch (error: any) {
    console.error(`❌ Failed to execute order ${orderId}:`, error);

    // Publish failure event
    const errorEvent = {
      orderId,
      userId,
      status: 'REJECTED',
      symbol,
      side,
      quantity,
      error: error.message,
      timestamp: new Date().toISOString(),
    };

    try {
      await redisClient.connect();
      await redisClient.publish('events:order:status', JSON.stringify(errorEvent));
      await redisClient.disconnect();

      // Store error event
      await prisma.orderEvent.create({
        data: {
          id: `${orderId}-error`,
          orderId,
          userId,
          status: 'REJECTED',
          symbol,
          side,
          quantity,
          timestamp: new Date(),
        },
      });

      await prisma.orderCommand.update({
        where: { orderId },
        data: { status: 'REJECTED' },
      });
    } catch (dbError) {
      console.error('Failed to record error:', dbError);
    }
  }
};