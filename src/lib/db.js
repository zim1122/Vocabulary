import mongoose from "mongoose";

let cached = global.__mongooseConn;
if (!cached) {
  cached = global.__mongooseConn = { conn: null, promise: null, triedAt: 0, available: null };
}

/**
 * Attempts to connect to MongoDB if MONGODB_URI is configured.
 * Returns the mongoose connection or null if running in local JSON storage mode.
 */
export async function connectMongoIfConfigured() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    cached.available = false;
    return null;
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  // Avoid repeatedly blocking requests if MongoDB is offline
  const now = Date.now();
  if (cached.available === false && now - cached.triedAt < 30000) {
    return null;
  }

  if (!cached.promise) {
    cached.triedAt = now;
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 2000,
      })
      .then((m) => {
        cached.available = true;
        return m;
      })
      .catch(() => {
        cached.available = false;
        cached.promise = null;
        return null;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export function isMongoConnected() {
  return Boolean(cached.conn && mongoose.connection.readyState === 1);
}
