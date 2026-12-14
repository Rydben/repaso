REPASO: ajedrez con entrenador (versión instalable)
===================================================

Qué es
------
Una app de ajedrez que funciona en el navegador y se instala como app en el móvil o el
ordenador. Funciona sin internet una vez abierta por primera vez.
- Jugar contra 6 bots (de 400 a nivel maestro)
- Jugar con entrenador: comenta y lee en voz alta cada jugada, da pistas y permite deshacer
- Analizar partidas: pega el PGN de chess.com o Lichess
- Historial (por fecha o de mejor a peor) y estadísticas

Cómo publicarla gratis (elige UNA opción)
-----------------------------------------
Opción A: GitHub Pages
  1. Crea un repositorio PÚBLICO en github.com (por ejemplo "repaso").
  2. Sube TODO el contenido de esta carpeta (index.html, js, lib, engine, data, icons, ...).
  3. En el repositorio: Settings > Pages > "Deploy from a branch" > rama main, carpeta / (root) > Save.
  4. En 1 o 2 minutos tendrás el enlace: https://TU-USUARIO.github.io/repaso/

Opción B: Netlify Drop
  1. Entra en https://app.netlify.com/drop y crea una cuenta gratuita.
  2. Arrastra esta carpeta entera a la página. Te da un enlace https://... al momento.

Después, manda ese enlace a tus amigos.

Cómo instalarla
---------------
- Android (Chrome): abre el enlace y pulsa "Instalar app" arriba, o el menú ⋮ > "Instalar aplicación".
- iPhone/iPad (Safari): botón Compartir > "Añadir a pantalla de inicio".
- PC o Mac (Chrome o Edge): icono de instalar en la barra de direcciones, o el botón "Instalar app".

Importante
----------
- La voz del entrenador usa la voz en español del propio dispositivo.
- El chat con IA ("Explícamelo más", preguntar con el micrófono) solo está en la versión de Claude.
- El historial se guarda en cada dispositivo (no se sincroniza entre móvil y ordenador).
- No funciona abriendo index.html con doble clic: tiene que estar publicada en una web (https).

Licencias
---------
- Motor: Stockfish 18 vía stockfish.js, GPLv3 (ver engine/COPYING-stockfish.txt).
  Código fuente: https://github.com/nmrugg/stockfish.js
- Piezas: Cburnett (Wikimedia Commons), CC BY-SA 3.0.
- Nombres de aperturas: lichess-org/chess-openings, CC0.
- Reglas: chess.js (licencia BSD-2).
