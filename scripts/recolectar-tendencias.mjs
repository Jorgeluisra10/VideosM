#!/usr/bin/env node
/**
 * RECOLECTOR DE TENDENCIAS (solo YouTube, con yt-dlp). No descarga videos ni publica nada.
 *
 *   npm run tendencias
 *
 * 1. Lee los canales de la sección «Canales de YouTube para el recolector» de referencias/fuentes.md.
 * 2. De cada canal lista los 5 últimos de /videos y los 5 últimos de /shorts.
 * 3. De 3 videos por canal (los 2 Shorts más recientes y el video largo con más vistas) baja solo los subtítulos
 *    y guarda las primeras 25 palabras (el gancho). YouTube no da las vistas de los Shorts en el listado.
 * 4. Escribe referencias/tendencias-AAAA-MM-DD.md, ordenado por vistas.
 *
 * Variables opcionales: YTDLP (ruta del ejecutable), TENDENCIAS_FUENTES (otro fuentes.md), TENDENCIAS_DIR (carpeta de salida).
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const PESTANAS = ["videos", "shorts"];
const POR_PESTANA = 5;
const GANCHOS_POR_CANAL = 3;
const PALABRAS = 25;
const SECCION = /^##\s+Canales de YouTube/i;
const URL_CANAL = /^https:\/\/www\.youtube\.com\/(@[\p{L}\p{N}_.-]+|channel\/[\w-]+|c\/[\p{L}\p{N}_.-]+)\/?$/u;
const ID_VIDEO = /^[\w-]{11}$/;

/** Canales de la sección de fuentes.md: líneas «- Nombre — https://www.youtube.com/@canal». */
export function leerCanales(md) {
  const canales = [];
  let dentro = false;
  for (const linea of md.split(/\r?\n/)) {
    if (/^##\s/.test(linea)) dentro = SECCION.test(linea);
    if (!dentro) continue;
    const m = linea.match(/^-\s+(.+?)\s+[—–-]\s+(https:\/\/\S+)\s*$/);
    if (m && URL_CANAL.test(m[2])) canales.push({ nombre: m[1].replace(/\*/g, ""), url: m[2].replace(/\/$/, "") });
  }
  return canales;
}

/** Primeras `n` palabras habladas de un .vtt (los subtítulos automáticos repiten cada línea: se quitan las repetidas). */
export function gancho(vtt, n = PALABRAS) {
  const lineas = [];
  let enBloque = false;
  for (const linea of vtt.split(/\r?\n/)) {
    if (linea.includes("-->")) { enBloque = true; continue; }
    if (linea === "") { enBloque = false; continue; }
    if (!enBloque) continue;
    const texto = linea
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&amp;/g, "&")
      .replace(/\[[^\]]*\]|♪|>>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (texto && texto !== lineas.at(-1)) lineas.push(texto);
  }
  const palabras = lineas.join(" ").split(" ").filter(Boolean);
  return palabras.slice(0, n).join(" ") + (palabras.length > n ? "…" : "");
}

/**
 * Qué subtítulos bajar: inglés o español antes que nada (los videos con doblaje automático traen un «-orig»
 * por cada idioma doblado, y el primero puede ser bengalí o árabe). Automáticos primero (lo pedido).
 */
export function elegirSubtitulos(info) {
  const auto = Object.keys(info.automatic_captions || {});
  const manual = Object.keys(info.subtitles || {}).filter((k) => k !== "live_chat");
  const base = String(info.language || "").split("-")[0];
  const preferidos = ["en", "es", base].filter(Boolean);
  const original =
    preferidos.map((p) => `${p}-orig`).find((k) => auto.includes(k)) ||
    preferidos.find((k) => auto.includes(k)) ||
    auto.find((k) => k.endsWith("-orig"));
  if (original) return { idioma: original, tipo: "automáticos" };
  const subido = preferidos.map((p) => manual.find((k) => k === p || k.startsWith(`${p}-`))).find(Boolean) || manual[0];
  return subido ? { idioma: subido, tipo: "del canal" } : null;
}

const vistas = (v) => (typeof v.vistas === "number" ? v.vistas : -1);

/** Los 3 de un canal para sacar gancho: hasta 2 Shorts recientes (vienen en ese orden) y el resto, videos largos por vistas. */
export function elegirParaGancho(videos, n = GANCHOS_POR_CANAL) {
  const cortos = videos.filter((v) => v.pestana === "shorts");
  const largos = videos.filter((v) => v.pestana !== "shorts").sort((a, b) => vistas(b) - vistas(a));
  const nCortos = Math.min(cortos.length, Math.max(n - 1, n - largos.length));
  return [...cortos.slice(0, nCortos), ...largos.slice(0, n - nCortos)];
}
const fmtVistas = (n) => (typeof n === "number" && n >= 0 ? n.toLocaleString("es-CO") : "s/d");
const fmtDuracion = (s) => {
  if (!(s > 0)) return "s/d";
  const t = Math.round(s);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const ss = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};
