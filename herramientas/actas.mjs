/* Lee de la FFCM las actas de los partidos ya jugados del sénior: convocados (titulares y
   suplentes) y goleadores. Lo guarda en data/actas-senior.json, que usa
   la página de estadísticas de la app (estadisticas.html) para ir sumando partidos y goles.

   Solo se piden las actas que aún no están guardadas, así que normalmente son una o dos
   consultas por semana. Del acta solo se leen nombres y códigos de jugador, que la FFCM
   publica en claro; el marcador (que camufla a propósito) no se toca: los goles de cada
   jugador salen de la lista de goleadores.

   Uso: node herramientas/actas.mjs */

import { readFile, writeFile } from "node:fs/promises";

const BASE = "https://www.ffcm.es/pnfg";
const GRUPO = { temporada: 22, competicion: 22916226, grupo: 23193707 };
const ARCHIVO = "data/actas-senior.json";
const NUESTRO = /TORRENUEVA/i;

// ---- Conexión (igual que herramientas/ffcm.mjs) ----
const cookies = new Map();
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function pedir(url) {
  for (let i = 0; i < 8; i++) {
    const r = await fetch(url, {
      redirect: "manual",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; EstudioTorrenueva/1.0)",
        Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join("; "),
      },
    });
    for (const c of r.headers.getSetCookie()) {
      const [k, ...v] = c.split(";")[0].split("=");
      cookies.set(k, v.join("="));
    }
    const destino = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && destino) {
      url = new URL(destino, url).href;
      continue;
    }
    return r;
  }
  throw new Error(`Demasiadas redirecciones en ${url}`);
}

async function iniciarSesion() {
  cookies.clear();
  await pedir(`${BASE}/NLogin`);
  await pedir(`${BASE}/NLogin?NSess=1`);
}

// Como en ffcm.mjs: si la FFCM da una página vacía, se reintenta con una sesión nueva.
async function pagina(ruta) {
  const url = `${BASE}/NPcd/${ruta}`;
  for (const espera of [0, 3000, 10000, 30000]) {
    if (espera) {
      console.warn(`  respuesta vacía: sesión nueva y reintento en ${espera / 1000} s`);
      await esperar(espera);
      await iniciarSesion();
    }
    await esperar(1500);
    let r = await pedir(url);
    if (!r.url.includes("/NPcd/")) r = await pedir(url);
    if (!r.ok) throw new Error(`La FFCM respondió ${r.status} en ${ruta.split("?")[0]}`);
    // Las jornadas vienen en ISO-8859-15 y las actas en UTF-8: se mira la cabecera.
    const juego = /charset=([\w-]+)/i.exec(r.headers.get("content-type") || "")?.[1] || "iso-8859-15";
    const html = new TextDecoder(juego).decode(await r.arrayBuffer());
    if (html.length > 1000) return html;
  }
  throw new Error(`La FFCM devuelve páginas vacías (${ruta.split("?")[0]})`);
}

// ---- Lectura ----
const ENTIDADES = { "&nbsp;": " ", "&amp;": "&", "&quot;": '"', "&#39;": "'" };
const limpiar = (s) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTIDADES[e] ?? " ")
    .replace(/\s+/g, " ")
    .trim();

// Código del acta de nuestro partido en la página de la jornada (null si descansamos).
function actaDeJornada(html) {
  for (const bloque of html.split('<td width="40%" align=left class=td_widget')) {
    if (NUESTRO.test(bloque)) return /CodActa=(\d+)/.exec(bloque)?.[1] ?? null;
  }
  return null;
}

function leerJugadores(trozo) {
  const jugadores = [];
  const fila = /jugador=(\d+)&[\s\S]*?<td[^>]*>\s*(\d*)\s*<\/td>[\s\S]*?<td class=font_responsive[^>]*>([^<]+)<\/td>/g;
  for (const m of trozo.matchAll(fila)) {
    jugadores.push({ id: m[1], dorsal: m[2], nombre: limpiar(m[3]) });
  }
  return jugadores;
}

function leerActa(html) {
  const cabecera = /Jornada\s*(\d+)[\s\S]*?(\d{2})-(\d{2})-(\d{4})\s*(\d{1,2}:\d{2})?/.exec(limpiar(html));
  const acta = {
    fecha: cabecera ? `${cabecera[4]}-${cabecera[3]}-${cabecera[2]}` : null,
    hora: cabecera?.[5] || "",
    equipos: [],
    goles: [],
  };

  // Un bloque por equipo: nombre, titulares, suplentes (hasta "Cuerpo Técnico").
  const bloques = html.split('<div class=number style="font-size: 20px;line-height: 30px;">').slice(1);
  for (const b of bloques) {
    const nombre = limpiar(b.slice(0, b.indexOf("</div>")));
    if (!b.includes("Titulares")) continue;
    const fin = b.indexOf("Cuerpo T");
    const cuerpo = fin > 0 ? b.slice(0, fin) : b;
    const [titulares, suplentes = ""] = cuerpo.split("<strong>Suplentes</strong>");
    acta.equipos.push({
      nombre,
      titulares: leerJugadores(titulares),
      suplentes: leerJugadores(suplentes),
    });
  }

  // Goles: tipo (texto del icono), minuto y goleador.
  const ini = html.indexOf(">Goles</div>");
  if (ini > 0) {
    const zona = html.slice(ini, html.indexOf("G. Propia Puerta", ini));
    for (const fila of zona.split("<tr>").slice(1)) {
      const tipo = /title="([^"]+)"/.exec(fila)?.[1] || "";
      const m = /\((\d+)'\)<\/span>([^<]+)</.exec(fila);
      if (m) acta.goles.push({ minuto: Number(m[1]), nombre: limpiar(m[2]), tipo });
    }
  }
  return acta;
}

