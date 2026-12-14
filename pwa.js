// Versión instalable: modo sin conexión y botón de instalar.
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
const btn = () => document.getElementById('hInstall');
let deferred = null;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); deferred = e;
  const b = btn(); b.textContent = 'Instalar app'; b.classList.remove('hide');
  b.onclick = async () => { deferred.prompt(); try { await deferred.userChoice; } catch {} deferred = null; b.classList.add('hide'); };
});
addEventListener('appinstalled', () => btn().classList.add('hide'));
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone) {
  addEventListener('DOMContentLoaded', () => {
    const b = btn(); b.textContent = 'Instalar app'; b.classList.remove('hide');
    b.onclick = () => { const t = document.getElementById('toast'); t.textContent = 'En Safari pulsa el botón Compartir y luego «Añadir a pantalla de inicio».'; t.classList.remove('hide'); setTimeout(() => t.classList.add('hide'), 7000); };
  });
}
