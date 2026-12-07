import type { Plugin } from 'vite';
import { handleApiRequest } from './apiHandler.js';

export function musicProxyPlugin(): Plugin {
  return {
    name: 'raagya-music-api-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/')) {
          next();
          return;
        }
        void handleApiRequest(req, res).then((handled) => {
          if (!handled) next();
        });
      });
    },
  };
}
