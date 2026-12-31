#!/usr/bin/env node
/**
 * Prepara la carpeta de borrador de una fecha (drafts/AAAA-MM-DD/) y dice qué falta. No publica nada.
 *   npm run borrador              → hoy (hora de Colombia)
 *   npm run borrador -- 2027-01-05
 */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
const fecha = (process.argv[2] || "").trim() || hoy;

if (!/^\d{4}-\d{2}-\d{2}(-\d+)?$/.test(fecha)) {
  console.error(`Fecha no válida: «${fecha}». Usa AAAA-MM-DD (o AAAA-MM-DD-2).`);
  process.exit(1);
}

const dir = join(RAIZ, "drafts", fecha);
const plantilla = join(RAIZ, "drafts", "_plantilla");
mkdirSync(dir, { recursive: true });

const lineas = [`## Borrador ${fecha}`, ""];
let pendientes = 0;
for (const nombre of ["guion.md", "caption.txt", "video-final.mp4"]) {
  const ruta = join(dir, nombre);
  const base = join(plantilla, nombre);
  if (!existsSync(ruta) && existsSync(base)) copyFileSync(base, ruta);
  let estado = "✅ listo";
  if (!existsSync(ruta)) estado = "⏳ falta";
  else if (existsSync(base) && readFileSync(ruta, "utf8") === readFileSync(base, "utf8")) estado = "⏳ sin completar (es la plantilla)";
  else if (nombre.endsWith(".mp4")) {
    const mb = statSync(ruta).size / 1048576;
    estado = mb > 50 ? `⚠️ pesa ${mb.toFixed(0)} MB (comprimir antes de subirlo)` : `✅ listo (${mb.toFixed(1)} MB)`;
  }
  if (!estado.startsWith("✅")) pendientes++;
  lineas.push(`- ${nombre}: ${estado}`);
}
lineas.push("", pendientes ? `Faltan ${pendientes} cosa(s) antes de revisar.` : "Listo para tu revisión y aprobación.", "No se publica nada automáticamente.");

const informe = lineas.join("\n") + "\n";
console.log(informe);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, informe);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `fecha=${fecha}\n`);
