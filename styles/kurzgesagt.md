# 🌌 Estilo: Kurzgesagt (inspiración)

Se usa cuando el pedido diga «estilo Kurzgesagt» o `styles/kurzgesagt.md`.
Es una **inspiración de estilo**: personajes, iconos e ilustraciones se dibujan propios; no se copian los de ningún canal.

## 📐 Formato
- 1080×1920 a 60 fps. Texto con margen lateral ≥ 80 px.

## 🌃 Fondo nocturno
- Degradado vertical `#0f1c46` (arriba) → `#1c1c24` (abajo).

## 🔷 Geometría
- Vectorial (SVG), formas simples y redondeadas, rellenos planos.
- **Sin contornos negros.** El volumen se logra con dos tonos del mismo color (luz y sombra).

## ✨ Luz
- **Halos radiales** (`<radialGradient>`) detrás del protagonista de la escena.
- Acento principal **`#fdc300`**: cifras, lo importante, lo que brilla.

## 🎥 Cámara y ambiente
- **Zoom lento continuo** (≈ 1,00 → 1,08 en cada escena), con `Easing.bezier`.
- **Partículas ambientales** siempre en movimiento (polvo, estrellas, puntos flotantes), con posiciones deterministas (`random()` de Remotion, nunca `Math.random()`).

## 🎢 Movimiento
- Entradas con `spring()`, con 3–6 fotogramas de desfase entre elementos.
- Nada quieto más de 2 s: respiración suave con `Math.sin`.
- Reloj: `useReloj()` dentro del motor viral.

## 🗣️ Narración
- Una idea por escena, comparaciones cotidianas, humor ligero, poco texto en pantalla.

## ✅ Verificación
- 3 fotogramas con ffmpeg desde el MP4 (inicio, mitad, final) y mirarlos.
