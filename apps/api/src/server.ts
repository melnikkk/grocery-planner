import type { Server } from 'node:http';
import type { Express } from 'express';

export interface RunningServer {
  port: number;
  shutdown: (timeoutMs: number) => Promise<{ forced: boolean }>;
}

export const startServer = (
  app: Express,
  port: number,
  host?: string,
  closeStreams: () => void = () => undefined,
): Promise<RunningServer> =>
  new Promise((resolve, reject) => {
    const server: Server = host === undefined ? app.listen(port) : app.listen(port, host);
    let closing = false;
    server.on('request', (req, res) => {
      res.on('finish', () => {
        if (closing) {
          req.socket.end();
        }
      });
    });
    server.once('error', reject);
    server.once('listening', () => {
      const address = server.address();
      if (address === null || typeof address === 'string') {
        reject(new Error('Server did not bind to a TCP port'));
        return;
      }
      resolve({
        port: address.port,
        shutdown: (timeoutMs) =>
          new Promise((done) => {
            const forceTimer = setTimeout(() => {
              server.closeAllConnections();
              done({ forced: true });
            }, timeoutMs);
            closing = true;
            closeStreams();
            server.close(() => {
              clearTimeout(forceTimer);
              done({ forced: false });
            });
            server.closeIdleConnections();
          }),
      });
    });
  });
