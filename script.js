/* ===== Configuración ===== */
var YEAR = 2026;
var TEST = true; // false al publicar
var PLAN = [
 ["Word Ladder","Fácil",1,{id:"escalera", from:"pico", to:"beso", tries:3, solution:["peco","peso"]}],
 ["Memoria de parejas","Fácil",1,{id:"parejas", pairs:8, maxErrors:6}],
 ["Sopa de letras","Fácil",1,{id:"sopa", size:10, target:["NAVIDAD","REGALO","HOGAR","AMOR"], hidden:"FELICIDAD"}],
 ["Wordle","Fácil",1,{id:"wordle", word:"TURRON", tries:5, showHint:false}],
 ["Memoria de trazos","Fácil",1,{id:"casillas", grid:[3,4,5], cells:[3,5,7], seconds:3, maxErrors:1}],
 ["Adivina la canción","Fácil",1,{id:"cancion", audio:"Audio/Cancion1.mp3", answers:["WHEN I WAS YOUR MAN"]}],
 ["Ahorcado","Fácil",1,{id:"ahorcado", word:"abrazo", maxErrors:3}],
 ["Memoria de números","Fácil",1,{id:"numeros", digits:[3,5,7], seconds:3, maxErrors:1}],
 ["Word Ladder","Medio",2,{id:"escalera", from:"manos", to:"coger", tries:5, solution:[]}],
 ["Wordle","Medio",2,{id:"wordle", word:"RELIGION", tries:5, showHint:false}],
 ["Adivina la canción","Medio",2,{id:"cancion", audio:"Audio/Cancion2.mp3", answers:["LA HOGUERA DE LOS CONTINENTES"]}],
 ["Memoria de números","Medio",2,{id:"numeros", digits:[4,6,8], seconds:4, maxErrors:1}],
 ["Ahorcado","Medio",2,{id:"ahorcado", word:"creativo", maxErrors:3}],
 ["Memoria de parejas","Medio",2,{id:"parejas", pairs:12, maxErrors:12}],
 ["Sopa de letras","Medio",2,{id:"sopa", size:14, target:["IMAGINACION","SOLIDARIDAD","QUERER","CALCETIN","HOGUERA","DESEO"], hidden:"FAMILIA"}],
 ["Memoria de trazos","Medio",2,{id:"casillas", grid:[4,5,6], cells:[5,8,11], seconds:3, maxErrors:1}],
 ["Ahorcado","Difícil",3,{id:"ahorcado", word:"introvertido", maxErrors:3}],
 ["Word Ladder","Difícil",3,{id:"escalera", from:"regalo", to:"pelota", tries:8, solution:[]}],
 ["Memoria de parejas","Difícil",3,{id:"parejas", pairs:16, maxErrors:20}],
 ["Sopa de letras","Difícil",3,{id:"sopa", size:16, target:["TIEMPO","IMPORTANCIA","UNION","CONTACTO","VIDA","CELEBRACION","APOYO","RECUERDOS","COMIDA","DULCES"], hidden:"MOMENTOS"}],
 ["Memoria de trazos","Difícil",3,{id:"casillas", grid:[5,6,7], cells:[8,10,14], seconds:3, maxErrors:1}],
 ["Wordle","Difícil",3,{id:"wordle", word:"PERFECCION", tries:5, showHint:false}],
 ["Memoria de números","Difícil",3,{id:"numeros", digits:[5,7,9], seconds:5, maxErrors:1}],
 ["Adivina la canción","Difícil",3,{id:"cancion", audio:"Audio/Cancion3.mp3", answers:["WHEN I WAS YOUR MAN"]}]
];
while (PLAN.length < 24) PLAN.push([null, null, 1]);
var PRIZES = [
 {id:"p01", name:"Abrazo", cost:1},
 {id:"p02", name:"Beso", cost:1},
 {id:"p03", name:"Masaje", cost:4},
 {id:"p04", name:"Dulces", cost:6},
 {id:"p05", name:"Flores", cost:8},
 {id:"p06", name:"Autocine", cost:10},
 {id:"p07", name:"Hamburguesitas", cost:12},
 {id:"p08", name:"Prenda de ropa", cost:12},
 {id:"p09", name:"Colonia", cost:16},
 {id:"p10", name:"Cine", cost:16},
 {id:"p11", name:"Cena", cost:20},
 {id:"p12", name:"Escape room", cost:20},
 {id:"p13", name:"Escapadita", cost:24},
 {id:"p14", name:"Concierto/Teatro", cost:24}
];
/* ========================= */

var KEY = "adviento" + YEAR;
var S = {done:{}, progress:{}, spent:0, redeemed:[]};

function load(){
  try {
    var raw = localStorage.getItem(KEY);
    if (!raw) return;
    var d = JSON.parse(raw);
    if (d && typeof d === "object") {
      S.done = (d.done && typeof d.done === "object") ? d.done : {};
      S.progress = (d.progress && typeof d.progress === "object") ? d.progress : {};
      S.spent = Number(d.spent) || 0;
      S.redeemed = Array.isArray(d.redeemed) ? d.redeemed : [];
    }
  } catch(e) {}
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} }
function $(id){ return document.getElementById(id); }

function showError(msg){
  var st = $("status");
  if (st) st.innerHTML = "<b>Se ha producido un error</b><span style='white-space:pre-wrap'>" + String(msg) + "</span>";
}
window.addEventListener("error", function(ev){ showError(ev.message || ev.error); });

