import dotenv from 'dotenv';
import { startOrderConsumer } from './services/redis-consumer';

dotenv.config();

console.log('🚀 Starting Order Execution Service...');

// Start consuming orders from Redis
startOrderConsumer().catch(console.error);

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 Received SIGINT, shutting down gracefully...');
  process.exit(0);
});