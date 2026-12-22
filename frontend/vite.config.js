import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const escribirEnDatosTxtPlugin = () => ({
  name: 'escribir-en-datos-txt',
  configureServer(server) {
    server.middlewares.use('/__simular-db-txt', (req, res) => {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end('Method Not Allowed');
        return;
      }

      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const { contenido = '' } = JSON.parse(body || '{}');
          const rutaArchivo = path.resolve(server.config.root, 'src/components/Datos.txt');
          fs.appendFileSync(rutaArchivo, `\n${contenido}\n`, 'utf8');
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
    });
  }
});

export default defineConfig({
  plugins: [react(), escribirEnDatosTxtPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      },
      '/archivos': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      }
    }
  }
});