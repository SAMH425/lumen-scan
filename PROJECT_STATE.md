# Lumen Scan — estado
- Versión: 1.2 (versionCode 3). CI (.github/workflows/release.yml) publica APK + IPA en Releases al subir versionCode.
- App: web en app/src/main/assets/www (js/ por módulos) + shell Android (MainActivity.java) + shell iOS (ios/, WKWebView + servidor localhost).
- Hecho: cámara con detección multi-estrategia y captura continua, recorte, filtros, PDF/JPG/TXT, OCR local (tesseract spa+eng), Document AI local, carpetas/etiquetas/favoritos, carnet, ajustes, auto-actualización Android.
- Pendiente (prompt maestro): editor PDF (unir, dividir, firmas, texto, dibujo, contraseña, importar PDF), tablas→CSV, restauración documental, arrastrar para reordenar, IA externa con consentimiento.
- Firma: lumen.keystore (no cambiar o las actualizaciones fallan).