function todayN(){
  var now = new Date();
  var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var start = new Date(YEAR, 11, 1);
  return Math.round((t0 - start) / 864e5) + 1;
}
function revealed(d){ return d <= todayN(); }
function isOpen(d){ return TEST || revealed(d); }
function ticketsOf(d){ var p = PLAN[d-1]; return (p && typeof p[2] === "number") ? p[2] : 1; }
function earned(){
  var n = 0;
  for (var k in S.done){
    var d = parseInt(k, 10);
    if (S.done[k] && d >= 1 && d <= 24) n += ticketsOf(d);
  }
  return n;
}
function balance(){ return earned() - S.spent; }

function render(){
  try {
    var tn = todayN(), g = $("grid");
    g.innerHTML = "";
    for (var d = 1; d <= 24; d++) (function(d){
      var p = PLAN[d-1] || [null, null, 1];
      var b = document.createElement("button");
      b.type = "button";
      var open = isOpen(d), done = !!S.done[d];
      var label = revealed(d) ? (p[0] || "Por definir") : "🎁 Sorpresa";
      b.className = "door" + (!open ? " locked" : "") + (done ? " done" : "") + (d === tn ? " today" : "");
      b.setAttribute("aria-label", "Día " + d + (!open ? ", bloqueado" : done ? ", completado" : ", disponible"));
      b.innerHTML = '<span class="num">' + d + '</span><span class="tag">' + label +
        '</span><span class="st">' + (!open ? "🔒 Bloqueado" : done ? "🎟 Resuelto" : "Disponible") + '</span>';
      if (open) b.onclick = function(){ openDay(d); }; else b.disabled = true;
      g.appendChild(b);
    })(d);

    var st = $("status");
    if (TEST) st.innerHTML = "<b>Modo prueba</b>Todas las puertas están abiertas. Los nombres de los juegos se revelan el día que toca.";
    else if (tn < 1) st.innerHTML = "<b>Faltan " + (1 - tn) + ((1 - tn === 1) ? " día" : " días") + "</b>La puerta 1 se abre el 1 de diciembre.";
    else if (tn <= 24) st.innerHTML = "<b>Hoy: puerta " + tn + "</b>" + (S.done[tn] ? "Ya está resuelta. Vuelve mañana." : "Todavía no la has resuelto.");
    else st.innerHTML = "<b>Calendario completo</b>Aún puedes resolver las puertas pendientes y canjear tickets.";

    var corner = $("corner");
    corner.innerHTML = "🎟 " + balance() + "<small>tickets · canjear</small>";

    renderPrizes();
  } catch(e) { showError(e && e.stack ? e.stack : e); }
}

function renderPrizes(){
  var bal = balance();
  var pBal = $("pBal"); if (pBal) pBal.textContent = "Tienes " + bal + (bal === 1 ? " ticket." : " tickets.");
  var pz = $("prizes"); if (!pz) return;
  pz.innerHTML = "";
  PRIZES.forEach(function(p){
    var r = document.createElement("div"); r.className = "prize";
    r.innerHTML = '<div><strong>' + p.name + '</strong><br><span>' + p.cost + ' tickets</span></div>';
    var btn = document.createElement("button"); btn.type = "button"; btn.textContent = "Canjear";
    btn.disabled = bal < p.cost;
    btn.onclick = function(){
      if (!confirm("¿Canjear " + p.cost + " tickets por “" + p.name + "”?")) return;
      S.spent += p.cost; S.redeemed.push(p.name); save(); render();
    };
    r.appendChild(btn); pz.appendChild(r);
  });
  var h = $("hist"); if (!h) return; h.innerHTML = "";
  S.redeemed.forEach(function(n){ var li = document.createElement("li"); li.textContent = "Canjeado: " + n; h.appendChild(li); });
}

function openDay(d){
  var p = PLAN[d-1] || [null, null, 1], cfg = p[3], body = $("dBody");
  $("dNum").textContent = d;
  $("dTitle").textContent = p[0] ? p[0] + " · " + (p[1] || "") : "Juego por definir";
  body.innerHTML = "";

  if (cfg && window.JUEGOS && JUEGOS[cfg.id]) {
    var host = document.createElement("div"); body.appendChild(host);
    try {
      JUEGOS[cfg.id](host, cfg, S.progress[d] || null, {
        tickets: ticketsOf(d),
        save: function(st){ S.progress[d] = st; S.done[d] = !!(st && st.result === "win"); save(); render(); },
        win: function(extra){
          var st = Object.assign({}, extra || {}, {result:"win"});
          S.progress[d] = st; S.done[d] = true; save(); render();
        }
      });
    } catch(e){ host.innerHTML = '<p class="esc-msg err">Error en el juego: ' + e.message + '</p>'; }
    if (TEST) {
      var r = document.createElement("button"); r.type = "button"; r.textContent = "Reiniciar juego (prueba)";
      r.onclick = function(){ delete S.progress[d]; delete S.done[d]; save(); render(); openDay(d); };
      var row = document.createElement("div"); row.className = "row"; row.appendChild(r); body.appendChild(row);
    }
  } else {
    body.innerHTML = '<div class="ph">El minijuego de este día todavía no está preparado.</div><p>Premio por acertar: ' +
      ticketsOf(d) + (ticketsOf(d) === 1 ? " ticket." : " tickets.") + '</p>';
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

load();
render();
snow();