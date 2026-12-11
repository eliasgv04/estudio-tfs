/* Estadísticas del sénior: partidos (convocatorias) y goles de cada jugador.
   - data/estadisticas-senior.json: totales históricos de cada jugador a una fecha ("hasta").
   - data/actas-senior.json: convocados y goleadores de cada partido, que lee cada mañana
     la Action de la FFCM (herramientas/actas.mjs).
   Histórico = totales + partidos de las actas posteriores a "hasta". Temporada = solo las
   actas. Solo se suman jornadas seguidas: si falta el acta de una jornada ya jugada, se
   para ahí hasta que llegue. */

const estado = { periodo: "total", orden: "goles" };
let datos = null;

const fechaCorta = (iso) => {
  const [a, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}`;
};

// "VIVAR MARTIN, ADRIAN" -> "Adrian Vivar"
function nombreFfcm(n) {
  const [apellidos, nombre = ""] = n.split(",").map((s) => s.trim());
  const cap = (s) => s.toLowerCase().replace(/(^|\s)\p{L}/gu, (l) => l.toUpperCase());
  return cap(`${nombre} ${apellidos.split(" ")[0]}`.trim());
}

// Nombre y escudo del rival, de data/rivales.json (como en las plantillas).
const sinTildes = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
function rival(nombre) {
  const n = sinTildes(nombre);
  const r = datos.rivales
    .filter((r) => r.categoria === "senior" && r.clave && n.includes(r.clave))
    .sort((a, b) => b.clave.length - a.clave.length)[0];
  return r || { nombre, escudo: "" };
}

function partidosSeguidos(actas) {
  const lista = [];
  for (let n = 1; actas.partidos[n]; n++) {
    if (!actas.partidos[n].descanso) lista.push(actas.partidos[n]);
  }
  return lista;
}

function calcular() {
  const { base, actas } = datos;
  const partidos = partidosSeguidos(actas);
  const porId = new Map();
  const jugadores = base.jugadores.map((j) => {
    const fila = { nombre: j.nombre, total: { partidos: j.partidos, goles: j.goles }, temporada: { partidos: 0, goles: 0 } };
    for (const id of j.ffcm) porId.set(id, fila);
    return fila;
  });
  for (const p of partidos) {
    const nuevo = p.fecha > base.hasta;
    for (const c of p.convocados) {
      let fila = porId.get(c.id);
      if (!fila) {
        // Debutante que aún no está en la lista: aparece solo, con el nombre de la FFCM.
        fila = { nombre: nombreFfcm(c.nombre), total: { partidos: 0, goles: 0 }, temporada: { partidos: 0, goles: 0 }, nuevo: true };
        porId.set(c.id, fila);
        jugadores.push(fila);
      }
      fila.temporada.partidos++;
      if (nuevo || fila.nuevo) fila.total.partidos++;
    }
    for (const g of p.goles) {
      const fila = porId.get(g.id);
      if (!fila) continue;
      fila.temporada.goles++;
      if (nuevo || fila.nuevo) fila.total.goles++;
    }
  }
  return { jugadores, partidos, porId };
}

function pintar() {
  const { jugadores, partidos, porId } = calcular();
  const ultimo = partidos.at(-1);
  document.getElementById("al-dia").textContent = ultimo
    ? `Al día hasta la jornada ${ultimo.jornada} (${fechaCorta(ultimo.fecha)}). Se suma solo cada mañana con las actas de la FFCM.`
    : "Aún no hay actas.";

  const k = estado.periodo;
  const otro = estado.orden === "goles" ? "partidos" : "goles";
  const filas = jugadores
    .filter((j) => k === "total" || j.temporada.partidos)
    .sort((a, b) => b[k][estado.orden] - a[k][estado.orden] || b[k][otro] - a[k][otro] || a.nombre.localeCompare(b.nombre));
  document.getElementById("filas").innerHTML = filas
    .map(
      (j, i) => `<tr>
        <td class="pos">${i + 1}</td>
        <td>${j.nombre}${j.nuevo ? ' <span class="etiqueta">nuevo</span>' : ""}</td>
        <td class="num${estado.orden === "partidos" ? " activo" : ""}">${j[k].partidos}</td>
        <td class="num${estado.orden === "goles" ? " activo" : ""}">${j[k].goles}</td>
      </tr>`,
    )
    .join("");
  document.querySelectorAll("[data-orden]").forEach((b) => b.classList.toggle("activo", b.dataset.orden === estado.orden));

  // Partidos, del más reciente al primero, con resultado y goleadores.
  document.getElementById("partidos").innerHTML = partidos
    .slice()
    .reverse()
    .map((p) => {
      const enCasa = /TORRENUEVA/i.test(p.local);
      const r = rival(enCasa ? p.visitante : p.local);
      const porJugador = new Map();
      for (const g of p.goles) porJugador.set(g.id, [...(porJugador.get(g.id) || []), g]);
      const goleadores = [...porJugador]
        .map(([id, gs]) => `${porId.get(id)?.nombre ?? nombreFfcm(gs[0].nombre)}${gs.length > 1 ? ` ×${gs.length}` : ""}`)
        .join(", ");
      const res = p.golesFavor > p.golesContra ? "victoria" : p.golesFavor < p.golesContra ? "derrota" : "empate";
      return `<li>
        <div class="cabeza">
          <span class="jornada">J${p.jornada} · ${fechaCorta(p.fecha)}</span>
          <span class="rival">${r.escudo ? `<img src="${r.escudo}" alt="">` : ""}${enCasa ? "vs" : "en"} ${r.nombre}</span>
          <span class="marcador ${res}">${p.golesFavor}–${p.golesContra}</span>
        </div>
        <p>⚽ ${goleadores || "sin goles"}</p>
        <p class="suave">${p.convocados.length} convocados</p>
      </li>`;
    })
    .join("");
}

document.querySelectorAll('input[name="periodo"]').forEach((r) =>
  r.addEventListener("change", () => {
    estado.periodo = r.value;
    pintar();
  }),
);
document.querySelectorAll("[data-orden]").forEach((b) =>
  b.addEventListener("click", () => {
    estado.orden = b.dataset.orden;
    pintar();
  }),
);

(async () => {
  const leer = (f) => fetch(`data/${f}?v=${Date.now()}`).then((r) => r.json());
  try {
    const [base, actas, rivales] = await Promise.all([
      leer("estadisticas-senior.json"),
      leer("actas-senior.json"),
      leer("rivales.json").catch(() => []),
    ]);
    datos = { base, actas, rivales };
    pintar();
  } catch (e) {
    document.getElementById("al-dia").textContent = `No se pudieron cargar los datos (${e.message}).`;
  }
})();
