require("dotenv").config();

const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const Y = require("yjs");
const app = require("./app");
const prisma = require("./config/prisma");
const redis = require("./config/redis");

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*", methods: ["GET", "POST"] } });

const documents = new Map();
const loading = new Map();

const docKey = (projectId, repositoryId, filePath) => `${projectId}:${repositoryId}:${filePath}`;
const redisKey = (projectId, repositoryId, filePath) =>
  `devcollab:yjs:${projectId}:${repositoryId}:${Buffer.from(filePath).toString("base64url")}`;

async function getDocument(projectId, repositoryId, filePath, initialContent = "") {
  const key = docKey(projectId, repositoryId, filePath);
  if (documents.has(key)) return documents.get(key);
  if (loading.has(key)) return loading.get(key);

  const promise = (async () => {
    const doc = new Y.Doc();
    const saved = await redis.get(redisKey(projectId, repositoryId, filePath));

    if (saved) {
      Y.applyUpdate(doc, Buffer.from(saved, "base64"));
    } else {
      if (initialContent) doc.getText("code").insert(0, initialContent);
      await redis.set(
        redisKey(projectId, repositoryId, filePath),
        Buffer.from(Y.encodeStateAsUpdate(doc)).toString("base64")
      );
    }

    documents.set(key, doc);
    return doc;
  })();

  loading.set(key, promise);
  try {
    return await promise;
  } finally {
    loading.delete(key);
  }
}

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));
    socket.userId = jwt.verify(token, process.env.JWT_SECRET).userId;
    next();
  } catch {
    next(new Error("Invalid or expired token"));
  }
});

io.on("connection", socket => {
  socket.on("collab:join", async ({ projectId, repositoryId, filePath, initialContent = "" } = {}) => {
    try {
      if (
        typeof projectId !== "string" ||
        typeof repositoryId !== "string" ||
        typeof filePath !== "string" ||
        !filePath ||
        filePath.length > 500 ||
        filePath.split("/").includes("..") ||
        typeof initialContent !== "string" ||
        initialContent.length > 1000000
      ) return socket.emit("collab:error", "Invalid project or file");

      const project = await prisma.project.findFirst({
        where: {
          id: projectId,
          OR: [
            { ownerId: socket.userId },
            { members: { some: { userId: socket.userId } } }
          ]
        },
        select: { id: true }
      });

      if (!project) return socket.emit("collab:error", "Project access denied");

      const repository = await prisma.repository.findFirst({
        where: { id: repositoryId, projectId }, select: { id: true }
      });
      if (!repository) return socket.emit("collab:error", "Repository not found");

      if (socket.data.room) await socket.leave(socket.data.room);

      const doc = await getDocument(projectId, repositoryId, filePath, initialContent);
      const room = `project:${projectId}:repo:${repositoryId}:file:${Buffer.from(filePath).toString("base64url")}`;

      socket.data.projectId = projectId;
      socket.data.filePath = filePath;
      socket.data.repositoryId = repositoryId;
      socket.data.room = room;

      await socket.join(room);
      socket.emit("collab:sync", Array.from(Y.encodeStateAsUpdate(doc)));
      socket.emit("collab:ready");

      io.to(room).emit("collab:presence", io.sockets.adapter.rooms.get(room)?.size || 0);
    } catch (error) {
      console.error("Collaboration join error:", error.message);
      socket.emit("collab:error", "Could not join collaboration room");
    }
  });

  socket.on("collab:update", async ({ projectId, repositoryId, filePath, update } = {}) => {
    try {
      if (
        projectId !== socket.data.projectId ||
        filePath !== socket.data.filePath ||
        repositoryId !== socket.data.repositoryId ||
        !Array.isArray(update) ||
        update.length > 1000000
      ) return;

      const doc = documents.get(docKey(projectId, repositoryId, filePath));
      if (!doc) return;

      Y.applyUpdate(doc, Uint8Array.from(update));

      const state = Buffer.from(Y.encodeStateAsUpdate(doc)).toString("base64");
      await redis.set(redisKey(projectId, repositoryId, filePath), state);

      socket.to(socket.data.room).emit("collab:update", update);
    } catch (error) {
      console.error("Collaboration update error:", error.message);
    }
  });

  socket.on("collab:leave", async () => {
    const room = socket.data.room;
    if (!room) return;

    await socket.leave(room);
    socket.data.room = null;
    socket.data.projectId = null;
    socket.data.filePath = null;
    socket.data.repositoryId = null;

    io.to(room).emit("collab:presence", io.sockets.adapter.rooms.get(room)?.size || 0);
  });

  socket.on("disconnect", () => {
    const room = socket.data.room;
    if (room) {
      setTimeout(() => {
        io.to(room).emit("collab:presence", io.sockets.adapter.rooms.get(room)?.size || 0);
      }, 100);
    }
  });
});

server.listen(PORT, () => console.log(`DevCollab AI running on port ${PORT}`));
