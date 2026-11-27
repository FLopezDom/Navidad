/* ===== Configuración: edita esto para cambiar juegos, dificultad y premios ===== */
var YEAR = 2026;
var TYPES = {wordle:"Palabra secreta", sopa:"Sopa de letras", cruci:"Crucigrama", adiv:"Adivinanzas", memo:"Memoria", orden:"Ordena la frase", final:"Gran final"};
// [tipo, dificultad 1-3, tickets que da]
var PLAN = [
 ["wordle",1,1],["sopa",1,1],["adiv",1,1],["memo",1,1],["cruci",1,1],["wordle",2,1],
 ["sopa",2,1],["orden",1,1],["adiv",2,1],["memo",2,1],["cruci",2,1],["wordle",2,1],
 ["sopa",2,1],["orden",2,1],["adiv",2,1],["memo",3,1],["cruci",2,1],["wordle",3,1],
 ["sopa",3,1],["orden",3,1],["adiv",3,1],["cruci",3,1],["memo",3,1],["final",3,2]
];
var PRIZES = [
 {id:"p1", name:"Premio pequeño", cost:3},
 {id:"p2", name:"Premio mediano", cost:6},
 {id:"p3", name:"Premio grande", cost:10},
 {id:"p4", name:"Premio final", cost:20}
];
/* ================================================================================ */

var KEY = "adviento" + YEAR;
var S = {done:{}, spent:0, redeemed:[], test:false};
try { var raw = localStorage.getItem(KEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch(e) {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} }
function $(id){ return document.getElementById(id); }

function todayN(){
  var now = new Date();
  var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var start = new Date(YEAR, 11, 1);
  return Math.round((t0 - start) / 864e5) + 1; // menor que 1: aún no empieza
}
function openUpTo(){ return S.test ? 24 : Math.min(24, todayN()); }
function earned(){ var n = 0; for (var d in S.done) if (S.done[d]) n += PLAN[d-1][2]; return n; }
function balance(){ return earned() - S.spent; }
function stars(n){ return "★".repeat(n) + "☆".repeat(3-n); }

function render(){
  var up = openUpTo(), tn = todayN(), g = $("grid");
  g.innerHTML = "";
  for (var d = 1; d <= 24; d++) {
    (function(d){
      var p = PLAN[d-1], b = document.createElement("button");
      b.type = "button";
      var locked = d > up, done = !!S.done[d];
      b.className = "door" + (locked ? " locked" : "") + (done ? " done" : "") + (d === tn && !S.test ? " today" : "");
      b.setAttribute("aria-label", "Día " + d + (locked ? ", bloqueado" : done ? ", completado" : ", disponible"));
      b.innerHTML = '<span class="num">' + d + '</span><span class="tag">' + TYPES[p[0]] + '<br>' + stars(p[1]) + '</span><span class="st">' + (locked ? "🔒 Bloqueado" : done ? "🎟 Resuelto" : "Disponible") + '</span>';
      if (!locked) b.onclick = function(){ openDay(d); };
      else b.disabled = true;
      g.appendChild(b);
    })(d);
  }
  var st = $("status");
  if (S.test) st.innerHTML = "<b>Modo prueba</b>Todas las puertas están abiertas para que puedas revisarlas.";
  else if (tn < 1) st.innerHTML = "<b>Faltan " + (1 - tn) + (1 - tn === 1 ? " día" : " días") + "</b>La puerta 1 se abre el 1 de diciembre.";
  else if (tn <= 24) st.innerHTML = "<b>Hoy: puerta " + tn + "</b>" + (S.done[tn] ? "Ya está resuelta. Vuelve mañana." : "Todavía no la has resuelto.");
  else st.innerHTML = "<b>Calendario completo</b>Aún puedes resolver las puertas pendientes y canjear tickets.";
  $("bal").textContent = balance();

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
  $("test").textContent = S.test ? "Salir del modo prueba" : "Modo prueba";
}

function openDay(d){
  var p = PLAN[d-1];
  $("dNum").textContent = d;
  $("dTitle").textContent = TYPES[p[0]] + " · " + stars(p[1]);
  var body = $("dBody");
  body.innerHTML = '<div class="ph">El minijuego de este día todavía no está preparado.</div><p>Premio por acertar: ' + p[2] + (p[2] === 1 ? " ticket" : " tickets") + '.</p>';
  if (S.test) {
    var b = document.createElement("button"); b.type = "button"; b.className = "primary";
    b.textContent = S.done[d] ? "Quitar acierto (prueba)" : "Simular acierto (prueba)";
    b.onclick = function(){ S.done[d] = !S.done[d]; save(); $("dlg").close(); render(); };
    body.appendChild(b);
  }
  $("dlg").showModal();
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
$("test").onclick = function(){ S.test = !S.test; save(); render(); };
$("reset").onclick = function(){
  if (!confirm("¿Borrar todos los tickets, aciertos y canjes?")) return;
  S = {done:{}, spent:0, redeemed:[], test:false}; save(); render();
};
render();
snow();