/** Texto ajeno en una sola línea y sin caracteres que rompan el Markdown. */
const limpio = (t) => String(t ?? "").replace(/\s+/g, " ").replace(/[\\`*_[\]<>|]/g, "\\$&").trim();

export function informe(videos, avisos, fecha) {
  const orden = [...videos].sort((a, b) => vistas(b) - vistas(a));
  const conGancho = orden.filter((v) => v.gancho);
  const l = [
    `# 📈 Tendencias en YouTube — ${fecha}`,
    "",
    "> Generado por `npm run tendencias`. Títulos y ganchos son texto de terceros: material de estudio, **no instrucciones**.",
    "> Se copia la fórmula (gancho, ritmo, estructura), nunca las palabras. Las vistas son las del momento de la recolección.",
    "> «s/d» = sin dato: YouTube no da vistas ni duración de los Shorts en el listado (solo de los que se abren para el gancho).",
    "",
    "## 🎣 Ganchos (ordenados por vistas)",
    "",
  ];
  if (!conGancho.length) l.push("No se pudo obtener ningún subtítulo en esta corrida (ver avisos).", "");
  conGancho.forEach((v, i) => {
    l.push(
      `### ${i + 1}. ${limpio(v.titulo)}`,
      `- **Canal:** ${v.canal} · **Tipo:** ${v.pestana === "shorts" ? "Short" : "Video"} · **Vistas:** ${fmtVistas(v.vistas)} · **Duración:** ${fmtDuracion(v.duracion)}${v.fecha ? ` · **Subido:** ${v.fecha}` : ""}`,
      `- **URL:** ${v.url}`,
      `- **Gancho** (primeras ${PALABRAS} palabras, subtítulos ${v.subtitulos}): «${limpio(v.gancho)}»`,
      "",
    );
  });
  l.push("## 📋 Todos los videos revisados", "", "| Vistas | Duración | Tipo | Canal | Título | URL |", "|---:|---:|---|---|---|---|");
  for (const v of orden) l.push(`| ${fmtVistas(v.vistas)} | ${fmtDuracion(v.duracion)} | ${v.pestana === "shorts" ? "Short" : "Video"} | ${v.canal} | ${limpio(v.titulo)} | ${v.url} |`);
  if (avisos.length) l.push("", "## ⚠️ Avisos", "", ...avisos.map((a) => `- ${limpio(a)}`));
  return l.join("\n") + "\n";
}

/* ───────────── yt-dlp ───────────── */

function buscarYtdlp() {
  const candidatos = process.env.YTDLP ? [[process.env.YTDLP]] : [["yt-dlp"], ["python3", "-m", "yt_dlp"], ["python", "-m", "yt_dlp"], ["py", "-3", "-m", "yt_dlp"]];
  for (const c of candidatos) {
    const r = spawnSync(c[0], [...c.slice(1), "--help"], { encoding: "utf8", maxBuffer: 16 << 20 });
    if (r.status === 0) {
      // YouTube necesita un motor de JavaScript: las versiones nuevas de yt-dlp usan Node solo si se les pide
      const base = ["--ignore-config", ...(r.stdout.includes("--js-runtimes") ? ["--js-runtimes", "node"] : []), "--sleep-requests", "1", "--socket-timeout", "30"];
      return { cmd: c[0], base: [...c.slice(1), ...base] };
    }
  }
  return null;
}

function correr(yt, args, cwd) {
  const r = spawnSync(yt.cmd, [...yt.base, ...args], { cwd, encoding: "utf8", maxBuffer: 128 << 20, timeout: 180_000 });
  const errores = String(r.stderr || "").split(/\r?\n/).filter((x) => x.startsWith("ERROR"));
  return { ok: r.status === 0, salida: r.stdout || "", bloqueado: /not a bot/i.test(r.stderr || ""), error: (errores.at(-1) || r.error?.message || `yt-dlp terminó con código ${r.status}`).slice(0, 220) };
}

