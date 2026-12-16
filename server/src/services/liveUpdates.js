const { Server } = require('socket.io');
const allowedOrigins = require('../config/allowedOrigins');
const { loadSession } = require('../middleware/auth');

function attachLiveUpdates(server) {
  const origins = allowedOrigins();
  const io = new Server(server, {
    cors: { origin: origins },
    allowRequest(req, done) {
      const { origin, host } = req.headers;
      const accepted = !origin || origins.includes(origin) ||
        origin === 'https://' + host || origin === 'http://' + host;
      done(null, accepted);
    }
  });

  io.use(async (socket, next) => {
    try {
      const { user, expiresAt } = await loadSession(socket.handshake.auth?.token);
      if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
        return next(new Error('Authentication required'));
      }
      socket.data.userId = user.id;
      socket.data.expiresAt = expiresAt;
      next();
    } catch {
      next(new Error('Authentication required'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('user:' + socket.data.userId);
    let timer;
    const expire = () => {
      const remaining = socket.data.expiresAt - Date.now();
      if (remaining <= 0) return socket.disconnect(true);
      timer = setTimeout(expire, Math.min(remaining, 2_147_483_647));
    };
    socket.once('disconnect', () => clearTimeout(timer));
    expire();
  });

  return {
    publish({ eventId, storyId, notifications }) {
      io.emit('story:changed', { eventId, storyId });
      for (const { id, userId } of notifications) {
        io.to('user:' + userId).emit('notification:created', { id });
      }
    },
    close: () => new Promise((resolve) => void io.close(resolve))
  };
}

module.exports = { attachLiveUpdates };
