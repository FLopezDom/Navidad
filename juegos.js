var JUEGOS = {};

(function(){
  /* Sin lista local: todas las palabras se validan contra el diccionario en línea. */
  var SEMILLA = [];

  var memo = {};
  try { memo = JSON.parse(localStorage.getItem("dicCache") || "{}"); } catch(e) {}
  function guardarMemo(){ try { localStorage.setItem("dicCache", JSON.stringify(memo)); } catch(e) {} }

  /* Devuelve una promesa: true = existe en español, false = no existe, null = no se pudo comprobar.
     Consulta el Wiktionary en español y exige que la entrada tenga sección de lengua "es". */
  function esPalabra(w){
    if (SEMILLA.indexOf(w) >= 0) return Promise.resolve(true);
    if (w in memo) return Promise.resolve(memo[w]);
    var url = "https://es.wiktionary.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main" +
      "&formatversion=2&format=json&origin=*&titles=" + encodeURIComponent(w);
    return fetch(url).then(function(r){ if (!r.ok) throw new Error("http"); return r.json(); })
      .then(function(j){
        var pg = j.query && j.query.pages && j.query.pages[0];
        var ok = !!(pg && !pg.missing && !pg.invalid && pg.revisions && pg.revisions[0] &&
          /\{\{\s*lengua\s*\|\s*es\s*\}\}/i.test(pg.revisions[0].slots.main.content));
        memo[w] = ok; guardarMemo();
        return ok;
      })
      .catch(function(){ return null; });
  }

  function el(tag, cls, txt){
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  /* ===== Sopa de letras =====
   cfg: {
     size: 13,
     target: ["NAVIDAD","REGALO","HOGAR","AMOR"],   // visibles
     hidden: "FELIZ"                                // oculta, cuenta para ganar
   } */
JUEGOS.sopa = function(root, cfg, estado, api){
  var size = cfg.size || 13;
  var target = (cfg.target || []).map(function(w){ return w.toUpperCase(); });
  var hidden = (cfg.hidden || "").toUpperCase();
  var todas = target.concat(hidden ? [hidden] : []);
  var won = !!(estado && estado.result === "win");
  var encontradas = (estado && estado.found) ? estado.found.slice() : [];

  function shuffle(a){
    for (var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  var DIRS = [[0,1],[1,0],[1,1],[1,-1],[0,-1],[-1,0],[-1,-1],[-1,1]];

  function colocar(){
    var grid = [];
    for (var r = 0; r < size; r++){ grid[r] = []; for (var c = 0; c < size; c++) grid[r][c] = ""; }

    var puestas = [];
    var orden = shuffle(todas.slice());
    for (var k = 0; k < orden.length; k++){
      var w = orden[k], ok = false;
      for (var intento = 0; intento < 200 && !ok; intento++){
        var dir = DIRS[Math.floor(Math.random() * DIRS.length)];
        var len = w.length;
        var r0 = Math.floor(Math.random() * size);
        var c0 = Math.floor(Math.random() * size);
        var r1 = r0 + dir[0] * (len - 1);
        var c1 = c0 + dir[1] * (len - 1);
        if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size) continue;
        var valida = true;
        for (var i = 0; i < len; i++){
          var rr = r0 + dir[0] * i, cc = c0 + dir[1] * i;
          if (grid[rr][cc] && grid[rr][cc] !== w[i]) { valida = false; break; }
        }
        if (!valida) continue;
        for (var j = 0; j < len; j++){
          var r2 = r0 + dir[0] * j, c2 = c0 + dir[1] * j;
          grid[r2][c2] = w[j];
        }
        puestas.push({ word: w, r0: r0, c0: c0, dr: dir[0], dc: dir[1], len: len });
        ok = true;
      }
    }
    var letras = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";
    for (var r = 0; r < size; r++) for (var c = 0; c < size; c++)
      if (!grid[r][c]) grid[r][c] = letras[Math.floor(Math.random() * letras.length)];
    return { grid: grid, puestas: puestas };
  }

  // La cuadrícula se regenera solo si no se ha ganado aún; si se gana, se conserva el estado.
  var layout = colocar();

  function celdasDe(p){
    var out = [];
    for (var i = 0; i < p.len; i++) out.push([p.r0 + p.dr * i, p.c0 + p.dc * i]);
    return out;
  }
  function clave(a, b){
    var x = a[0] * size + a[1], y = b[0] * size + b[1];
    return x < y ? x + ":" + y : y + ":" + x;
  }
  // Válido si el trazo coincide con alguna palabra (en cualquier sentido) y no estaba ya encontrada.
  function buscar(a, b){
    for (var i = 0; i < layout.puestas.length; i++){
      var p = layout.puestas[i];
      if (p.len < 2) continue;
      var celdas = celdasDe(p);
      var primero = celdas[0], ultimo = celdas[celdas.length - 1];
      var coincideDirecto = (a[0] === primero[0] && a[1] === primero[1] && b[0] === ultimo[0] && b[1] === ultimo[1]);
      var coincideInverso = (a[0] === ultimo[0] && a[1] === ultimo[1] && b[0] === primero[0] && b[1] === primero[1]);
      if ((coincideDirecto || coincideInverso) && encontradas.indexOf(p.word) < 0) return p;
    }
    return null;
  }

  function pintar(){
    root.innerHTML = "";
    var wrap = el("div", "sopa"); root.appendChild(wrap);

    wrap.appendChild(el("p", "esc-ayuda",
      "Encuentra las palabras de la lista. Toca la primera y la última letra de cada palabra. Hay una palabra escondida que también cuenta…"));

    var lista = el("div", "sopa-lista");
    target.forEach(function(w){
      var s = el("span", "sopa-pal" + (encontradas.indexOf(w) >= 0 ? " hecha" : ""), w);
      lista.appendChild(s);
    });
    if (hidden && encontradas.indexOf(hidden) >= 0){
      lista.appendChild(el("span", "sopa-pal hecha oculta", hidden));
    }
    wrap.appendChild(lista);

    var tab = el("div", "sopa-grid");
    tab.style.gridTemplateColumns = "repeat(" + size + ", 1fr)";
    var celdas = [];
    for (var r = 0; r < size; r++) for (var c = 0; c < size; c++){
      var b = el("button", "sopa-celda", layout.grid[r][c]);
      b.type = "button";
      b.dataset.r = r; b.dataset.c = c;
      b.setAttribute("aria-label", "Fila " + (r + 1) + ", columna " + (c + 1) + ": " + layout.grid[r][c]);
      tab.appendChild(b);
      celdas.push(b);
    }
    wrap.appendChild(tab);

    var msg = el("p", "esc-msg", ""); wrap.appendChild(msg);

    if (won){
      msg.textContent = "🎉 ¡Sopa completada! Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets.") + ".";
      msg.className = "esc-msg ok";
    }

    // Marcar las ya encontradas
    encontradas.forEach(function(w){
      var p = layout.puestas.filter(function(x){ return x.word === w; })[0];
      if (!p) return;
      celdasDe(p).forEach(function(rc){
        var b = celdas[rc[0] * size + rc[1]];
        if (b) b.classList.add("hecha");
      });
    });

var inicio = null;

function limpiarSeleccion(){
  celdas.forEach(function(b){ b.classList.remove("sel"); });
}
function celdaEn(x, y){
  var e = document.elementFromPoint(x, y);
  return e && e.closest ? e.closest(".sopa-celda") : null;
}
function rcDe(b){
  return [parseInt(b.dataset.r, 10), parseInt(b.dataset.c, 10)];
}
function marcarTrazo(a, b){
  limpiarSeleccion();
  if (!(a[0] === b[0] || a[1] === b[1] || Math.abs(b[0] - a[0]) === Math.abs(b[1] - a[1]))) return;
  var dr = Math.sign(b[0] - a[0]), dc = Math.sign(b[1] - a[1]);
  var dist = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  for (var i = 0; i <= dist; i++){
    var rr = a[0] + dr * i, cc = a[1] + dc * i;
    if (rr < 0 || rr >= size || cc < 0 || cc >= size) break;
    celdas[rr * size + cc].classList.add("sel");
  }
}
function intentar(a, b){
  var p = buscar(a, b);
  if (p && encontradas.indexOf(p.word) < 0){
    encontradas.push(p.word);
    var gano = encontradas.length === todas.length;
    api.save({found: encontradas.slice(), result: gano ? "win" : ""});
    if (gano) won = true;
    inicio = null;
    pintar();
    return true;
  }
  return false;
}

/* --- Toque simple: primera letra y luego última letra (modo "toca-toca") --- */
var ultimoToque = null;
tab.addEventListener("click", function(e){
  if (won) return;
  var b = e.target.closest(".sopa-celda"); if (!b) return;
  var rc = rcDe(b);
  if (!ultimoToque){
    ultimoToque = rc;
    limpiarSeleccion(); b.classList.add("sel");
    return;
  }
  // Segundo toque: intenta la palabra
  if (!intentar(ultimoToque, rc)){
    // Si no hay palabra entre esos dos, reinicia con el nuevo como primera letra
    ultimoToque = rc;
    limpiarSeleccion(); b.classList.add("sel");
  } else {
    ultimoToque = null;
  }
});

/* --- Arrastre con puntero (ratón o dedo), usando elementFromPoint --- */
var arrastrando = false;
tab.addEventListener("pointerdown", function(e){
  if (won) return;
  var b = e.target.closest(".sopa-celda"); if (!b) return;
  // Solo para dedo/ratón, y solo si queremos arrastre (el click sigue funcionando)
  arrastrando = true;
  ultimoToque = null;
  inicio = rcDe(b);
  limpiarSeleccion();
  b.classList.add("sel");
  if (tab.setPointerCapture){ try { tab.setPointerCapture(e.pointerId); } catch(err){} }
});
tab.addEventListener("pointermove", function(e){
  if (!arrastrando || !inicio || won) return;
  var b = celdaEn(e.clientX, e.clientY); if (!b) return;
  marcarTrazo(inicio, rcDe(b));
});
tab.addEventListener("pointerup", function(e){
  if (!arrastrando || !inicio || won) { arrastrando = false; return; }
  arrastrando = false;
  var b = celdaEn(e.clientX, e.clientY);
  if (b){
    if (intentar(inicio, rcDe(b))) return;
  }
  limpiarSeleccion();
  inicio = null;
});
tab.addEventListener("pointercancel", function(){
  arrastrando = false; inicio = null; limpiarSeleccion();
});

  pintar();
};

  /* ===== De la A a la Z: ir de una palabra a otra cambiando una letra cada vez ===== */
  JUEGOS.escalera = function(root, cfg, estado, api){
    var from = cfg.from, to = cfg.to, max = cfg.tries, n = from.length;
    var rows = (estado && estado.rows) ? estado.rows.slice() : [];
    var result = (estado && estado.result) || "";
    var msg = "", msgCls = "", msgEl = null, busy = false, inputs = [];

    function dif(a, b){ var c = 0; for (var i = 0; i < n; i++) if (a[i] !== b[i]) c++; return c; }
    function decir(t, c){ msg = t; msgCls = c || ""; if (msgEl){ msgEl.textContent = t; msgEl.className = "esc-msg " + msgCls; } }
    function tiles(word, cls){
      var d = el("div", "esc-pal");
      for (var i = 0; i < word.length; i++) d.appendChild(el("div", "tile " + (cls || ""), word[i].toUpperCase()));
      return d;
    }
    function leer(){ return inputs.map(function(i){ return i.value.toLowerCase(); }).join(""); }

    function enviar(){
      if (busy) return;
      var w = leer();
      if (w.length < n) { decir("Rellena los " + n + " huecos.", "err"); return; }
      var prev = rows.length ? rows[rows.length - 1] : from;
      if (dif(prev, w) !== 1) { decir("Cambia exactamente una letra de “" + prev.toUpperCase() + "”.", "err"); return; }
      if (w === from || rows.indexOf(w) >= 0) { decir("Esa palabra ya ha salido. Prueba con otra.", "err"); return; }
      busy = true; decir("Comprobando…", "");
      esPalabra(w).then(function(ok){
        busy = false;
        if (ok === null) { decir("No he podido comprobar la palabra. Revisa la conexión e inténtalo otra vez.", "err"); return; }
        if (!ok) { decir("“" + w.toUpperCase() + "” no aparece como palabra en español. No cuenta como intento.", "err"); return; }
        rows.push(w);
        var st = {rows: rows.slice()};
        if (w === to) st.result = "win"; else if (rows.length >= max) st.result = "fail";
        result = st.result || "";
        msg = ""; msgCls = "";
        api.save(st);
        pintar();
      });
    }

    function pintar(){
      root.innerHTML = ""; inputs = [];
      var w = el("div", "esc"); root.appendChild(w);
      w.appendChild(el("p", "esc-ayuda", "Cambia una letra cada vez, siempre formando una palabra, hasta llegar a la palabra objetivo. Tienes " + max + " intentos."));
      w.appendChild(el("div", "esc-et", "Empiezas en"));
      w.appendChild(tiles(from, ""));
      var activa = result ? -1 : rows.length;
      for (var r = 0; r < max; r++) {
        var row = el("div", "esc-row" + (r < rows.length ? " hecha" : "") + (r === activa ? " activa" : ""));
        var prev = r === 0 ? from : rows[r - 1];
        for (var i = 0; i < n; i++) {
          var inp = document.createElement("input");
          inp.type = "text"; inp.maxLength = 1; inp.autocomplete = "off"; inp.spellcheck = false;
          inp.setAttribute("autocapitalize", "characters");
          inp.setAttribute("aria-label", "Intento " + (r + 1) + ", letra " + (i + 1));
          if (r < rows.length) { inp.value = rows[r][i].toUpperCase(); inp.disabled = true; if (rows[r][i] !== prev[i]) inp.className = "cambio"; }
          else if (r !== activa) inp.disabled = true;
          else inputs.push(inp);
          row.appendChild(inp);
        }
        w.appendChild(row);
      }
      w.appendChild(el("div", "esc-et", "Objetivo"));
      w.appendChild(tiles(to, "meta"));
      msgEl = el("p", "esc-msg " + msgCls, msg);
      msgEl.setAttribute("aria-live", "polite");
      w.appendChild(msgEl);

      if (result === "win") {
        decir("🎉 ¡Conseguido en " + rows.length + (rows.length === 1 ? " intento" : " intentos") + "! Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets."), "ok");
      } else if (result === "fail") {
        var camino = [from].concat(cfg.solution || [], [to]).join(" → ").toUpperCase();
        decir("Se acabaron los intentos. Una solución era: " + camino + ".", "err");
      } else {
        var b = el("button", "primary", "Comprobar"); b.type = "button"; b.onclick = enviar;
        var fila = el("div", "row"); fila.appendChild(b); w.appendChild(fila);
        inputs.forEach(function(inp, i){
          inp.addEventListener("input", function(){
            var v = inp.value.toLowerCase().replace(/[^a-zñ]/g, "");
            inp.value = v.slice(-1).toUpperCase();
            if (inp.value && i < inputs.length - 1) inputs[i + 1].focus();
          });
          inp.addEventListener("keydown", function(e){
            if (e.key === "Backspace" && !inp.value && i > 0) { inputs[i - 1].value = ""; inputs[i - 1].focus(); e.preventDefault(); }
            else if (e.key === "Enter") enviar();
            else if (e.key === "ArrowLeft" && i > 0) inputs[i - 1].focus();
            else if (e.key === "ArrowRight" && i < inputs.length - 1) inputs[i + 1].focus();
          });
          inp.addEventListener("focus", function(){ inp.select(); });
        });
        if (inputs[0]) inputs[0].focus();
      }
    }
    pintar();
  };
})();