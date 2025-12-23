import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest } from '../middlewares/auth';
import { publishToRedis } from '../utils/redis';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const placeOrder = async (req: AuthRequest, res: Response) => {
  try {
    const { symbol, side, type, quantity } = req.body;
    const userId = req.user!.id;

    // Validate request
    if (!['BUY', 'SELL'].includes(side)) {
      return res.status(400).json({ error: 'Invalid side' });
    }

    if (!['MARKET', 'LIMIT'].includes(type)) {
      return res.status(400).json({ error: 'Invalid order type' });
    }

    const orderId = uuidv4();

    // Create order command
    const command = {
      orderId,
      userId,
      symbol,
      side,
      type,
      quantity: parseFloat(quantity),
      timestamp: new Date().toISOString(),
    };

    // Publish to Redis
    await publishToRedis('commands:order:submit', command);

    // Store in database
    await prisma.orderCommand.create({
      data: {
        id: uuidv4(),
        userId,
        orderId,
        symbol,
        side,
        type,
        quantity: parseFloat(quantity),
        status: 'PENDING',
      },
    });

    res.json({
      orderId,
      status: 'PENDING',
      message: 'Order submitted for execution',
    });
  } catch (error) {
    console.error('Place order error:', error);
    res.status(500).json({ error: 'Failed to place order' });
  }
};

export const getOrders = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;

    const orders = await prisma.orderCommand.findMany({
      where: { userId },
      include: {
        events: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(orders);
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
};

export const getPositions = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;

    // Get filled orders
    const filledOrders = await prisma.orderEvent.findMany({
      where: {
        userId,
        status: 'FILLED',
      },
      orderBy: { timestamp: 'desc' },
    });

    // Calculate positions
    const positions = filledOrders.reduce((acc, order) => {
      const key = order.symbol;
      if (!acc[key]) {
        acc[key] = {
          symbol: order.symbol,
          quantity: 0,
          totalCost: 0,
          averagePrice: 0,
        };
      }

      const multiplier = order.side === 'BUY' ? 1 : -1;
      acc[key].quantity += order.quantity * multiplier;
      acc[key].totalCost += (order.price || 0) * order.quantity * multiplier;

      if (acc[key].quantity !== 0) {
        acc[key].averagePrice = acc[key].totalCost / acc[key].quantity;
      }

      return acc;
    }, {} as Record<string, any>);

    res.json(Object.values(positions));
  } catch (error) {
    console.error('Get positions error:', error);
    res.status(500).json({ error: 'Failed to calculate positions' });
  }
};