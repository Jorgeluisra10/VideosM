# 👾 Estilo: Pixel Art

Se usa cuando el pedido diga «estilo pixel art», «retro 8-bit» o `styles/pixel-art.md`.

## 📐 Formato
- 1080×1920 a 60 fps. Texto con margen lateral ≥ 80 px.

## 🧱 Píxel limpio
- Imágenes y `<canvas>`: `image-rendering: pixelated`.
- En SVG (no le afecta `image-rendering`): `shapeRendering="crispEdges"` y rectángulos alineados a la rejilla.
- **Todas las posiciones y tamaños en múltiplos de 4 px:**

```ts
const q = (n: number) => Math.round(n / 4) * 4;
```

## 🎞️ Animación a 12 fps (dentro de un video de 60 fps)
```ts
const { f } = useReloj();
const paso = Math.floor(f / 5); // cambia 12 veces por segundo
```
Todo lo que se mueve usa `paso` (no `f`) y después se cuantiza con `q()`.

## 🕹️ HUD retro (arriba)
- Barra fija con marcador, nivel o contador (ej. `NIVEL 1-3`, medidores de bloques).
- Tipografía monoespaciada o dibujada con rectángulos. No bajar de 34 px de alto.

## 🏔️ Paralaje en 3 capas
| Capa | Contenido | Píxeles por paso |
|---|---|---|
| Lejana | cielo y montañas | 4 cada 4 pasos |
| Media | edificios, objetos que se explican | 4 cada 2 pasos |
| Cercana | suelo y personaje | 4 cada paso |

## 🎨 Color
- Paleta corta (6–10 colores), sin degradados suaves (si hace falta, en bandas).
- Marca IMNOBA: `#0f1c46` y `#fdc300`.

## ✅ Verificación
- 3 fotogramas con ffmpeg desde el MP4 y mirarlos ampliados: bordes nítidos, sin medios píxeles.
