/* Plantilla MATCHDAY. Las dos categorías con una sola foto a sangre (borde desenfocado),
   pero cada una con su composición, para que no se confundan:
   - Sénior, como un cartel de partido: "MATCHday" grande arriba a la derecha; abajo los
     escudos separados a los lados y entre ellos la hora en grande con "HOY" en amarillo;
     debajo el pabellón entre dos filetes amarillos. Oscurecido arriba y abajo.
   - Juvenil: abajo y centrado, los escudos juntos, el título "MATCHday" y la hora y el
     pabellón en una línea. */

const AMARILLO = "#f4c51d";
const CX = 1021;

const SENIOR_POST = {
  plantilla: "assets/plantillas/clasificacion.png", // solo líneas y patrocinadores
  degradado: "abajo",
  liga: { x: 240, y: 174, tam: 150 },
  // Oscurecido de arriba (por el título) y de abajo (por el bloque del partido).
  veloArriba: { hasta: 760, opacidad: 0.45 },
  velo: { desde: 1050, hasta: 1892 },
  titulo: { derecha: 1795, y: 190, escala: 0.74 },
  escudos: {
    cx: { local: 520, visitante: 1522 },
    abajo: 1700,
    nuestro: { ancho: 330, alto: 325 },
    rival: { ancho: 290, alto: 307 },
  },
  hoy: { cx: CX, base: 1478, altoMayus: 40 },
  hora: { cx: CX, base: 1690, alto: 180, anchoMax: 560 },
  pabellon: { cx: CX, base: 1812, altoMayus: 34, anchoMax: 1100, filete: { x0: 300, x1: 1742, hueco: 34, grosor: 4 } },
};

// Story: arriba igual; el bloque de abajo baja con la línea de abajo y va más grande.
const BAJA = Estudio.FORMATOS.story.caja.y1 - Estudio.FORMATOS.post.caja.y1;
const SENIOR_STORY = {
  plantilla: Estudio.MARCO_STORY,
  degradado: "abajo",
  liga: { x: 230, y: 164, tam: 190 },
  veloArriba: { hasta: 950, opacidad: 0.45 },
  velo: { desde: 2300, hasta: 3485 },
  titulo: { derecha: 1795, y: 215, escala: 0.86 },
  escudos: {
    cx: { local: 520, visitante: 1522 },
    abajo: 1700 + BAJA - 40,
    nuestro: { ancho: 380, alto: 374 },
    rival: { ancho: 334, alto: 353 },
  },
  hoy: { cx: CX, base: 1478 + BAJA - 90, altoMayus: 50 },
  hora: { cx: CX, base: 1690 + BAJA - 40, alto: 215, anchoMax: 600 },
  pabellon: { cx: CX, base: 1812 + BAJA + 20, altoMayus: 46, anchoMax: 1250, filete: { x0: 300, x1: 1742, hueco: 40, grosor: 5 } },
};

/* ---------- Juvenil: una sola foto ---------- */

// Todo el bloque va centrado y apoyado abajo; en el story baja con la línea de abajo.
const CENTRO_X = 1021;
const JUVENIL_POST = {
  plantilla: "assets/plantillas/clasificacion.png", // solo líneas y patrocinadores
  degradado: "abajo", // escudos, título y hora (el sénior no lleva: la hora tiene su sombra)
  liga: { x: 240, y: 174, tam: 150 },
  // Degradado oscuro desde `desde` (transparente) hasta `hasta` (opacidad del deslizador).
  velo: { desde: 820, hasta: 1350 },
  escudos: {
    cx: { local: CENTRO_X - 118, visitante: CENTRO_X + 118 },
    abajo: 1240,
    nuestro: { ancho: 280, alto: 276 },
    rival: { ancho: 245, alto: 260 },
  },
  // "MATCHday" a escala (la imagen original mide 1563 x 460).
  titulo: { cx: CENTRO_X, y: 1285, escala: 0.85 },
  datos: { cx: CENTRO_X, base: 1792, altoMayus: 38, anchoMax: 1500 },
};

