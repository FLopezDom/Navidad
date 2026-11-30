/* ===== Configuración ===== */
var YEAR = 2026;
var PLAN = [
 ["Word Ladder","Fácil",1,{id:"escalera", from:"beso", to:"misa", tries:4, solution:["besa","mesa"]}],
 ["Memoria de parejas","Fácil",1,{id:"parejas", pairs:8, maxErrors:8}],
 ["Sopa de letras","Fácil",1,{id:"sopa", size:10, target:["NAVIDAD","REGALO","HOGAR","AMOR"], hidden:"FELICIDAD"}],
 ["Wordle","Fácil",1,{id:"wordle", word:"TURRON", tries:5, showHint:false}],
 ["Memoria de trazos","Fácil",1,{id:"casillas", grid:[3,4,5], cells:[3,5,7], seconds:3, maxErrors:1}],
 ["Adivina la canción","Fácil",1,{id:"cancion", audio:"Audio/Cancion1.mp3", answers:["WHEN I WAS YOUR MAN"]}],
 ["Ahorcado","Fácil",1,{id:"ahorcado", word:"abrazo", maxErrors:5}],
 ["Memoria de números","Fácil",1,{id:"numeros", digits:[3,4,5], seconds:3, maxErrors:1}],
 ["Word Ladder","Medio",2,{id:"escalera", from:"pavos", to:"besos", tries:5, solution:["pasos","pesos"]}],
 ["Wordle","Medio",2,{id:"wordle", word:"RELIGION", tries:5, showHint:false}],
 ["Adivina la canción","Medio",2,{id:"cancion", audio:"Audio/Cancion2.mp3", answers:["LA HOGUERA DE LOS CONTINENTES"]}],
 ["Memoria de números","Medio",2,{id:"numeros", digits:[4,5,6], seconds:3, maxErrors:1}],
 ["Ahorcado","Medio",2,{id:"ahorcado", word:"creativo", maxErrors:3}],
 ["Memoria de parejas","Medio",2,{id:"parejas", pairs:12, maxErrors:14}],
 ["Sopa de letras","Medio",2,{id:"sopa", size:14, target:["IMAGINACION","SOLIDARIDAD","QUERER","CALCETIN","HOGUERA","DESEO"], hidden:"FAMILIA"}],
 ["Memoria de trazos","Medio",2,{id:"casillas", grid:[4,5,6], cells:[5,7,9], seconds:3, maxErrors:1}],
 ["Ahorcado","Difícil",3,{id:"ahorcado", word:"introvertido", maxErrors:3}],
 ["Word Ladder","Difícil",3,{id:"escalera", from:"pinos", to:"rosas", tries:7, solution:["pisos","pasos","rasos","rasas"]}],
 ["Memoria de parejas","Difícil",3,{id:"parejas", pairs:16, maxErrors:20}],
 ["Sopa de letras","Difícil",3,{id:"sopa", size:16, target:["TIEMPO","IMPORTANCIA","UNION","CONTACTO","VIDA","CELEBRACION","APOYO","RECUERDOS","COMIDA","DULCES"], hidden:"MOMENTOS"}],
 ["Memoria de trazos","Difícil",3,{id:"casillas", grid:[5,6,7], cells:[7,9,11], seconds:3, maxErrors:1}],
 ["Wordle","Difícil",3,{id:"wordle", word:"PERFECCION", tries:6, showHint:false}],
 ["Memoria de números","Difícil",3,{id:"numeros", digits:[5,6,7], seconds:3, maxErrors:1}],
 ["Adivina la canción","Difícil",3,{id:"cancion", audio:"Audio/Cancion3.mp3", answers:["SOLO SI ES CONTIGO"]}]
];
while (PLAN.length < 24) PLAN.push([null, null, 1]);
var PRIZES = [
 {id:"p01", name:"Abrazo", cost:1},
 {id:"p02", name:"Masaje", cost:2},
 {id:"p03", name:"Dulces", cost:4},
 {id:"p04", name:"Autocine", cost:8},
 {id:"p05", name:"Flores", cost:10},
 {id:"p06", name:"Hamburguesitas", cost:12},
 {id:"p07", name:"Prenda de ropa/Accesorio", cost:14},
 {id:"p08", name:"Colonia/Maquillaje", cost:16},
 {id:"p09", name:"Cine", cost:18},
 {id:"p10", name:"Escape room", cost:20},
 {id:"p11", name:"Cena Rechulona", cost:22},
 {id:"p12", name:"Escapadita", cost:24},
 {id:"p13", name:"Concierto/Teatro", cost:26}
];
/* ========================= */

