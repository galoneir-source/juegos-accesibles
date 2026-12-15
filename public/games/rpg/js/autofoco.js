// Auto-focus del canvas para capturar teclado inmediatamente. Va en un archivo
// aparte porque la CSP de los juegos estáticos no admite <script> en línea.
window.addEventListener('load', () => {
  document.getElementById('gameCanvas').focus();
});