// Story: lo de abajo baja con la línea de abajo del cuadro y lo pequeño va más grande.
const BAJA_ABAJO = Estudio.FORMATOS.story.caja.y1 - Estudio.FORMATOS.post.caja.y1;
const JUVENIL_STORY = {
  plantilla: Estudio.MARCO_STORY,
  degradado: "abajo",
  liga: { x: 230, y: JUVENIL_POST.liga.y - 10, tam: 190 },
  velo: { desde: JUVENIL_POST.velo.desde + BAJA_ABAJO - 250, hasta: JUVENIL_POST.velo.hasta + BAJA_ABAJO },
  escudos: {
    cx: { local: CENTRO_X - 142, visitante: CENTRO_X + 142 },
    abajo: JUVENIL_POST.escudos.abajo + BAJA_ABAJO - 70,
    nuestro: { ancho: 340, alto: 335 },
    rival: { ancho: 298, alto: 316 },
  },
  titulo: { cx: CENTRO_X, y: JUVENIL_POST.titulo.y + BAJA_ABAJO - 40, escala: 0.95 },
  datos: { cx: CENTRO_X, base: JUVENIL_POST.datos.base + BAJA_ABAJO, altoMayus: 52, anchoMax: 1500 },
};

const TITULO = "assets/plantillas/matchday-titulo.png";

const { estado, FUTURA, FUTURA_CONDENSADA_MEDIA, ANTON } = Estudio;
Object.assign(estado, { velo: 0.6 });

let titulo = null;

function pintarDatos(ctx, d) {
  const texto = [Estudio.horaTexto(), estado.pabellon.trim().toUpperCase()].filter(Boolean).join(" ");
  ctx.textAlign = "center";
  const tam = Lienzo.tamParaAlto(ctx, FUTURA_CONDENSADA_MEDIA, "H", d.altoMayus);
  Estudio.textoAjustado(ctx, texto, FUTURA_CONDENSADA_MEDIA, tam, d.cx, d.base, d.anchoMax);
}

// Velo: solo dentro del cuadro, para no oscurecer las líneas blancas.
function pintarVelo(ctx, desde, hasta, arriba, abajo) {
  const c = Estudio.caja();
  const g = ctx.createLinearGradient(0, desde, 0, hasta);
  g.addColorStop(0, `rgba(0,0,0,${arriba})`);
  g.addColorStop(1, `rgba(0,0,0,${abajo})`);
  ctx.fillStyle = g;
  ctx.fillRect(c.x0 + 2, desde, c.x1 - c.x0 - 4, hasta - desde);
  ctx.fillStyle = "#fff";
}

function pintarSenior(ctx, D) {
  const c = Estudio.caja();
  pintarVelo(ctx, c.y0 + 2, D.veloArriba.hasta, D.veloArriba.opacidad, 0);
  pintarVelo(ctx, D.velo.desde, c.y1, 0, estado.velo);

  if (titulo) {
    const [w, h] = [titulo.naturalWidth * D.titulo.escala, titulo.naturalHeight * D.titulo.escala];
    ctx.drawImage(titulo, D.titulo.derecha - w, D.titulo.y, w, h);
  }

  Estudio.pintarEscudos(ctx, D.escudos);

  // "HOY" en amarillo y la hora grande (sin hora, "HOY" ocupa su sitio).
  ctx.textAlign = "center";
  if (estado.hora) {
    ctx.fillStyle = AMARILLO;
    ctx.font = FUTURA(700)(Lienzo.tamParaAlto(ctx, FUTURA(700), "H", D.hoy.altoMayus));
    ctx.letterSpacing = `${D.hoy.altoMayus * 0.35}px`;
    ctx.fillText("HOY", D.hoy.cx, D.hoy.base);
    ctx.letterSpacing = "0px";
    ctx.fillStyle = "#fff";
  }
  Estudio.textoAjustado(ctx, estado.hora || "HOY", ANTON, Lienzo.tamParaAlto(ctx, ANTON, "H", D.hora.alto),
    D.hora.cx, D.hora.base, D.hora.anchoMax);

  // Pabellón entre dos filetes amarillos.
  const p = D.pabellon;
  const texto = estado.pabellon.trim().toUpperCase();
  if (texto) {
    const tam = Lienzo.tamParaAlto(ctx, FUTURA_CONDENSADA_MEDIA, "H", p.altoMayus);
    ctx.font = FUTURA_CONDENSADA_MEDIA(tam);
    const ancho = Math.min(ctx.measureText(texto).width, p.anchoMax);
    Estudio.textoAjustado(ctx, texto, FUTURA_CONDENSADA_MEDIA, tam, p.cx, p.base, p.anchoMax);
    const y = p.base - p.altoMayus / 2 - p.filete.grosor / 2;
    ctx.fillStyle = AMARILLO;
    ctx.fillRect(p.filete.x0, y, p.cx - ancho / 2 - p.filete.hueco - p.filete.x0, p.filete.grosor);
    ctx.fillRect(p.cx + ancho / 2 + p.filete.hueco, y, p.filete.x1 - (p.cx + ancho / 2 + p.filete.hueco), p.filete.grosor);
    ctx.fillStyle = "#fff";
  }
}