/* ---------- Almacenamiento ---------- */
var KEY = "adviento" + YEAR + "_v2";   // si cambias YEAR, se usa un progreso distinto (útil para ensayar con YEAR=2025)
var KEY_COPIA = KEY + "_copia";
var S = {done:{}, progress:{}, spent:0, redeemed:[]};
var almacenOk = true;
var confirmando = -1;                  // premio pendiente de confirmar

function $(id){ return document.getElementById(id); }

function normalizar(d){
  var o = {done:{}, progress:{}, spent:0, redeemed:[]};
  if (!d || typeof d !== "object") return o;
  if (d.done && typeof d.done === "object") o.done = d.done;
  if (d.progress && typeof d.progress === "object") o.progress = d.progress;
  o.spent = Math.max(0, Number(d.spent) || 0);
  if (Array.isArray(d.redeemed)) o.redeemed = d.redeemed;
  for (var k in o.progress) if (o.progress[k] && o.progress[k].result === "win") o.done[k] = true;
  return o;
}
function leer(key){ try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch(e) { return null; } }
function load(){
  var a = leer(KEY), b = leer(KEY_COPIA), elegido = a || b;
  if (a && b && (b.t || 0) > (a.t || 0)) elegido = b;   // si una se corrompe, se usa la otra
  S = normalizar(elegido);
}
function save(){
  var txt = JSON.stringify({done:S.done, progress:S.progress, spent:S.spent, redeemed:S.redeemed, t:Date.now()});
  try { localStorage.setItem(KEY, txt); localStorage.setItem(KEY_COPIA, txt); } catch(e) { almacenOk = false; }
}
function probarAlmacen(){
  try { localStorage.setItem("__prueba", "1"); localStorage.removeItem("__prueba"); return true; } catch(e) { return false; }
}

function showError(msg){
  var st = $("status");
  if (st) st.innerHTML = "<b>Se ha producido un error</b><span style='white-space:pre-wrap'>" + String(msg) + "</span>";
}
window.addEventListener("error", function(ev){ showError(ev.message || ev.error); });

/* ---------- Fechas: cada puerta se abre su día ---------- */
function todayN(){
  var now = new Date();
  var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var start = new Date(YEAR, 11, 1);
  return Math.round((t0 - start) / 864e5) + 1;   // 1 = 1 de diciembre
}
function isOpen(d){ return d >= 1 && d <= 24 && d <= todayN(); }
function ticketsOf(d){ var p = PLAN[d-1]; return (p && typeof p[2] === "number") ? p[2] : 1; }
function earned(){
  var n = 0;
  for (var k in S.done){
    var d = parseInt(k, 10);
    if (S.done[k] && d >= 1 && d <= 24) n += ticketsOf(d);
  }
  return n;
}
function balance(){ return Math.max(0, earned() - S.spent); }
function estadoDe(d){
  var p = S.progress[d];
  if (S.done[d]) return "win";
  if (p && p.result === "fail") return "fail";
  return "";
}

/* Un juego terminado (acertado o fallado) ya no se puede modificar ni reiniciar */
function guardarProgreso(d, st){
  if (estadoDe(d)) return;
  S.progress[d] = st;
  if (st && st.result === "win") S.done[d] = true;
  save(); render();
}

/* ---------- Pantalla principal ---------- */
function render(){
  try {
    var tn = todayN(), g = $("grid");
    g.innerHTML = "";
    for (var d = 1; d <= 24; d++) (function(d){
      var p = PLAN[d-1] || [null, null, 1];
      var b = document.createElement("button");
      b.type = "button";
      var open = isOpen(d), est = estadoDe(d);
      var label = open ? (p[0] || "Por definir") : "🎁 Sorpresa";
      var texto = !open ? "🔒 Bloqueado" : est === "win" ? "🎟 Resuelto" : est === "fail" ? "✗ Sin ticket" : "Disponible";
      b.className = "door" + (!open ? " locked" : "") + (est === "win" ? " done" : "") + (est === "fail" ? " fail" : "") + (d === tn ? " today" : "");
      b.setAttribute("aria-label", "Día " + d + ", " + (!open ? "bloqueado" : est === "win" ? "completado" : est === "fail" ? "fallado" : "disponible"));
      b.innerHTML = '<span class="num">' + d + '</span><span class="tag">' + label + '</span><span class="st">' + texto + '</span>';
      if (open) b.onclick = function(){ openDay(d); }; else b.disabled = true;
      g.appendChild(b);
    })(d);

    var st = $("status"), aviso = almacenOk ? "" : "<span class='aviso-almacen'>⚠️ Este navegador no deja guardar el progreso (¿modo privado?). Abre la página en Safari o Chrome normal.</span>";
    if (tn < 1) st.innerHTML = "<b>Faltan " + (1 - tn) + ((1 - tn === 1) ? " día" : " días") + "</b>La puerta 1 se abre el 1 de diciembre." + aviso;
    else if (tn <= 24) {
      var e = estadoDe(tn);
      st.innerHTML = "<b>Hoy: puerta " + tn + "</b>" + (e === "win" ? "Ya está resuelta. Vuelve mañana." : e === "fail" ? "Hoy no ha podido ser. ¡Mañana hay otra puerta!" : "Todavía no la has resuelto.") + aviso;
    }
    else st.innerHTML = "<b>Calendario completo</b>Aún puedes resolver las puertas pendientes y canjear tickets." + aviso;

    $("corner").innerHTML = "🎟 " + balance() + "<small>tickets · canjear</small>";
    renderPrizes();
  } catch(e) { showError(e && e.stack ? e.stack : e); }
}

/* ---------- Premios ---------- */
function nombreCanje(x){ return (typeof x === "string") ? x : ((x && x.name) || ""); }
function fechaCanje(x){
  if (!x || !x.t) return "";
  try { return new Date(x.t).toLocaleDateString("es-ES", {day:"numeric", month:"short"}); } catch(e) { return ""; }
}
function canjear(p){
  if (balance() < p.cost) return;                       // nunca se puede gastar más de lo que hay
  S.spent += p.cost;
  S.redeemed.push({name:p.name, cost:p.cost, t:Date.now()});
  confirmando = -1; save(); render();
}
function renderPrizes(){
  var bal = balance();
  var pBal = $("pBal"); if (pBal) pBal.textContent = "Tienes " + bal + (bal === 1 ? " ticket." : " tickets.");
  var pz = $("prizes"); if (!pz) return;
  pz.innerHTML = "";
  PRIZES.forEach(function(p, i){
    var r = document.createElement("div"); r.className = "prize";
    var info = document.createElement("div");
    var n = document.createElement("strong"); n.textContent = p.name;
    var c = document.createElement("span"); c.textContent = p.cost + (p.cost === 1 ? " ticket" : " tickets");
    info.appendChild(n); info.appendChild(document.createElement("br")); info.appendChild(c);
    r.appendChild(info);
    var acc = document.createElement("div"); acc.className = "acc";
    if (confirmando === i && bal >= p.cost) {
      var si = document.createElement("button"); si.type = "button"; si.className = "primary"; si.textContent = "Sí, canjear";
      si.onclick = function(){ canjear(p); };
      var no = document.createElement("button"); no.type = "button"; no.textContent = "No";
      no.onclick = function(){ confirmando = -1; renderPrizes(); };
      acc.appendChild(si); acc.appendChild(no);
    } else {
      var btn = document.createElement("button"); btn.type = "button"; btn.textContent = "Canjear";
      btn.disabled = bal < p.cost;
      btn.onclick = function(){ confirmando = i; renderPrizes(); };
      acc.appendChild(btn);
    }
    r.appendChild(acc); pz.appendChild(r);
  });
  var h = $("hist"); if (!h) return; h.innerHTML = "";
  var ht = $("histT"); if (ht) ht.style.display = S.redeemed.length ? "" : "none";
  S.redeemed.slice().reverse().forEach(function(x){
    var li = document.createElement("li");
    var f = fechaCanje(x);
    li.textContent = nombreCanje(x) + (f ? " · " + f : "");
    h.appendChild(li);
  });
}

