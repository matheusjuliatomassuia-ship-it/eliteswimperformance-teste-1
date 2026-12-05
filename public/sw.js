// Service worker do Swim Performance.
// 1) Permite instalar o site na tela inicial do celular.
// 2) Recebe o lembrete do diário (Web Push) e mostra a notificação.
// De propósito, NÃO guarda páginas em cache: cada versão publicada aparece na hora.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Chegou um lembrete: { title, body, url } enviado pela função lembrete-diario do Supabase
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Swim Performance', {
      body: data.body || 'Preencha o diário de hoje.',
      icon: 'icon-192.png',
      tag: 'diario', // um lembrete novo substitui o anterior, sem empilhar
      renotify: true,
      data: { url: data.url || './' },
    }),
  );
});

// Tocou na notificação: abre o site (ou traz para a frente se já estiver aberto)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((w) => w.url.startsWith(self.registration.scope));
      if (open) return open.focus();
      return self.clients.openWindow(url);
    })(),
  );
});