function pintarJuvenil(ctx, D) {
  pintarVelo(ctx, D.velo.desde, Estudio.caja().y1, 0, estado.velo);

  Estudio.pintarEscudos(ctx, D.escudos);

  if (titulo) {
    const [w, h] = [titulo.naturalWidth * D.titulo.escala, titulo.naturalHeight * D.titulo.escala];
    ctx.drawImage(titulo, D.titulo.cx - w / 2, D.titulo.y, w, h);
  }
  pintarDatos(ctx, D.datos);
}

Estudio.enlazar("velo", "velo", Number);

Estudio.iniciar({
  nombre: "matchday",
  disenos: {
    senior: { post: SENIOR_POST, story: SENIOR_STORY },
    juvenil: { post: JUVENIL_POST, story: JUVENIL_STORY },
  },
  async alCargar() {
    titulo = await Lienzo.cargarImagen(TITULO);
  },
  pintarTextos(ctx, D) {
    if (D.hora) pintarSenior(ctx, D);
    else pintarJuvenil(ctx, D);
  },
});

// Precio de la entrada: en casa es 2 € para sénior y juvenil; fuera no se pone (lo decide
// el otro club). Se pone solo al cambiar entre casa y fuera, y se puede cambiar a mano.
const PRECIO_CASA = "2";
Object.assign(estado, { entrada: PRECIO_CASA });
Estudio.enlazar("entrada", "entrada");
let casaAnterior = estado.enCasa;
Estudio.alCambiar(() => {
  if (estado.enCasa === casaAnterior) return;
  casaAnterior = estado.enCasa;
  estado.entrada = estado.enCasa ? PRECIO_CASA : "";
  document.getElementById("entrada").value = estado.entrada;
});

Textos.iniciar(() => {
  const [local, visitante] = Textos.equipos();
  const entrada = String(estado.entrada).trim().replace(".", ",");
  return Textos.unir(
    ["{f:MATCH}{c:day} 🔥"],
    [
      `🆚 ${local} vs ${visitante}`,
      estado.hora && `⏰ ${estado.hora}h`,
      estado.pabellon.trim() && `📍 ${Textos.capitalizar(estado.pabellon)}`,
      entrada && `🎟️ Entrada: ${entrada}€`,
    ],
    [estado.enCasa ? "¡Hoy toca! Todos al pabellón a animar 💛💚" : "¡Hoy toca! Vamos Torrenueva 💛💚"],
  );
});

// Próximo partido según la FFCM.
Ffcm.iniciar((d) => {
  if (!d.proxima) Ffcm.falta(d);
  const p = Ffcm.nuestroPartido(d.proxima);
  if (!p) return `Jornada ${d.proxima.n}: esta jornada descansamos`;
  Estudio.ponerPartido(p);
  return `Jornada ${d.proxima.n}: ${p.enCasa ? "en casa" : "fuera"} contra ${p.rival}`;
});
