# 🟦 Estilo: Editorial — Recuadro Azul

Se usa cuando el pedido diga «estilo editorial», «recuadro azul» o `styles/editorial-recuadro-azul.md`.

## 📐 Formato
- 1080×1920 a 60 fps. Texto con margen lateral ≥ 80 px.

## 🌅 Fondo: degradado vertical con horizonte
Violeta (arriba) → magenta (centro) → dorado (horizonte, ≈ 70 % de la altura).

| Uso | Color inicial (ajustable) |
|---|---|
| Violeta, borde superior | `#2a1458` |
| Magenta, centro | `#b1267a` |
| Dorado, horizonte | `#f2b441` |

## 🏔️ Profundidad: 3 capas de paralaje 2.5D
| Capa | Contenido | Factor de movimiento |
|---|---|---|
| Lejana | cielo, sol, nubes, siluetas suaves (baja saturación, algo de desenfoque) | 0,3 |
| Media | el objeto que se explica | 0,6 |
| Cercana | siluetas oscuras o elementos de encuadre | 1,0 |

El mismo desplazamiento de cámara multiplicado por el factor de cada capa.

## 💬 Subtítulos (zona superior-media)
- Banda y ≈ 420–760 (no tapar el objeto de la capa media ni la interfaz de arriba).
- Bloques de **3 a 5 palabras**, centrados.
- Palabra **inactiva**: blanco al **55 %** de opacidad.
- Palabra **activa**: blanco al 100 % dentro de un recuadro:
  - relleno `#2f55e0`
  - borde `#c7d7ff` de **2 px**
  - **4 nodos circulares**, uno en cada esquina (≈ 12 px de diámetro, centrados sobre la esquina, color `#c7d7ff`)
- El recuadro entra y cambia de palabra con `spring(...)`.
- Tiempos por palabra: `src/data/timestamps.json` (`[{word,start,end}]`) si hay voz. Sin voz: ≈ 2,3 palabras por segundo.

## 🎢 Movimiento
- **Solo** `spring(...)` y `Easing.bezier(...)`, siempre con `extrapolateLeft/Right: "clamp"`.
- Nada lineal. En este estilo tampoco se usan los atajos `prog` / `easeOut` de `src/viral/comun.tsx` (no son `spring` ni `bezier`).
- Reloj: `useReloj()` dentro del motor viral.

```ts
const x = interpolate(f, [0, 30], [60, 0], {
  easing: Easing.bezier(0.16, 1, 0.3, 1),
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
});
```

## ✅ Verificación obligatoria: 3 fotogramas con ffmpeg
Desde el MP4 renderizado, uno al inicio, uno en la mitad y uno cerca del final:

```bash
ffmpeg -v error -ss 1  -i video.mp4 -frames:v 1 qa-1.png
ffmpeg -v error -ss 15 -i video.mp4 -frames:v 1 qa-2.png
ffmpeg -v error -ss 28 -i video.mp4 -frames:v 1 qa-3.png
```
Mirar los 3: recuadro bien alineado con la palabra activa, 4 nodos visibles, texto legible sobre la parte dorada, nada cortado.
