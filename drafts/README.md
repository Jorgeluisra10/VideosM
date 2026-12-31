# 📥 Cola de borradores (nada se publica solo)

Cada video listo para revisar va en su carpeta por fecha (hora de Colombia):

```
drafts/
  AAAA-MM-DD/
    guion.md          guion de narración por escenas
    caption.txt       texto del post + hashtags
    video-final.mp4   1080×1920 a 60 fps
```

Si hay dos videos el mismo día: `AAAA-MM-DD-2`.

## 🔁 Flujo
1. `npm run borrador` (o `npm run borrador -- 2027-01-05`) crea la carpeta desde `drafts/_plantilla/` y dice qué falta.
2. Se completan `guion.md` y `caption.txt`, y se copia el video como `video-final.mp4`.
3. **Tú** lo revisas y apruebas (por ejemplo en el PR).
4. **Tú** lo publicas a mano. No existe ningún paso automático de publicación.

## ⚖️ Peso del video
- GitHub avisa desde 50 MB y rechaza desde 100 MB. Si pasa de 50 MB, comprímelo:
  `ffmpeg -i original.mp4 -c:v libx264 -crf 26 -preset slow -c:a aac -b:a 160k video-final.mp4`
- Cada video guardado agranda el repositorio para siempre; borrar la carpeta no recupera ese espacio.

## ⏰ Automatización
`.github/workflows/autopilot-drafts.yml` corre cada día (≈ 6:17 a. m. Colombia) y a mano. Prepara la carpeta del día,
revisa qué falta y la deja como *artifact* descargable. Además recolecta tendencias de YouTube y sube **solo** el reporte
`referencias/tendencias-AAAA-MM-DD.md`. **No escribe guiones, no renderiza y no publica.**
Solo funciona cuando el archivo ya está en la rama principal (`main`).
