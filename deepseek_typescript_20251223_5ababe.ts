import dotenv from 'dotenv';
import { startWebSocketServer } from './services/websocket-server';
import { startEventBroadcaster } from './services/redis-broadcaster';

dotenv.config();

console.log('🚀 Starting Event Broadcasting Service...');

// Start WebSocket server
startWebSocketServer().catch(console.error);

// Start Redis event broadcaster
startEventBroadcaster().catch(console.error);

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 Received SIGINT, shutting down gracefully...');
  process.exit(0);
});