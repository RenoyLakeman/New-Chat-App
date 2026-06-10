import express from "express";
import http from "http";
import { Server } from "socket.io";
import path from "path";
import { createServer as createViteServer } from "vite";

interface PollOption {
  id: string;
  text: string;
  votes: string[]; // List of user handles who have voted
}

interface PollData {
  question: string;
  options: PollOption[];
}

interface Message {
  id: string;
  room: string;
  sender: string;
  content: string;
  timestamp: number;
  type: "text" | "poll" | "system";
  poll?: PollData;
}

interface WhiteboardLine {
  id: string;
  brushColor: string;
  brushRadius: number;
  points: number[]; // Flat array [x1, y1, x2, y2, ...]
}

interface ConnectedUser {
  socketId: string;
  username: string;
  room: string;
  connectedAt: number;
}

// Global In-Memory state for real-time collaboration
const messagesState: { [room: string]: Message[] } = {
  general: [
    {
      id: "init_1",
      room: "general",
      sender: "System",
      content: "Welcome to the real-time general presentation channel! Ask questions, start a collaborative poll, or draw on the group whiteboard.",
      timestamp: Date.now() - 3600000,
      type: "system",
    }
  ]
};

const whiteboardState: { [room: string]: WhiteboardLine[] } = {};
const activeSockets: { [socketId: string]: ConnectedUser } = {};

// Helpers for presence management
function addPresence(socketId: string, username: string, room: string) {
  activeSockets[socketId] = {
    socketId,
    username,
    room,
    connectedAt: Date.now(),
  };
}

function removePresence(socketId: string) {
  delete activeSockets[socketId];
}

function getActiveUsersInRoom(room: string): { username: string; connectedAt: number }[] {
  return Object.values(activeSockets)
    .filter((user) => user.room === room)
    .map((user) => ({ username: user.username, connectedAt: user.connectedAt }));
}

async function startServer() {
  const app = express();

  const server = http.createServer(app);
  
  // Attach Socket.io with open CORS for cross-device classroom/presentation testing
  const io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  const PORT = 3000;

  // Function to safely dispatch system notifications
  function sendSystemMessage(room: string, content: string) {
    const msg: Message = {
      id: "sys_" + Math.random().toString(36).substring(2, 9),
      room,
      sender: "System",
      content,
      timestamp: Date.now(),
      type: "system",
    };
    if (!messagesState[room]) messagesState[room] = [];
    messagesState[room].push(msg);
    if (messagesState[room].length > 100) {
      messagesState[room].shift();
    }
    io.to(room).emit("receive-message", msg);
  }

  // API Health Indicator
  app.get("/api/health", (req, res) => {
    res.json({
      status: "online",
      activeRooms: Object.keys(messagesState),
      totalConnectedUsers: Object.keys(activeSockets).length,
      timestamp: new Date().toISOString(),
    });
  });

  // Socket.io Realtime Controller
  io.on("connection", (socket) => {
    let currentUsername = "";
    let currentRoom = "";

    // Join room endpoint
    socket.on("join-room", ({ username, room }) => {
      // Disconnect former room first if any
      if (currentRoom) {
        socket.leave(currentRoom);
        removePresence(socket.id);
        socket.to(currentRoom).emit("presence-update", getActiveUsersInRoom(currentRoom));
      }

      currentUsername = username || "Anonymous";
      currentRoom = room || "general";

      socket.join(currentRoom);
      addPresence(socket.id, currentUsername, currentRoom);

      // Initialize histories in state if empty
      if (!messagesState[currentRoom]) {
        messagesState[currentRoom] = [];
      }
      if (!whiteboardState[currentRoom]) {
        whiteboardState[currentRoom] = [];
      }

      // Synchronize initial state to the newly connected user
      socket.emit("room-data", {
        messages: messagesState[currentRoom],
        drawings: whiteboardState[currentRoom],
        activeUsers: getActiveUsersInRoom(currentRoom),
      });

      // Announce the user's presence to other peers in room
      io.to(currentRoom).emit("presence-update", getActiveUsersInRoom(currentRoom));
      sendSystemMessage(currentRoom, `${currentUsername} joined the channel`);
    });

    // Chat Message Dispatcher
    socket.on("send-message", ({ content, type, poll }) => {
      if (!currentRoom) return;

      const msg: Message = {
        id: "msg_" + Math.random().toString(36).substring(2, 9),
        room: currentRoom,
        sender: currentUsername || "Anonymous",
        content: content || "",
        timestamp: Date.now(),
        type: type || "text",
        poll: poll || undefined,
      };

      if (!messagesState[currentRoom]) {
        messagesState[currentRoom] = [];
      }
      messagesState[currentRoom].push(msg);

      // Enforce rolling history threshold (100 messages) per room
      if (messagesState[currentRoom].length > 100) {
        messagesState[currentRoom].shift();
      }

      io.to(currentRoom).emit("receive-message", msg);
    });

    // Poll Vote Aggregator
    socket.on("poll-vote", ({ messageId, optionId }) => {
      if (!currentRoom || !currentUsername) return;

      const history = messagesState[currentRoom] || [];
      const msg = history.find((m) => m.id === messageId);

      if (msg && msg.type === "poll" && msg.poll) {
        // Enforce singe vote constraint of each handle
        msg.poll.options.forEach((opt) => {
          opt.votes = opt.votes.filter((user) => user !== currentUsername);
        });

        const selectedOption = msg.poll.options.find((opt) => opt.id === optionId);
        if (selectedOption) {
          selectedOption.votes.push(currentUsername);
        }

        io.to(currentRoom).emit("message-updated", msg);
      }
    });

    // Typing activity indicator
    socket.on("typing", (isTyping) => {
      if (!currentRoom) return;
      socket.to(currentRoom).emit("user-typing", {
        username: currentUsername,
        isTyping,
      });
    });

    // Collaborative Visual Sketchpad Streamer
    socket.on("draw-stroke", (line: WhiteboardLine) => {
      if (!currentRoom) return;
      if (!whiteboardState[currentRoom]) {
        whiteboardState[currentRoom] = [];
      }
      whiteboardState[currentRoom].push(line);

      // Keep past 150 strokes to avoid bloated network handshakes
      if (whiteboardState[currentRoom].length > 150) {
        whiteboardState[currentRoom].shift();
      }

      socket.to(currentRoom).emit("draw-stroke-received", line);
    });

    // Reset whiteboard
    socket.on("clear-canvas", () => {
      if (!currentRoom) return;
      whiteboardState[currentRoom] = [];
      io.to(currentRoom).emit("canvas-cleared");
    });

    // Disconnection & Cleanup
    socket.on("disconnect", () => {
      if (currentRoom) {
        const usernameLabel = currentUsername || "An active member";
        removePresence(socket.id);
        io.to(currentRoom).emit("presence-update", getActiveUsersInRoom(currentRoom));
        sendSystemMessage(currentRoom, `${usernameLabel} disconnected`);
      }
    });
  });

  // Mount Vite asset handling middleware in development, serve compiled static HTML in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`[REALTIME APP] WebSocket and HTTP servers running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Critical server startup failure:", err);
});
