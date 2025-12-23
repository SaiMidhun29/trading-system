import { WebSocketServer, WebSocket } from 'ws';
import { verifyToken } from '../utils/jwt';

interface Client {
  ws: WebSocket;
  userId: string;
}

const clients = new Map<string, Client>();

export const startWebSocketServer = async () => {
  const port = parseInt(process.env.WS_PORT || '3002');
  const wss = new WebSocketServer({ port });

  console.log(`✅ WebSocket server started on port ${port}`);

  wss.on('connection', async (ws: WebSocket, request) => {
    try {
      // Extract token from URL query
      const url = new URL(request.url!, `http://${request.headers.host}`);
      const token = url.searchParams.get('token');

      if (!token) {
        ws.close(1008, 'No token provided');
        return;
      }

      // Verify JWT token
      const decoded = verifyToken(token);
      if (!decoded) {
        ws.close(1008, 'Invalid token');
        return;
      }

      const userId = decoded.id;

      // Store client connection
      clients.set(userId, { ws, userId });

      console.log(`🔗 User ${userId} connected to WebSocket`);

      // Send welcome message
      ws.send(JSON.stringify({
        type: 'CONNECTED',
        data: { message: 'Connected to trading platform' },
      }));

      // Handle client messages
      ws.on('message', (message) => {
        try {
          const data = JSON.parse(message.toString());
          console.log(`📨 Message from ${userId}:`, data.type);
        } catch (error) {
          console.error('Error parsing message:', error);
        }
      });

      // Handle disconnection
      ws.on('close', () => {
        clients.delete(userId);
        console.log(`🔌 User ${userId} disconnected from WebSocket`);
      });

      // Handle errors
      ws.on('error', (error) => {
        console.error(`WebSocket error for user ${userId}: