/* ===== Configuración: edita esto para cambiar juegos, dificultad y premios ===== */
var YEAR = 2026;
// true: todas las puertas abiertas y botón "Simular acierto". Pon false al publicar de verdad.
var TEST = true;
// [nombre, dificultad, tickets que da, configuración del juego]. null = por definir.
var PLAN = [
 ["De la A a la Z","Fácil",1,{id:"escalera", from:"copa", to:"papa", tries:3, solution:["capa"]}],
 ["Sopa de letras","Fácil",1],
 ["Wordle","Fácil",1],
 ["Adivina la canción","Fácil",1],
 ["Adivina el personaje","Fácil",1],
 ["Memoria de números","Fácil",1],
 ["Memoria de parejas","Fácil",1],
 ["Crucigrama","Medio",1],
 ["Autodefinido","Medio",1],
 ["De la A a la Z","Medio",1],
 ["Wordle","Medio",1],
 ["Adivina el personaje","Medio",1],
 ["Memoria de números","Medio",1],
 ["Sopa de letras","Difícil",1],
 ["Crucigrama","Difícil",1],
 ["Memoria de trazos","Difícil",1]
];
while (PLAN.length < 24) PLAN.push([null, null, 1]); // días 17 a 24: por definir
var PRIZES = [
 {id:"p1", name:"Premio pequeño", cost:3},
 {id:"p2", name:"Premio mediano", cost:6},
 {id:"p3", name:"Premio grande", cost:10},
 {id:"p4", name:"Premio final", cost:20}
];
/* ================================================================================ */

var KEY = "adviento" + YEAR;
var S = {done:{}, progress:{}, spent:0, redeemed:[]};
try { var raw = localStorage.getItem(KEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch(e) {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} }
function $(id){ return document.getElementById(id); }

function todayN(){
  var now = new Date();
  var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var start = new Date(YEAR, 11, 1);
  return Math.round((t0 - start) / 864e5) + 1; // menor que 1: aún no empieza
}
function revealed(d){ return d <= todayN(); }          // el nombre se ve solo desde su día
function isOpen(d){ return TEST || revealed(d); }      // en prueba, todo abierto
function earned(){ var n = 0; for (var d in S.done) if (S.done[d]) n += PLAN[d-1][2]; return n; }
function balance(){ return earned() - S.spent; }

function render(){
  var tn = todayN(), g = $("grid");
  g.innerHTML = "";
  for (var d = 1; d <= 24; d++) {
    (function(d){
      var p = PLAN[d-1], b = document.createElement("button");
      b.type = "button";
      var open = isOpen(d), done = !!S.done[d];
      var label = revealed(d) ? (p[0] || "Por definir") : "🎁 Sorpresa";
      b.className = "door" + (!open ? " locked" : "") + (done ? " done" : "") + (d === tn ? " today" : "");
      b.setAttribute("aria-label", "Día " + d + (!open ? ", bloqueado" : done ? ", completado" : ", disponible"));
      b.innerHTML = '<span class="num">' + d + '</span><span class="tag">' + label + '</span><span class="st">' + (!open ? "🔒 Bloqueado" : done ? "🎟 Resuelto" : "Disponible") + '</span>';
      if (open) b.onclick = function(){ openDay(d); }; else b.disabled = true;
      g.appendChild(b);
    })(d);
  }
  var st = $("status");
  if (TEST) st.innerHTML = "<b>Modo prueba</b>Todas las puertas están abiertas. Los nombres de los juegos se revelan el día que toca.";
  else if (tn < 1) st.innerHTML = "<b>Faltan " + (1 - tn) + (1 - tn === 1 ? " día" : " días") + "</b>La puerta 1 se abre el 1 de diciembre.";
  else if (tn <= 24) st.innerHTML = "<b>Hoy: puerta " + tn + "</b>" + (S.done[tn] ? "Ya está resuelta. Vuelve mañana." : "Todavía no la has resuelto.");
  else st.innerHTML = "<b>Calendario completo</b>Aún puedes resolver las puertas pendientes y canjear tickets.";
  $("corner").innerHTML = "🎟 " + balance() + "<small>tickets · canjear</small>";
  renderPrizes();
}

function renderPrizes(){
  $("pBal").textContent = "Tienes " + balance() + (balance() === 1 ? " ticket." : " tickets.");
  var pz = $("prizes"); pz.innerHTML = "";
  PRIZES.forEach(function(p){
    var r = document.createElement("div"); r.className = "prize";
    r.innerHTML = '<div><strong>' + p.name + '</strong><br><span>' + p.cost + ' tickets</span></div>';
    var btn = document.createElement("button"); btn.type = "button"; btn.textContent = "Canjear";
    btn.disabled = balance() < p.cost;
    btn.onclick = function(){
      if (!confirm("¿Canjear " + p.cost + " tickets por “" + p.name + "”?")) return;
      S.spent += p.cost; S.redeemed.push(p.name); save(); render();
    };
    r.appendChild(btn); pz.appendChild(r);
  });
  var h = $("hist"); h.innerHTML = "";
  S.redeemed.forEach(function(n){ var li = document.createElement("li"); li.textContent = "Canjeado: " + n; h.appendChild(li); });
}

function openDay(d){
  var p = PLAN[d-1], cfg = p[3], body = $("dBody");
  $("dNum").textContent = d;
  $("dTitle").textContent = p[0] ? p[0] + " · " + p[1] : "Juego por definir";
  body.innerHTML = "";
  if (cfg && window.JUEGOS && JUEGOS[cfg.id]) {
    var host = document.createElement("div"); body.appendChild(host);
    JUEGOS[cfg.id](host, cfg, S.progress[d] || null, {
      tickets: p[2],
      save: function(st){ S.progress[d] = st; S.done[d] = (st.result === "win"); save(); render(); }
    });
    if (TEST) {
      var r = document.createElement("button"); r.type = "button"; r.textContent = "Reiniciar juego (prueba)";
      r.onclick = function(){ delete S.progress[d]; delete S.done[d]; save(); render(); openDay(d); };
      var row = document.createElement("div"); row.className = "row"; row.appendChild(r); body.appendChild(row);
    }
  } else {
    body.innerHTML = '<div class="ph">El minijuego de este día todavía no está preparado.</div><p>Premio por acertar: ' + p[2] + (p[2] === 1 ? " ticket" : " tickets") + '.</p>';
    if (TEST) {
      var b = document.createElement("button"); b.type = "button"; b.className = "primary";
      b.textContent = S.done[d] ? "Quitar acierto (prueba)" : "Simular acierto (prueba)";
      b.onclick = function(){ S.done[d] = !S.done[d]; save(); $("dlg").close(); render(); };
      body.appendChild(b);
    }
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

$("dClose").onclick = function(){ $("dlg").close(); };
$("pClose").onclick = function(){ $("pdlg").close(); };
$("corner").onclick = function(){ renderPrizes(); $("pdlg").showModal(); };
$("reset").onclick = function(){
  if (!confirm("¿Borrar todos los tickets, aciertos y canjes?")) return;
  S = {done:{}, progress:{}, spent:0, redeemed:[]}; save(); render();
};
render();
snow();
