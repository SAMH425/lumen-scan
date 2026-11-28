# Lumen Scan — estado
- Versión: 1.6 (versionCode 7). Flujo foto→detectQuadHQ→crop; vivo con IoU de 3 detecciones >0.9 y score>=0.3; se rechazan cuadriláteros con 2+ lados en el borde. Detector v3 en js/detect.js (Hough + contornos, puntuación por soporte de borde orientado, refinamiento por lado). Benchmark: ~/hard + gt.json. Filtros nuevos (flattenRGB + niveles + saturación + nitidez), safe-area iPhone. CI (.github/workflows/release.yml) publica APK + IPA en Releases al subir versionCode.
- App: web en app/src/main/assets/www (js/ por módulos) + shell Android (MainActivity.java) + shell iOS (ios/, WKWebView + servidor localhost).
- Hecho: cámara con detección multi-estrategia y captura continua, recorte, filtros, PDF/JPG/TXT, OCR local (tesseract spa+eng), Document AI local, carpetas/etiquetas/favoritos, carnet, ajustes, auto-actualización Android.
- Hecho 1.3: editor de página (js/annotate.js), importar PDF (pdf.js), unir/dividir/extraer, contraseña, PDF liviano, arrastrar para reordenar.
- Web/PWA: .github/workflows/web.yml publica www en rama gh-pages (activar Pages → gh-pages). sw.js con caché offline.
- Pendiente: tablas→CSV/Excel, restauración documental (documentos antiguos), IA externa con consentimiento, pruebas en dispositivos reales.
- Firma: lumen.keystore (no cambiar o las actualizaciones fallan).
