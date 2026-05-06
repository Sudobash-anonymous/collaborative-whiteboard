import express from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const PORT = parseInt(process.env.PORT || '5001', 10);
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_URL,
    methods: ["GET", "POST"],
    credentials: true
  }
});

app.use(cors({
  origin: CLIENT_URL,
  credentials: true
}));
app.use(express.json());

// Store room data
interface Room {
  id: string;
  objects: any[];
  users: Map<string, User>;
}

interface User {
  id: string;
  name: string;
  color: string;
}

const rooms: Map<string, Room> = new Map();

// Generate random user color
const getUserColor = () => {
  const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#FF9FF3', '#FECA57', '#FF6B6B', '#4ECDC4'];
  return colors[Math.floor(Math.random() * colors.length)];
};

// Clean up empty rooms every hour
setInterval(() => {
  rooms.forEach((room, roomId) => {
    if (room.users.size === 0) {
      rooms.delete(roomId);
      console.log(`🧹 Cleaned up empty room: ${roomId}`);
    }
  });
}, 3600000);

io.on('connection', (socket: Socket) => {
  console.log(`👤 User connected: ${socket.id}`);

  // Create or join room
  socket.on('join-room', (roomId: string, userName: string) => {
    let room = rooms.get(roomId);
    
    if (!room) {
      room = {
        id: roomId,
        objects: [],
        users: new Map()
      };
      rooms.set(roomId, room);
      console.log(`📁 Created new room: ${roomId}`);
    }

    const user: User = {
      id: socket.id,
      name: userName,
      color: getUserColor()
    };
    
    room.users.set(socket.id, user);
    socket.join(roomId);
    
    console.log(`✅ ${userName} joined room ${roomId} (Total users: ${room.users.size})`);
    
    // Send existing room data to new user
    socket.emit('room-data', {
      objects: room.objects,
      users: Array.from(room.users.values())
    });
    
    // Notify other users about new user
    socket.to(roomId).emit('user-joined', user);
    
    // Send current users list to the new user
    socket.emit('current-users', Array.from(room.users.values()));
  });

  // Handle cursor movement
  socket.on('cursor-move', (roomId: string, data: any) => {
    const room = rooms.get(roomId);
    if (room && room.users.has(socket.id)) {
      const user = room.users.get(socket.id);
      socket.to(roomId).emit('cursor-move', {
        userId: socket.id,
        position: data.position,
        name: user?.name,
        color: user?.color
      });
    }
  });

  // Handle drawing events
  socket.on('draw', (roomId: string, data: any) => {
    const room = rooms.get(roomId);
    if (room) {
      socket.to(roomId).emit('draw', data);
    }
  });

  // Handle object modifications
  socket.on('object-modified', (roomId: string, objects: any[]) => {
    const room = rooms.get(roomId);
    if (room) {
      room.objects = objects;
      socket.to(roomId).emit('object-modified', objects);
      console.log(`📝 Objects modified in room ${roomId}`);
    }
  });

  // Handle object added
  socket.on('object-added', (roomId: string, object: any) => {
    const room = rooms.get(roomId);
    if (room) {
      // Add unique ID if not present
      if (!object.id) {
        object.id = Date.now().toString() + Math.random().toString();
      }
      room.objects.push(object);
      socket.to(roomId).emit('object-added', object);
      console.log(`➕ Object added in room ${roomId}: ${object.type}`);
    }
  });

  // Handle object removed
  socket.on('object-removed', (roomId: string, objectId: string) => {
    const room = rooms.get(roomId);
    if (room) {
      room.objects = room.objects.filter(obj => obj.id !== objectId);
      socket.to(roomId).emit('object-removed', objectId);
      console.log(`❌ Object removed from room ${roomId}: ${objectId}`);
    }
  });

  // Handle canvas clear
  socket.on('clear-canvas', (roomId: string) => {
    const room = rooms.get(roomId);
    if (room) {
      room.objects = [];
      io.to(roomId).emit('clear-canvas');
      console.log(`🗑️ Canvas cleared in room ${roomId}`);
    }
  });

  // Handle text update
  socket.on('text-updated', (roomId: string, data: any) => {
    const room = rooms.get(roomId);
    if (room) {
      const objectIndex = room.objects.findIndex(obj => obj.id === data.id);
      if (objectIndex !== -1) {
        room.objects[objectIndex] = data;
        socket.to(roomId).emit('text-updated', data);
      }
    }
  });

  // Handle user leaving
  socket.on('leave-room', (roomId: string) => {
    const room = rooms.get(roomId);
    if (room) {
      room.users.delete(socket.id);
      socket.to(roomId).emit('user-left', socket.id);
      
      if (room.users.size === 0) {
        rooms.delete(roomId);
        console.log(`🚪 Room ${roomId} deleted (empty)`);
      } else {
        console.log(`👋 User ${socket.id} left room ${roomId}`);
      }
    }
    socket.leave(roomId);
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log(`👤 User disconnected: ${socket.id}`);
    // Remove user from all rooms
    rooms.forEach((room, roomId) => {
      if (room.users.has(socket.id)) {
        const user = room.users.get(socket.id);
        room.users.delete(socket.id);
        socket.to(roomId).emit('user-left', socket.id);
        console.log(`👋 ${user?.name} left room ${roomId}`);
        
        if (room.users.size === 0) {
          rooms.delete(roomId);
          console.log(`🚪 Room ${roomId} deleted (empty)`);
        }
      }
    });
  });
});

// API endpoint to get server status
app.get('/api/status', (req, res) => {
  const stats = {
    status: 'running',
    activeRooms: rooms.size,
    totalUsers: Array.from(rooms.values()).reduce((sum, room) => sum + room.users.size, 0),
    rooms: Array.from(rooms.entries()).map(([id, room]) => ({
      id,
      userCount: room.users.size,
      objectCount: room.objects.length
    }))
  };
  res.json(stats);
});

// API endpoint to get room info
app.get('/api/room/:roomId', (req, res) => {
  const room = rooms.get(req.params.roomId);
  if (room) {
    res.json({
      id: room.id,
      userCount: room.users.size,
      users: Array.from(room.users.values()),
      objectCount: room.objects.length
    });
  } else {
    res.status(404).json({ error: 'Room not found' });
  }
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Handle port in use error
const startServer = (port: number): void => {
  httpServer.listen(port)
    .on('listening', () => {
      console.log(`
╔══════════════════════════════════════════════════════════╗
║     🎨 COLLABORATIVE WHITEBOARD BACKEND 🎨              ║
╠══════════════════════════════════════════════════════════╣
║  Server running on: http://localhost:${port}              ║
║  Client URL: ${CLIENT_URL}                              ║
║  Status API: http://localhost:${port}/api/status         ║
║  Ready for connections! ✅                              ║
╚══════════════════════════════════════════════════════════╝
      `);
    })
    .on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`❌ Port ${port} is already in use. Trying port ${port + 1}...`);
        startServer(port + 1);
      } else {
        console.error('Server error:', err);
        process.exit(1);
      }
    });
};

// Start the server
startServer(PORT);