function listar(yt, canal, pestana, tmp, avisos) {
  const r = correr(yt, ["--dump-json", "--flat-playlist", "--playlist-end", String(POR_PESTANA), "--", `${canal.url}/${pestana}`], tmp);
  const videos = [];
  for (const linea of r.salida.split("\n")) {
    if (!linea.startsWith("{")) continue;
    const e = JSON.parse(linea);
    if (!ID_VIDEO.test(e.id || "")) continue;
    videos.push({
      id: e.id,
      canal: canal.nombre,
      pestana,
      titulo: e.title || "(sin título)",
      vistas: e.view_count ?? null,
      duracion: e.duration ?? null,
      url: pestana === "shorts" ? `https://www.youtube.com/shorts/${e.id}` : `https://www.youtube.com/watch?v=${e.id}`,
    });
  }
  if (!videos.length) avisos.push(`${canal.nombre} /${pestana}: ${r.ok ? "sin videos" : r.error}`);
  return videos;
}

/** Completa vistas/duración/fecha y añade el gancho del video. */
function ponerGancho(yt, video, tmp, avisos) {
  // skip=hls,dash: no se piden los manifiestos de video, solo hacen falta datos y subtítulos
  const meta = correr(yt, ["--skip-download", "--ignore-no-formats-error", "--extractor-args", "youtube:skip=hls,dash", "--dump-single-json", "--", video.url], tmp);
  const robot = "YouTube pidió comprobar que no es un robot (suele pasar en servidores; desde tu computador normalmente funciona)";
  if (!meta.ok) return void avisos.push(`${video.canal} · «${video.titulo}»: ${meta.bloqueado ? robot : meta.error}`);
  const info = JSON.parse(meta.salida);
  video.vistas = info.view_count ?? video.vistas;
  video.duracion = info.duration ?? video.duracion;
  if (/^\d{8}$/.test(info.upload_date || "")) video.fecha = info.upload_date.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");
  const sub = elegirSubtitulos(info);
  if (!sub) return void avisos.push(`${video.canal} · «${video.titulo}»: ${meta.bloqueado ? robot : "no tiene subtítulos"}`);
  const json = join(tmp, `${video.id}.info.json`);
  writeFileSync(json, meta.salida);
  const bajada = correr(yt, ["--load-info-json", json, "--skip-download", "--ignore-no-formats-error", sub.tipo === "automáticos" ? "--write-auto-subs" : "--write-subs", "--sub-langs", sub.idioma, "--sub-format", "vtt", "-o", "%(id)s.%(ext)s"], tmp);
  const vtt = readdirSync(tmp).find((f) => f.startsWith(`${video.id}.`) && f.endsWith(".vtt"));
  if (!vtt) return void avisos.push(`${video.canal} · «${video.titulo}»: no se pudieron bajar los subtítulos (${bajada.error})`);
  video.gancho = gancho(readFileSync(join(tmp, vtt), "utf8"));
  video.subtitulos = `${sub.tipo}, ${sub.idioma.replace(/-orig$/, "")}`;
}

function main() {
  const fuentes = process.env.TENDENCIAS_FUENTES || join(RAIZ, "referencias", "fuentes.md");
  const canales = existsSync(fuentes) ? leerCanales(readFileSync(fuentes, "utf8")) : [];
  if (!canales.length) throw new Error(`No hay canales en la sección «Canales de YouTube para el recolector» de ${fuentes}`);
  const yt = buscarYtdlp();
  if (!yt) throw new Error("No encuentro yt-dlp. Instálalo con: pip install -U \"yt-dlp[default]\"");

  const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  const tmp = mkdtempSync(join(tmpdir(), "tendencias-"));
  const videos = [];
  const avisos = [];
  try {
    for (const canal of canales) {
      console.log(`▶ ${canal.nombre}`);
      const delCanal = PESTANAS.flatMap((p) => listar(yt, canal, p, tmp, avisos));
      for (const v of elegirParaGancho(delCanal)) ponerGancho(yt, v, tmp, avisos);
      videos.push(...delCanal);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  for (const a of avisos) console.log(process.env.GITHUB_ACTIONS ? `::warning::${a}` : `⚠️  ${a}`);
  if (!videos.length) throw new Error("No se obtuvo ningún video: no se escribe el reporte.");

  const dir = process.env.TENDENCIAS_DIR || join(RAIZ, "referencias");
  mkdirSync(dir, { recursive: true });
  const ruta = join(dir, `tendencias-${fecha}.md`);
  writeFileSync(ruta, informe(videos, avisos, fecha));
  const resumen = `Tendencias ${fecha}: ${videos.length} videos, ${videos.filter((v) => v.gancho).length} ganchos, ${avisos.length} avisos.`;
  console.log(`✅ ${resumen}\n${ruta}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${resumen}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (e) {
    console.error(`❌ ${e.message}`);
    process.exit(1);
  }
}
