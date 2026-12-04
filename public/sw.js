// Service worker do EliteSwim.
// Hoje ele só existe para o site poder ser instalado na tela inicial do celular.
// De propósito, NÃO guarda páginas em cache: cada versão publicada aparece na hora.
// Na próxima etapa ele também vai receber as notificações do diário.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
