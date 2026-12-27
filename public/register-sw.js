if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(() => { /* sem service worker a verificacao do canal continua disponivel com rede */ }); }
