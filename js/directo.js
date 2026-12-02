/* Plantilla EN DIRECTO (solo story): inicio del partido y descanso.
   Foto a sangre con el borde desenfocado y degradado abajo; abajo, el título en cursiva +
   Anton ("inicio PARTIDO" / "descanso PARTIDO"), los escudos y los equipos.
   - Inicio: escudos juntos (como en el resto de carteles) y el pabellón.
   - Descanso: escudos grandes y separados, y debajo el marcador al descanso en Playfair.
   Se rellena con el partido de la semana (el de hoy si se juega hoy) desde la FFCM.
   Todo en px del lienzo de story (2048 x 3641). */

const CX = 1021;
// Cada momento tiene su propia colocación del bloque de abajo.
const STORY = {
  plantilla: Estudio.MARCO_STORY,
  degradado: "abajo",
  liga: { x: 230, y: 164, tam: 190 },
  pabellon: { cx: CX, base: 3300, altoMayus: 44, anchoMax: 1500 },
  inicio: {
    titulo: { cx: CX, baseCursiva: 2300, altoCursiva: 200, baseAnton: 2560, altoAnton: 230, anchoMax: 1500 },
    escudos: {
      cx: { local: CX - 175, visitante: CX + 175 },
      abajo: 3010,
      nuestro: { ancho: 340, alto: 335 },
      rival: { ancho: 298, alto: 316 },
    },
    nombres: { cx: CX, base1: 3135, base2: 3195, altoMayus: 38, anchoMax: 1500 },
  },
  // Descanso: escudos grandes y separados, el resultado debajo y luego los equipos.
  descanso: {
    titulo: { cx: CX, baseCursiva: 1990, altoCursiva: 200, baseAnton: 2250, altoAnton: 230, anchoMax: 1500 },
    escudos: {
      cx: { local: CX - 300, visitante: CX + 300 },
      abajo: 2800,
      nuestro: { ancho: 450, alto: 445 },
      rival: { ancho: 400, alto: 420 },
    },
    marcador: { cx: CX, base: 3105, alto: 230, hueco: 85 },
    nombres: { cx: CX, base1: 3255, base2: 3315, altoMayus: 38, anchoMax: 1500 },
  },
};

const { estado, FUTURA, FUTURA_CONDENSADA, PLAYFAIR, PLAYFAIR_CURSIVA, ANTON } = Estudio;
Object.assign(estado, { formato: "story", momento: "inicio", golesNuestros: "", golesRival: "" });

const TITULOS = { inicio: ["inicio", "PARTIDO"], descanso: ["descanso", "PARTIDO"] };

function pintarTitulo(ctx, t) {
  const [cursiva, fuerte] = TITULOS[estado.momento];
  ctx.textAlign = "center";
  Estudio.textoAjustado(ctx, cursiva, PLAYFAIR_CURSIVA, Lienzo.tamParaAlto(ctx, PLAYFAIR_CURSIVA, "l", t.altoCursiva),
    t.cx - 60, t.baseCursiva, t.anchoMax);
  Estudio.textoAjustado(ctx, fuerte, ANTON, Lienzo.tamParaAlto(ctx, ANTON, "H", t.altoAnton), t.cx, t.baseAnton, t.anchoMax);
}

// Goles en orden local - visitante.
function marcador() {
  return estado.enCasa ? [estado.golesNuestros, estado.golesRival] : [estado.golesRival, estado.golesNuestros];
}

function pintarMarcador(ctx, m) {
  const [gl, gv] = marcador();
  ctx.font = PLAYFAIR(Lienzo.tamParaAlto(ctx, PLAYFAIR, "0", m.alto));
  ctx.textAlign = "center";
  ctx.fillText("–", m.cx, m.base);
  ctx.textAlign = "right";
  ctx.fillText(String(gl || 0), m.cx - m.hueco, m.base);
  ctx.textAlign = "left";
  ctx.fillText(String(gv || 0), m.cx + m.hueco, m.base);
}

// Local arriba y "VS visitante" abajo, centrados; el nuestro en negrita.
function pintarNombres(ctx, n) {
  const [local, visitante] = Estudio.equiposEnOrden();
  const tam = Lienzo.tamParaAlto(ctx, FUTURA(700), "H", n.altoMayus);
  ctx.textAlign = "center";
  Estudio.textoAjustado(ctx, local.texto, FUTURA(local.peso), tam, n.cx, n.base1, n.anchoMax);
  if (visitante.texto) {
    Estudio.textoAjustado(ctx, "VS " + visitante.texto, FUTURA(visitante.peso), tam, n.cx, n.base2, n.anchoMax);
  }
}

document.querySelectorAll('input[name="momento"]').forEach((el) => {
  el.checked = el.value === estado.momento;
  el.addEventListener("change", () => {
    estado.momento = el.value;
    document.querySelector(".solo-descanso").hidden = estado.momento !== "descanso";
    Estudio.refrescar();
  });
});
Estudio.enlazar("goles-nuestros", "golesNuestros");
Estudio.enlazar("goles-rival", "golesRival");

Estudio.iniciar({
  nombre: "directo",
  disenos: { post: STORY, story: STORY },
  sufijoArchivo: () => `${estado.momento}-${estado.rival}`,
  pintarTextos(ctx, D) {
    const M = D[estado.momento];
    pintarTitulo(ctx, M.titulo);
    Estudio.pintarEscudos(ctx, M.escudos);
    if (M.marcador) pintarMarcador(ctx, M.marcador);
    pintarNombres(ctx, M.nombres);
    if (estado.momento === "inicio" && estado.pabellon.trim()) {
      const p = D.pabellon;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.9;
      Estudio.textoAjustado(ctx, estado.pabellon.trim().toUpperCase(), FUTURA_CONDENSADA,
        Lienzo.tamParaAlto(ctx, FUTURA_CONDENSADA, "H", p.altoMayus), p.cx, p.base, p.anchoMax);
      ctx.globalAlpha = 1;
    }
  },
});

Textos.iniciar(() => {
  const [local, visitante] = Textos.equipos();
  if (estado.momento === "inicio") {
    return Textos.unir(
      ["{c:inicio} {f:PARTIDO} ⏱️"],
      [`🆚 ${local} vs ${visitante}`, estado.pabellon.trim() && `📍 ${Textos.capitalizar(estado.pabellon)}`],
      ["¡Empieza el partido! Vamos Torrenueva 💛💚"],
    );
  }
  const [gl, gv] = marcador();
  return Textos.unir(
    ["{c:descanso} {f:PARTIDO} ⏸️"],
    [`${local} {f:${gl || 0} - ${gv || 0}} ${visitante}`],
    ["¡A por la segunda parte! 💛💚"],
  );
});

// El partido de la semana: el de hoy si se juega hoy o, si no, el próximo.
Ffcm.iniciar((d) => {
  if (!d.proxima) Ffcm.falta(d);
  const p = Ffcm.nuestroPartido(d.proxima);
  if (!p) return `Jornada ${d.proxima.n}: esta jornada descansamos`;
  Estudio.ponerPartido(p);
  const cuando = Textos.fechaTexto(p.fecha) + (p.hora ? ` a las ${p.hora}` : "");
  return `Jornada ${d.proxima.n}: ${p.enCasa ? "en casa" : "fuera"} contra ${p.rival}, ${cuando}`;
});