/* ---------- Juegos ---------- */
function openDay(d){
  if (!isOpen(d)) return;                                // una puerta futura nunca se abre
  var p = PLAN[d-1] || [null, null, 1], cfg = p[3], body = $("dBody");
  $("dNum").textContent = d;
  $("dTitle").textContent = p[0] ? p[0] + " · " + (p[1] || "") : "Juego por definir";
  body.innerHTML = "";
  $("dlg").scrollTop = 0;

  if (cfg && window.JUEGOS && JUEGOS[cfg.id]) {
    var host = document.createElement("div"); body.appendChild(host);
    try {
      JUEGOS[cfg.id](host, cfg, S.progress[d] || null, {
        tickets: ticketsOf(d),
        save: function(st){ guardarProgreso(d, st); },
        win: function(extra){ guardarProgreso(d, Object.assign({}, extra || {}, {result:"win"})); }
      });
    } catch(e){ host.innerHTML = '<p class="esc-msg err">Error en el juego: ' + e.message + '</p>'; }
  } else {
    body.innerHTML = '<div class="ph">El minijuego de este día todavía no está preparado.</div>';
  }
  if (!$("dlg").open) $("dlg").showModal();
}

function snow(){
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (var i = 0; i < 36; i++) {
    var f = document.createElement("span"), s = 3 + Math.random() * 5;
    f.className = "flake";
    f.style.width = f.style.height = s + "px";
    f.style.left = Math.random() * 100 + "vw";
    f.style.setProperty("--dx", (Math.random() * 80 - 40) + "px");
    f.style.animationDuration = (9 + Math.random() * 10) + "s";
    f.style.animationDelay = (-Math.random() * 18) + "s";
    document.body.appendChild(f);
  }
}

/* ---------- Eventos ---------- */
function cerrarJuego(){ $("dlg").close(); }
function cerrarPremios(){ $("pdlg").close(); }
$("dClose").onclick = cerrarJuego;  $("dX").onclick = cerrarJuego;
$("pClose").onclick = cerrarPremios; $("pX").onclick = cerrarPremios;
$("pdlg").addEventListener("close", function(){ confirmando = -1; renderPrizes(); });
$("corner").onclick = function(){ confirmando = -1; renderPrizes(); $("pdlg").showModal(); };

/* Si la página sigue abierta pasada la medianoche, se desbloquea la puerta nueva */
var ultimoDia = todayN();
function refrescarSiCambiaElDia(){ var n = todayN(); if (n !== ultimoDia){ ultimoDia = n; render(); } }
setInterval(refrescarSiCambiaElDia, 30000);
document.addEventListener("visibilitychange", function(){ if (!document.hidden) refrescarSiCambiaElDia(); });
/* Si hay dos pestañas abiertas, se sincronizan para no pisarse el progreso */
window.addEventListener("storage", function(e){ if (e.key === KEY || e.key === KEY_COPIA){ load(); render(); } });

almacenOk = probarAlmacen();
if (navigator.storage && navigator.storage.persist) { try { navigator.storage.persist().catch(function(){}); } catch(e) {} }
load();
render();
snow();
