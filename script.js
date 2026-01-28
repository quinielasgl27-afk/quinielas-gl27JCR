/****************************
 * CONFIGURACIÓN
 ****************************/
const SHEET_URL = "https://script.google.com/macros/s/AKfycbyb7oqk24fq0a5UttyZqzaU74LIeSmOatGaKQZ0iV4rdCHpYfx_DaTcY1ma5Gk5dnXy/exec";
const WHATSAPP_NUMERO = "522731180394"; // México

/****************************
 * SONIDO SUAVE
 ****************************/
let sonidoActivo = true;
let audioCtx = null;

// Inicializar AudioContext al primer click
document.addEventListener("click", () => {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}, { once: true });

function playSound(freq = 600, duration = 0.08, type = "sine", vol = 0.05) {
  if (!sonidoActivo || !audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

/****************************
 * PARTIDOS (10)
 ****************************/
const partidosData = [
  "Puebla vs Toluca",
  "Pumas vs Santos",
  "Juárez vs Cruz Azul",
  "América vs Necaxa",
  "Atlas vs Mazatlán",
  "Atl. San Luis vs Guadalajara",
  "Monterrey vs Tijuana",
  "León vs Tigres",
  "Querétaro vs Pachuca",
  "PSV vs Feyenoord"
];

let seleccionActual = [];
let quinielas = [];

/****************************
 * CARGA INICIAL
 ****************************/
document.addEventListener("DOMContentLoaded", () => {
  const cont = document.getElementById("partidos");
  partidosData.forEach((p, i) => {
    cont.innerHTML += `
      <div class="partido">
        <span>${p.split(" vs ")[0]}</span>
        <div class="botones">
          <button onclick="sel(${i},'L',this)">L</button>
          <button onclick="sel(${i},'E',this)">E</button>
          <button onclick="sel(${i},'V',this)">V</button>
        </div>
        <span>${p.split(" vs ")[1]}</span>
      </div>
    `;
  });
  actualizarEstado();
});

/****************************
 * SELECCIÓN L/E/V
 ****************************/
function sel(i, v, btn) {
  playSound(720, 0.06, "sine", 0.04);

  if (!seleccionActual[i]) seleccionActual[i] = [];

  const idx = seleccionActual[i].indexOf(v);
  if (idx === -1) {
    // Limitar dobles/triples
    let dobles = seleccionActual.filter(p => p && p.length === 2).length;
    let triples = seleccionActual.filter(p => p && p.length === 3).length;
    const nuevo = seleccionActual[i].length + 1;
    if (nuevo === 2 && dobles >= 2) {
      playSound(180, 0.2, "square", 0.07);
      return alert("Máx 2 dobles permitidos");
    }
    if (nuevo === 3 && triples >= 2) {
      playSound(180, 0.2, "square", 0.07);
      return alert("Máx 2 triples permitidos");
    }
    seleccionActual[i].push(v);
  } else {
    seleccionActual[i].splice(idx, 1);
  }

  btn.parentNode.querySelectorAll("button").forEach(b => b.classList.remove("seleccionado"));
  seleccionActual[i].forEach(s => {
    const btnSel = btn.parentNode.querySelector(`button:nth-child(${s === "L" ? 1 : s === "E" ? 2 : 3})`);
    if(btnSel) btnSel.classList.add("seleccionado");
  });

  actualizarEstado();
}

/****************************
 * CALCULAR TOTAL
 ****************************/
function calcularTotal(q) {
  if (!q) return 0;
  let total = 10;
  q.forEach(p => {
    if (p.length === 2) total += 5;
    if (p.length === 3) total += 10;
  });
  return total;
}

/****************************
 * AGREGAR QUINIELA
 ****************************/
function agregar() {
  const nombre = document.getElementById("nombre").value.trim();
  const tel = document.getElementById("telefono").value.trim();

  if (!nombre || tel.length !== 10 || isNaN(tel)) {
    playSound(180, 0.2, "square", 0.07);
    return alert("Datos inválidos: nombre y teléfono (10 dígitos)");
  }

  if (seleccionActual.length !== partidosData.length || seleccionActual.some(p => !p || p.length === 0)) {
    playSound(180, 0.2, "square", 0.07);
    return alert("Completa todos los partidos");
  }

  playSound(950, 0.12, "triangle", 0.08);

  const folio = Math.random().toString(36).substring(2, 8).toUpperCase();
  const participante = {
    folio,
    nombre,
    tel,
    pronosticos: [...seleccionActual]
  };
  quinielas.push(participante);

  // Enviar a Google Sheets
  const obj = {
    fecha: new Date().toLocaleString(),
    folio,
    nombre,
    telefono: tel
  };
  seleccionActual.forEach((p, i) => obj["p" + (i + 1)] = p.join("/"));
  obj.total = calcularTotal(seleccionActual);
  fetch(SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(obj)
  });

  mostrarRegistros();
  limpiar();
  actualizarWhatsApp();
}

/****************************
 * ACTUALIZAR ESTADO
 ****************************/
function actualizarEstado() {
  let dobles = seleccionActual.filter(p => p && p.length === 2).length;
  let triples = seleccionActual.filter(p => p && p.length === 3).length;
  document.getElementById("estadoJuego").innerText = `Estás jugando: ${dobles} dobles / ${triples} triples`;
  document.getElementById("precioActual").innerText = `Total: $${calcularTotal(seleccionActual)}`;
}

/****************************
 * MOSTRAR REGISTROS
 ****************************/
function mostrarRegistros() {
  const tbody = document.querySelector("#registros tbody");
  tbody.innerHTML = "";
  let totalP = 0;

  quinielas.forEach((q, i) => {
    const total = calcularTotal(q.pronosticos);
    totalP += total;

    tbody.innerHTML += `
      <tr>
        <td>${i + 1}</td>
        <td>${q.folio}</td>
        <td>${q.nombre}</td>
        <td>${q.tel}</td>
        ${q.pronosticos.map(p => `<td>${p.join("/")}</td>`).join("")}
        <td>${total}</td>
      </tr>
    `;
  });

  document.getElementById("totalP").innerText = totalP;
}

/****************************
 * LIMPIAR SELECCIONES
 ****************************/
function limpiar() {
  playSound(420, 0.08, "sine", 0.04);
  seleccionActual = [];
  document.querySelectorAll("#partidos button").forEach(b => b.classList.remove("seleccionado"));
  actualizarEstado();
}

/****************************
 * ALEATORIO
 ****************************/
function aleatorio() {
  playSound(820, 0.12, "sawtooth", 0.05);

  seleccionActual = partidosData.map(() => {
    const opciones = ["L","E","V"];
    return [opciones[Math.floor(Math.random() * 3)]];
  });

  document.querySelectorAll(".partido").forEach((p, i) => {
    p.querySelectorAll("button").forEach(b => b.classList.remove("seleccionado"));
    seleccionActual[i].forEach(s => {
      const btn = p.querySelector(`button:nth-child(${s === "L" ? 1 : s === "E" ? 2 : 3})`);
      if(btn) btn.classList.add("seleccionado");
    });
  });

  actualizarEstado();
}

/****************************
 * REINICIAR TODO
 ****************************/
function reiniciar() {
  playSound(300, 0.15, "triangle", 0.06);
  quinielas = [];
  limpiar();
  mostrarRegistros();
  actualizarWhatsApp();
}

/****************************
 * SONIDO ON/OFF
 ****************************/
function toggleSonido() {
  sonidoActivo = !sonidoActivo;
  const btn = document.getElementById("toggleSonido");
  btn.innerText = `🔊 Sonido ${sonidoActivo ? "ON" : "OFF"}`;
}

/****************************
 * ACTUALIZAR WHATSAPP
 ****************************/
function actualizarWhatsApp() {
  let texto = "⚽ Quinielas GL ⚽\n\n";
  let totalGeneral = 0;

  quinielas.forEach((q, i) => {
    const totalFolio = calcularTotal(q.pronosticos);
    totalGeneral += totalFolio;

    texto += `${i + 1}) ${q.nombre} (${q.tel}) - Folio: ${q.folio} - Total: $${totalFolio}\n`;
    q.pronosticos.forEach((p, j) => {
      texto += `P${j+1}: ${p.join("/")} \n`;
    });
    texto += "\n";
  });

  texto += `Total general a pagar: $${totalGeneral} MXN`;

  const wa = document.querySelector(".whatsapp");
  wa.href = `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(texto)}`;
  wa.target = "_blank";
  wa.style.pointerEvents = quinielas.length ? "auto" : "none";
  wa.style.opacity = quinielas.length ? "1" : "0.5";
}
