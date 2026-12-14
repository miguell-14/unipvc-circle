import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento, o Vite corre na porta 5173 e passa os pedidos da API e do
// Socket.IO ao Express (porta 3000). O browser fala só com um endereço, por
// isso não é preciso CORS. Em produção não há Vite: o Express serve a pasta
// dist/, criada por "npm run build".
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
      '/socket.io': { target: 'http://localhost:3000', ws: true },
    },
  },
});