// Nuestro resumen del acta: convocados y goles de cada uno. Un gol en propia puerta cuenta
// para el otro equipo y no se apunta a nadie.
function resumir(n, codigo, acta) {
  const nuestro = acta.equipos.find((e) => NUESTRO.test(e.nombre));
  const rival = acta.equipos.find((e) => e !== nuestro);
  if (!nuestro || !rival) return null;
  const convocados = [
    ...nuestro.titulares.map((j) => ({ ...j, titular: true })),
    ...nuestro.suplentes.map((j) => ({ ...j, titular: false })),
  ];
  if (!convocados.length) return null; // acta aún sin cerrar
  const porNombre = new Map(convocados.map((j) => [j.nombre, j]));
  const deRival = new Set([...rival.titulares, ...rival.suplentes].map((j) => j.nombre));
  const goles = [];
  let golesFavor = 0;
  let golesContra = 0;
  let sinAsignar = 0;
  for (const g of acta.goles) {
    const propia = /propia/i.test(g.tipo);
    const nuestroJugador = porNombre.get(g.nombre);
    if (nuestroJugador && !propia) {
      golesFavor++;
      goles.push({ id: nuestroJugador.id, nombre: g.nombre, minuto: g.minuto, penalti: /penalti/i.test(g.tipo) });
    } else if (deRival.has(g.nombre) && propia) golesFavor++;
    else if (deRival.has(g.nombre) || (nuestroJugador && propia)) golesContra++;
    else sinAsignar++;
  }
  return {
    jornada: n,
    acta: codigo,
    fecha: acta.fecha,
    hora: acta.hora,
    local: acta.equipos[0].nombre,
    visitante: acta.equipos[1].nombre,
    golesFavor,
    golesContra,
    ...(sinAsignar ? { golesSinAsignar: sinAsignar } : {}),
    convocados,
    goles,
  };
}

// ---- Principal ----
const ffcm = JSON.parse(await readFile("data/ffcm-senior.json", "utf8"));
let guardado = { partidos: {} };
try {
  guardado = JSON.parse(await readFile(ARCHIVO, "utf8"));
} catch {}

// Jornadas cuyo sábado ya pasó hace más de un día (por si se juega en domingo).
const hoy = new Date().toISOString().slice(0, 10);
const limite = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
const pendientes = ffcm.jornadas.filter((j) => j.fecha <= limite && !guardado.partidos[j.n]);
console.log(`actas: ${pendientes.length ? "pendientes las jornadas " + pendientes.map((j) => j.n) : "nada nuevo"}`);

if (pendientes.length) await iniciarSesion();
let cambios = 0;
for (const j of pendientes) {
  try {
    const codigo = actaDeJornada(
      await pagina(`NFG_CmpJornada?cod_primaria=1000120&CodCompeticion=${GRUPO.competicion}&CodGrupo=${GRUPO.grupo}&CodTemporada=${GRUPO.temporada}&CodJornada=${j.n}`),
    );
    if (!codigo) {
      guardado.partidos[j.n] = { jornada: j.n, descanso: true };
      console.log(`  jornada ${j.n}: descansamos`);
      cambios++;
      continue;
    }
    const resumen = resumir(j.n, codigo, leerActa(await pagina(`NFG_CmpPartido?cod_primaria=1000120&CodActa=${codigo}&cod_acta=${codigo}`)));
    if (!resumen) {
      console.log(`  jornada ${j.n}: el acta aún no tiene convocados, se mira otro día`);
      continue;
    }
    // El partido aún no se ha jugado (aplazado): se mira otro día.
    if (resumen.fecha && resumen.fecha >= hoy) {
      console.log(`  jornada ${j.n}: el partido es el ${resumen.fecha}, se mira otro día`);
      continue;
    }
    guardado.partidos[j.n] = resumen;
    cambios++;
    const goleadores = Object.entries(Object.groupBy(resumen.goles, (g) => g.nombre))
      .map(([n, gs]) => `${n} ${gs.length}`)
      .join(", ");
    console.log(`  jornada ${j.n} (${resumen.fecha}): ${resumen.convocados.length} convocados, ${resumen.golesFavor}-${resumen.golesContra} · ${goleadores || "sin goles"}`);
  } catch (e) {
    console.error(`  jornada ${j.n}: ${e.message}`);
    process.exitCode = 1;
    break; // si la FFCM corta, mejor seguir mañana
  }
}

if (cambios) {
  guardado.actualizado = new Date().toISOString();
  await writeFile(ARCHIVO, JSON.stringify(guardado, null, 1) + "\n");
}
