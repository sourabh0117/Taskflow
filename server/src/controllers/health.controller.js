import mongoose from 'mongoose';

export function getHealth(req, res) {
  const connected = mongoose.connection.readyState === mongoose.ConnectionStates.connected;

  res.status(connected ? 200 : 503).json({
    success: connected,
    status: connected ? 'ok' : 'degraded',
    database: connected ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
