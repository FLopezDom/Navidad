var JUEGOS = {};

(function(){
  function el(tag, cls, txt){
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  /* Pasa a mayúsculas, quita tildes/diéresis y deja la Ñ. */
  function normaliza(w){
    return String(w == null ? "" : w)
      .toUpperCase()
      .replace(/[ÁÀÄÂ]/g, "A")
      .replace(/[ÉÈËÊ]/g, "E")
      .replace(/[ÍÌÏÎ]/g, "I")
      .replace(/[ÓÒÖÔ]/g, "O")
      .replace(/[ÚÙÜÛ]/g, "U")
      .replace(/[^A-ZÑ]/g, "");
  }

  /* ---- Diccionario: comprueba la palabra en el Wiktionary en español ---- */
  var memo = {};
  try {
    localStorage.removeItem("dicCache"); // caché antigua (guardaba también los "no")
    var guardado = JSON.parse(localStorage.getItem("dicCache2") || "{}");
    for (var k in guardado) if (guardado[k] === true) memo[k] = true; // solo se recuerdan las palabras válidas
  } catch(e) {}
  function guardarMemo(){ try { localStorage.setItem("dicCache2", JSON.stringify(memo)); } catch(e) {} }

  var ACENTOS = {a:["á"], e:["é"], i:["í"], o:["ó"], u:["ú","ü"]};
  function poner(s, i, ch){ return s.slice(0, i) + ch + s.slice(i + 1); }

  /* Formas posibles de escribir la palabra, siempre en minúscula: tal cual,
     con una vocal con tilde (o diéresis) y con dos. */
  function variantes(base){
    var b = base.toLowerCase(), pos = [], out = [b];
    for (var i = 0; i < b.length; i++) if (ACENTOS[b[i]]) pos.push(i);
    pos.forEach(function(i){
      ACENTOS[b[i]].forEach(function(ch){ out.push(poner(b, i, ch)); });
    });
    for (var x = 0; x < pos.length; x++) for (var y = x + 1; y < pos.length; y++){
      ACENTOS[b[pos[x]]].forEach(function(c1){
        ACENTOS[b[pos[y]]].forEach(function(c2){ out.push(poner(poner(b, pos[x], c1), pos[y], c2)); });
      });
    }
    return out.slice(0, 48); // la API admite hasta 50 títulos por consulta
  }

  /* Devuelve una promesa: true = existe en español, false = no existe, null = no se pudo comprobar. */
  function esPalabra(w){
    var base = normaliza(w).toLowerCase();
    if (!base) return Promise.resolve(false);
    if (memo[base] === true) return Promise.resolve(true);
    var url = "https://es.wiktionary.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main" +
      "&formatversion=2&format=json&origin=*&redirects=1&titles=" + encodeURIComponent(variantes(base).join("|"));
    return fetch(url).then(function(r){ if (!r.ok) throw new Error("http"); return r.json(); })
      .then(function(j){
        var pgs = (j.query && j.query.pages) || [];
        var ok = pgs.some(function(pg){
          if (!pg || pg.missing || pg.invalid || !pg.revisions || !pg.revisions[0]) return false;
          var m = pg.revisions[0].slots && pg.revisions[0].slots.main;
          return /\{\{\s*lengua\s*\|\s*es\s*\}\}/i.test((m && m.content) || "");
        });
        if (ok){ memo[base] = true; guardarMemo(); }
        return ok;
      })
      .catch(function(){ return null; });
  }

  /* ===== Sopa de letras ===== */
  JUEGOS.sopa = function(root, cfg, estado, api){
    var size = cfg.size || 13;
    var target = (cfg.target || []).map(normaliza);
    var hidden = normaliza(cfg.hidden || "");
    var todas = target.concat(hidden ? [hidden] : []);
    var won = !!(estado && estado.result === "win");
    var encontradas = (estado && estado.found) ? estado.found.map(normaliza) : [];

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

    var layout = colocar();

    function celdasDe(p){
      var out = [];
      for (var i = 0; i < p.len; i++) out.push([p.r0 + p.dr * i, p.c0 + p.dc * i]);
      return out;
    }
    function buscar(a, b){
      for (var i = 0; i < layout.puestas.length; i++){
        var p = layout.puestas[i];
        if (p.len < 2) continue;
        var cs = celdasDe(p);
        var primero = cs[0], ultimo = cs[cs.length - 1];
        var directo = (a[0] === primero[0] && a[1] === primero[1] && b[0] === ultimo[0] && b[1] === ultimo[1]);
        var inverso = (a[0] === ultimo[0] && a[1] === ultimo[1] && b[0] === primero[0] && b[1] === primero[1]);
        if ((directo || inverso) && encontradas.indexOf(p.word) < 0) return p;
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
        lista.appendChild(el("span", "sopa-pal" + (encontradas.indexOf(w) >= 0 ? " hecha" : ""), w));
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

      encontradas.forEach(function(w){
        var p = layout.puestas.filter(function(x){ return x.word === w; })[0];
        if (!p) return;
        celdasDe(p).forEach(function(rc){
          var b = celdas[rc[0] * size + rc[1]];
          if (b) b.classList.add("hecha");
        });
      });

      var inicio = null, ultimoToque = null, arrastrando = false;
      function limpiarSeleccion(){ celdas.forEach(function(b){ b.classList.remove("sel"); }); }
      function celdaEn(x, y){
        var e = document.elementFromPoint(x, y);
        return e && e.closest ? e.closest(".sopa-celda") : null;
      }
      function rcDe(b){ return [parseInt(b.dataset.r, 10), parseInt(b.dataset.c, 10)]; }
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
          inicio = null; ultimoToque = null;
          pintar();
          return true;
        }
        return false;
      }

      /* Toque simple: primera letra, luego última letra */
      var ultimoPuntero = 0;
      function toque(rc){
        var b = celdas[rc[0] * size + rc[1]];
        if (!ultimoToque){ ultimoToque = rc; limpiarSeleccion(); b.classList.add("sel"); return; }
        if (!intentar(ultimoToque, rc)){ ultimoToque = rc; limpiarSeleccion(); b.classList.add("sel"); }
        else { ultimoToque = null; }
      }
      /* El clic solo se usa con teclado (Enter/Espacio); con ratón o dedo ya lo gestiona pointerup */
      tab.addEventListener("click", function(e){
        if (won || Date.now() - ultimoPuntero < 500) return;
        var b = e.target.closest(".sopa-celda"); if (!b) return;
        toque(rcDe(b));
      });

      tab.addEventListener("pointerdown", function(e){
        if (won) return;
        var b = e.target.closest(".sopa-celda"); if (!b) return;
        arrastrando = true; inicio = rcDe(b);
        limpiarSeleccion(); b.classList.add("sel");
        if (tab.setPointerCapture){ try { tab.setPointerCapture(e.pointerId); } catch(err){} }
      });
      tab.addEventListener("pointermove", function(e){
        if (!arrastrando || !inicio || won) return;
        var b = celdaEn(e.clientX, e.clientY); if (!b) return;
        var rcM = rcDe(b);
        if (rcM[0] !== inicio[0] || rcM[1] !== inicio[1]) ultimoToque = null;   // es un arrastre, no un toque
        marcarTrazo(inicio, rcM);
      });
      tab.addEventListener("pointerup", function(e){
        if (!arrastrando || !inicio || won){ arrastrando = false; return; }
        arrastrando = false; ultimoPuntero = Date.now();
        var b = celdaEn(e.clientX, e.clientY);
        var rcU = b ? rcDe(b) : null;
        if (rcU && rcU[0] === inicio[0] && rcU[1] === inicio[1]){ inicio = null; toque(rcU); return; }   // toque simple
        if (rcU && intentar(inicio, rcU)) return;
        limpiarSeleccion(); inicio = null;
      });
      tab.addEventListener("pointercancel", function(){
        arrastrando = false; inicio = null; limpiarSeleccion();
      });
    }
    pintar();
  };

  /* ===== Wordle ===== */
  JUEGOS.wordle = function(root, cfg, estado, api){
    var target = normaliza(cfg.word);
    var n = target.length;
    var max = cfg.tries || 6;
    var won = !!(estado && estado.result === "win");
    var rows = (estado && estado.rows) ? estado.rows.map(normaliza) : [];
    var result = (estado && estado.result) || "";
    var msg = "", msgCls = "", msgEl = null, busy = false;

    function decir(t, c){
      msg = t; msgCls = c || "";
      if (msgEl){ msgEl.textContent = t; msgEl.className = "esc-msg " + msgCls; }
    }

    function evaluar(intento){
      var res = [];
      var resto = target.split("");
      for (var i = 0; i < n; i++) res[i] = "mal";
      for (var i = 0; i < n; i++){
        if (intento[i] === target[i]){ res[i] = "ok"; resto[i] = null; }
      }
      for (var i = 0; i < n; i++){
        if (res[i] === "ok") continue;
        var idx = resto.indexOf(intento[i]);
        if (idx >= 0){ res[i] = "cerca"; resto[idx] = null; }
      }
      return res;
    }

    function filaHTML(word, colores, activa){
      var f = el("div", "wordle-fila" + (activa ? " activa" : ""));
      for (var i = 0; i < n; i++){
        var c = word ? word[i] : "";
        var cls = "wordle-celda";
        if (colores && colores[i]) cls += " " + colores[i];
        f.appendChild(el("div", cls, c));
      }
      return f;
    }

    function pintar(){
      root.innerHTML = ""; busy = false;
      var wrap = el("div", "wordle"); root.appendChild(wrap);

      wrap.appendChild(el("p", "esc-ayuda",
        "Adivina la palabra de " + n + " letras. Tienes " + max + " intentos. Verde = letra y posición correctas; amarillo = la letra está en otra posición; gris = no está. Las tildes no cuentan."));

      if (cfg.showHint !== false){
        wrap.appendChild(el("p", "wordle-pista", "Pista: empieza por “" + target[0] + "” y termina en “" + target[n-1] + "”."));
      }

      var tablero = el("div", "wordle-tablero"); wrap.appendChild(tablero);
      for (var r = 0; r < max; r++){
        var w = rows[r] || "";
        var col = rows[r] ? evaluar(rows[r]) : null;
        tablero.appendChild(filaHTML(w, col, !result && r === rows.length));
      }

      msgEl = el("p", "esc-msg " + msgCls, msg); wrap.appendChild(msgEl);

      if (result === "win"){
        decir("🎉 ¡Acertaste! Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets."), "ok");
      } else if (result === "fail"){
        decir("Se acabaron los intentos. La palabra era “" + target + "”.", "err");
      } else {
        var form = el("div", "wordle-form"); wrap.appendChild(form);
        var inp = document.createElement("input");
        inp.type = "text";
        inp.maxLength = n + 2;
        inp.autocomplete = "off";
        inp.spellcheck = false;
        inp.setAttribute("autocapitalize", "characters");
        inp.setAttribute("aria-label", "Escribe tu intento");
        inp.className = "wordle-input";
        form.appendChild(inp);

        var b = el("button", "primary", "Probar"); b.type = "button";
        form.appendChild(b);

        function enviar(){
          if (busy) return;
          var w = normaliza(inp.value);
          if (w.length !== n){ decir("La palabra debe tener " + n + " letras (sin contar tildes).", "err"); return; }
          if (rows.indexOf(w) >= 0){ decir("Ya has probado esa palabra.", "err"); return; }
          busy = true; decir("Comprobando…", "");
          (w === target ? Promise.resolve(true) : esPalabra(w)).then(function(ok){
            busy = false;
            if (ok === null){ decir("No he podido comprobar la palabra. Revisa la conexión e inténtalo otra vez.", "err"); return; }
            if (!ok){ decir("“" + w + "” no aparece como palabra en español. No cuenta como intento.", "err"); return; }
            rows.push(w);
            var st = {rows: rows.slice()};
            if (w === target) st.result = "win";
            else if (rows.length >= max) st.result = "fail";
            result = st.result || "";
            msg = ""; msgCls = "";
            api.save(st);
            pintar();
          });
        }

        b.onclick = enviar;
        inp.addEventListener("keydown", function(e){ if (e.key === "Enter") enviar(); });
        inp.addEventListener("input", function(){
          inp.value = inp.value.toUpperCase().replace(/[^A-ZÑÁÉÍÓÚÜ]/g, "");
        });
        inp.focus();
      }
    }

    pintar();
  };

  /* ===== De la A a la Z ===== */
  JUEGOS.escalera = function(root, cfg, estado, api){
    var from = normaliza(cfg.from).toLowerCase();
    var to = normaliza(cfg.to).toLowerCase();
    var max = cfg.tries, n = from.length;
    var rows = (estado && estado.rows) ? estado.rows.map(normaliza).map(function(w){ return w.toLowerCase(); }) : [];
    var result = (estado && estado.result) || "";
    var msg = "", msgCls = "", msgEl = null, busy = false, inputs = [];

    function dif(a, b){ var c = 0; for (var i = 0; i < n; i++) if (a[i] !== b[i]) c++; return c; }
    function decir(t, c){ msg = t; msgCls = c || ""; if (msgEl){ msgEl.textContent = t; msgEl.className = "esc-msg " + msgCls; } }
    function tiles(word, cls){
      var d = el("div", "esc-pal");
      for (var i = 0; i < word.length; i++) d.appendChild(el("div", "tile " + (cls || ""), word[i].toUpperCase()));
      return d;
    }
    function leer(){ return inputs.map(function(i){ return normaliza(i.value).toLowerCase(); }).join(""); }

    function enviar(){
      if (busy) return;
      var w = leer();
      if (w.length < n){ decir("Rellena los " + n + " huecos.", "err"); return; }
      var prev = rows.length ? rows[rows.length - 1] : from;
      if (dif(prev, w) !== 1){ decir("Cambia exactamente una letra de “" + prev.toUpperCase() + "”.", "err"); return; }
      if (w === from || rows.indexOf(w) >= 0){ decir("Esa palabra ya ha salido. Prueba con otra.", "err"); return; }
      busy = true; decir("Comprobando…", "");
      (w === to ? Promise.resolve(true) : esPalabra(w)).then(function(ok){
        busy = false;
        if (ok === null){ decir("No he podido comprobar la palabra. Revisa la conexión e inténtalo otra vez.", "err"); return; }
        if (!ok){ decir("“" + w.toUpperCase() + "” no aparece como palabra en español. No cuenta como intento.", "err"); return; }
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
      for (var r = 0; r < max; r++){
        var row = el("div", "esc-row" + (r < rows.length ? " hecha" : "") + (r === activa ? " activa" : ""));
        var prev = r === 0 ? from : rows[r - 1];
        for (var i = 0; i < n; i++){
          var inp = document.createElement("input");
          inp.type = "text"; inp.maxLength = 1; inp.autocomplete = "off"; inp.spellcheck = false;
          inp.setAttribute("autocapitalize", "characters");
          inp.setAttribute("aria-label", "Intento " + (r + 1) + ", letra " + (i + 1));
          if (r < rows.length){ inp.value = rows[r][i].toUpperCase(); inp.disabled = true; if (rows[r][i] !== prev[i]) inp.className = "cambio"; }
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

      if (result === "win"){
        decir("🎉 ¡Conseguido en " + rows.length + (rows.length === 1 ? " intento" : " intentos") + "! Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets."), "ok");
      } else if (result === "fail"){
        var camino = [from].concat(cfg.solution || [], [to]).join(" → ").toUpperCase();
        decir("Se acabaron los intentos. Una solución era: " + camino + ".", "err");
      } else {
        var b = el("button", "primary", "Comprobar"); b.type = "button"; b.onclick = enviar;
        var fila = el("div", "row"); fila.appendChild(b); w.appendChild(fila);
        inputs.forEach(function(inp, i){
          inp.addEventListener("input", function(){
            var v = normaliza(inp.value).toLowerCase();
            inp.value = v.slice(-1).toUpperCase();
            if (inp.value && i < inputs.length - 1) inputs[i + 1].focus();
          });
          inp.addEventListener("keydown", function(e){
            if (e.key === "Backspace" && !inp.value && i > 0){ inputs[i - 1].value = ""; inputs[i - 1].focus(); e.preventDefault(); }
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

  /* ===== Adivina la canción ===== */
  function claveTexto(s){
    return String(s == null ? "" : s).toLowerCase()
      .replace(/ñ/g, "\u0001").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u0001/g, "ñ")
      .replace(/[^a-z0-9ñ]+/g, " ").trim();
  }
  function lev(a, b){
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++){
      cur = [i];
      for (j = 1; j <= b.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j-1] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  /* Acepta: la respuesta exacta, una frase que la contenga, o con una errata pequeña. */
  function coincide(guess, respuestas){
    var g = claveTexto(guess);
    if (!g) return false;
    for (var i = 0; i < respuestas.length; i++){
      var r = respuestas[i];
      if (!r) continue;
      if (g === r) return true;
      if (r.length >= 4 && (" " + g + " ").indexOf(" " + r + " ") >= 0) return true;
      var tol = r.length >= 12 ? 2 : (r.length >= 6 ? 1 : 0);
      if (tol && lev(g, r) <= tol) return true;
    }
    return false;
  }

  JUEGOS.cancion = function(root, cfg, estado, api){
    var max = cfg.maxTries > 0 ? cfg.maxTries : Infinity; // intentos ilimitados (pon maxTries:N para limitarlos)
    var respuestas = (cfg.answers || []).map(claveTexto);
    var hints = cfg.hints || [];
    var guesses = (estado && estado.guesses) ? estado.guesses.slice() : [];
    var result = (estado && estado.result) || "";
    var msg = "", msgCls = "", msgEl = null, playBtn = null, barEl = null, segEl = null;

    var a = document.createElement("audio");
    a.preload = "metadata"; a.src = cfg.audio;
    var dlg = root.closest ? root.closest("dialog") : null;
    if (dlg) dlg.addEventListener("close", function(){ a.pause(); }, {once: true});

    function fallos(){ return result === "win" ? guesses.length - 1 : guesses.length; }
    function limite(){
      if (result || !cfg.segments || !cfg.segments.length) return Infinity;
      return cfg.segments[Math.min(fallos(), cfg.segments.length - 1)];
    }
    function total(){ var l = limite(); return isFinite(l) ? l : (a.duration || 0); }
    function decir(t, c){ msg = t; msgCls = c || ""; if (msgEl){ msgEl.textContent = t; msgEl.className = "esc-msg " + msgCls; } }
    function icono(){ if (playBtn) playBtn.textContent = a.paused ? "▶" : "⏸"; }
    function progreso(){
      var t = total();
      if (barEl) barEl.style.width = (t ? Math.min(100, a.currentTime / t * 100) : 0) + "%";
      if (segEl) segEl.textContent = t ? Math.round(t) + " s" : "";
    }
    a.addEventListener("timeupdate", function(){
      if (a.currentTime >= limite()){ a.pause(); a.currentTime = 0; }
      progreso(); icono();
    });
    a.addEventListener("loadedmetadata", progreso);
    a.addEventListener("pause", icono);
    a.addEventListener("play", icono);
    a.addEventListener("ended", function(){ a.currentTime = 0; progreso(); icono(); });
    a.addEventListener("error", function(){
      decir("No se ha podido cargar el audio (" + cfg.audio + "). Comprueba que el archivo está subido con ese nombre.", "err");
    });

    function alternar(){
      if (a.paused){ if (a.currentTime >= limite()) a.currentTime = 0; var p = a.play(); if (p && p.catch) p.catch(function(){ decir("Tu navegador no ha podido reproducir el audio.", "err"); }); }
      else a.pause();
    }

    function responder(g){
      var k = claveTexto(g);
      for (var i = 0; i < guesses.length; i++) if (claveTexto(guesses[i]) === k){ decir("Esa respuesta ya la has probado.", "err"); return; }
      a.pause(); a.currentTime = 0;
      guesses.push(g);
      var st = {guesses: guesses.slice()};
      if (coincide(g, respuestas)) st.result = "win";
      else if (guesses.length >= max) st.result = "fail";
      result = st.result || "";
      msg = result ? "" : "No es esa. ¡Sigue intentándolo!"; msgCls = result ? "" : "err";
      api.save(st);
      pintar();
    }

    function pintar(){
      root.innerHTML = "";
      var w = el("div", "mus"); root.appendChild(w);
      w.appendChild(el("p", "esc-ayuda", "Escucha el fragmento y adivina la canción. " + (isFinite(max) ? "Tienes " + max + " intentos." : "Puedes intentarlo todas las veces que quieras.") +
        (cfg.segments && !result ? " Cada fallo alarga el fragmento." : "")));

      var pl = el("div", "mus-player"); w.appendChild(pl);
      playBtn = el("button", "mus-play"); playBtn.type = "button"; playBtn.setAttribute("aria-label", "Reproducir o pausar");
      playBtn.onclick = alternar; pl.appendChild(playBtn);
      var barra = el("div", "mus-barra"); barEl = el("div", "mus-prog"); barra.appendChild(barEl); pl.appendChild(barra);
      segEl = el("span", "mus-seg"); pl.appendChild(segEl);
      icono(); progreso();

      var filas = isFinite(max) ? max : guesses.length;
      for (var i = 0; i < filas; i++){
        var txt = guesses[i], bien = (result === "win" && i === guesses.length - 1);
        var f = el("div", "mus-intento" + (txt == null ? " vacio" : bien ? " bien" : " mal"));
        f.appendChild(el("span", "", txt == null ? "Intento " + (i + 1) : txt));
        if (txt != null) f.appendChild(el("span", "", bien ? "✓" : "✗"));
        w.appendChild(f);
      }

      var nPistas = result ? hints.length : Math.min(hints.length, fallos());
      for (var h = 0; h < nPistas; h++) w.appendChild(el("p", "mus-pista", "Pista " + (h + 1) + ": " + hints[h]));

      msgEl = el("p", "esc-msg " + msgCls, msg); msgEl.setAttribute("aria-live", "polite"); w.appendChild(msgEl);
      var sol = (cfg.answers && cfg.answers[0] ? "“" + cfg.answers[0] + "”" : "") + (cfg.artist ? " — " + cfg.artist : "");
      if (result === "win") decir("🎉 ¡Correcto! Era " + sol + ". Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets."), "ok");
      else if (result === "fail") decir("Se acabaron los intentos. Era " + sol + ".", "err");
      else {
        var form = el("div", "mus-form"); w.appendChild(form);
        var inp = document.createElement("input");
        inp.type = "text"; inp.className = "mus-input"; inp.autocomplete = "off"; inp.spellcheck = false;
        inp.placeholder = "Título de la canción"; inp.setAttribute("aria-label", "Tu respuesta");
        form.appendChild(inp);
        var b = el("button", "primary", "Probar"); b.type = "button"; form.appendChild(b);
        function enviar(){ var g = inp.value.trim(); if (!g){ decir("Escribe tu respuesta.", "err"); return; } responder(g); }
        b.onclick = enviar;
        inp.addEventListener("keydown", function(e){ if (e.key === "Enter") enviar(); });
      }
    }
    pintar();
  };

  /* ===== Ahorcado ===== */
  JUEGOS.ahorcado = function(root, cfg, estado, api){
    var palabra = String(cfg.word || "");
    var max = cfg.maxErrors > 0 ? cfg.maxErrors : 6;
    var letras = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("");
    var usadas = (estado && estado.guessed) ? estado.guessed.map(normaliza).filter(Boolean) : [];
    var result = (estado && estado.result) || "";
    var chars = palabra.split("").map(function(c){ return {orig: c, n: normaliza(c)}; });
    var necesarias = [];
    chars.forEach(function(c){ if (c.n && necesarias.indexOf(c.n) < 0) necesarias.push(c.n); });

    function errores(){ return usadas.filter(function(l){ return necesarias.indexOf(l) < 0; }).length; }
    function completa(){ return necesarias.every(function(l){ return usadas.indexOf(l) >= 0; }); }

    function elegir(l){
      if (result || usadas.indexOf(l) >= 0) return;
      usadas.push(l);
      var st = {guessed: usadas.slice()};
      if (completa()) st.result = "win"; else if (errores() >= max) st.result = "fail";
      result = st.result || "";
      api.save(st);
      pintar();
    }

    /* Teclado físico: se escucha mientras el juego está en pantalla */
    function tecla(e){
      if (root.isConnected === false){ quitar(); return; }
      if (result || e.ctrlKey || e.metaKey || e.altKey || !e.key || e.key.length !== 1) return;
      var l = normaliza(e.key);
      if (l.length === 1) elegir(l);
    }
    function quitar(){ window.removeEventListener("keydown", tecla); }
    window.addEventListener("keydown", tecla);
    var dlg = root.closest ? root.closest("dialog") : null;
    if (dlg) dlg.addEventListener("close", quitar, {once: true});

    function pintar(){
      root.innerHTML = "";
      var fallos = errores();
      var w = el("div", "ah"); root.appendChild(w);
      w.appendChild(el("p", "esc-ayuda", "Adivina la palabra eligiendo letras. Puedes fallar hasta " + max + (max === 1 ? " vez." : " veces.")));
      if (cfg.hint) w.appendChild(el("p", "mus-pista", "Pista: " + cfg.hint));

      var vidas = el("div", "ah-vidas"); vidas.setAttribute("aria-label", "Fallos: " + fallos + " de " + max);
      for (var i = 0; i < max; i++) vidas.appendChild(el("span", "ah-vida" + (i < fallos ? " perdida" : "")));
      w.appendChild(vidas);
      w.appendChild(el("div", "ah-fallos", "Fallos: " + fallos + " de " + max));

      var pal = el("div", "ah-palabra"); w.appendChild(pal);
      var grupo = el("div", "ah-grupo"); pal.appendChild(grupo);
      chars.forEach(function(c){
        if (c.n){
          var vis = usadas.indexOf(c.n) >= 0, rev = result === "fail" && !vis;
          grupo.appendChild(el("span", "ah-letra" + (rev ? " rev" : ""), (vis || rev) ? c.orig.toUpperCase() : ""));
        } else if (/\s/.test(c.orig)){
          grupo = el("div", "ah-grupo"); pal.appendChild(grupo);
        } else {
          grupo.appendChild(el("span", "ah-signo", c.orig));
        }
      });

      var tec = el("div", "ah-teclado"); w.appendChild(tec);
      letras.forEach(function(l){
        var b = el("button", "ah-tecla", l); b.type = "button"; b.setAttribute("aria-label", "Letra " + l);
        if (usadas.indexOf(l) >= 0){ b.disabled = true; b.className += necesarias.indexOf(l) >= 0 ? " ok" : " mal"; }
        else if (result) b.disabled = true;
        b.onclick = function(){ elegir(l); };
        tec.appendChild(b);
      });

      var m = el("p", "esc-msg", ""); m.setAttribute("aria-live", "polite"); w.appendChild(m);
      if (result === "win"){
        m.textContent = "🎉 ¡Lo has conseguido! Era “" + palabra.toUpperCase() + "”. Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets.");
        m.className = "esc-msg ok";
      } else if (result === "fail"){
        m.textContent = "Te has quedado sin fallos. La palabra era “" + palabra.toUpperCase() + "”.";
        m.className = "esc-msg err";
      }
    }
    pintar();
  };

  /* ===== Memoria de parejas ===== */
  var SIMBOLOS = ["🎄","🎅","⛄","🎁","🔔","⭐","🦌","🍪","🧦","🕯️","❄️","🍬","🎶","🧣","🥛","🌟"];
  var COLUMNAS = [0, 2, 2, 3, 4, 5, 4, 5, 4, 6, 5, 6, 6, 7, 7, 6, 8]; // columnas según el nº de parejas
  function barajar(a){
    for (var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  JUEGOS.parejas = function(root, cfg, estado, api){
    var pool = (cfg.symbols && cfg.symbols.length) ? cfg.symbols.slice() : SIMBOLOS.slice();
    var pares = Math.max(1, Math.min(16, Math.floor(cfg.pairs || 6), pool.length));
    var vidas = cfg.maxErrors > 0 ? Math.floor(cfg.maxErrors) : Infinity;   // sin maxErrors: fallos ilimitados
    var espera = cfg.mismatchMs >= 0 ? cfg.mismatchMs : 900;                // ms que se ven dos cartas distintas
    var vista = cfg.previewMs > 0 ? cfg.previewMs : 0;                       // ms que se enseñan todas al empezar
    var cols = cfg.cols > 0 ? Math.floor(cfg.cols) : COLUMNAS[pares];

    var guardado = estado && estado.deck && estado.deck.length === pares * 2;
    var deck;
    if (guardado) deck = estado.deck.slice();
    else { var base = barajar(pool.slice()).slice(0, pares); deck = barajar(base.concat(base)); }
    var matched = guardado && estado.matched ? estado.matched.slice() : [];
    var errores = guardado && estado.errors ? estado.errors : 0;
    var result = guardado && estado.result ? estado.result : "";
    var abiertas = [], bloqueado = false, previsualizando = false;
    var cartas = [], vidasEl = null, infoEl = null, msgEl = null;

    function esImagen(s){ return /\.(png|jpe?g|gif|webp|svg)$/i.test(String(s)); }

    function refrescar(){
      var revela = result === "fail" || previsualizando;
      cartas.forEach(function(b, i){
        var par = matched.indexOf(i) >= 0;
        var up = par || abiertas.indexOf(i) >= 0 || revela;
        b.className = "mem-carta" + (up ? " up" : "") + (par ? " par" : "") + (result === "fail" && !par ? " rev" : "");
        b.setAttribute("aria-label", "Carta " + (i + 1) + (up && !esImagen(deck[i]) ? ": " + deck[i] : ""));
      });
      if (vidasEl){
        vidasEl.innerHTML = "";
        for (var v = 0; v < vidas; v++) vidasEl.appendChild(el("span", "ah-vida" + (v < errores ? " perdida" : "")));
      }
      infoEl.textContent = "Parejas: " + (matched.length / 2) + " de " + pares + (isFinite(vidas) ? "" : " · Fallos: " + errores);
      if (result === "win"){
        msgEl.textContent = "🎉 ¡Todas las parejas! Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets.");
        msgEl.className = "esc-msg ok";
      } else if (result === "fail"){
        msgEl.textContent = "Te has quedado sin vidas. Estas eran las parejas.";
        msgEl.className = "esc-msg err";
      }
    }

    function pulsar(i){
      if (result || bloqueado || previsualizando || matched.indexOf(i) >= 0 || abiertas.indexOf(i) >= 0) return;
      abiertas.push(i);
      if (abiertas.length < 2){ refrescar(); return; }
      var a = abiertas[0], b = abiertas[1], st;
      if (deck[a] === deck[b]){
        matched.push(a, b); abiertas = [];
        st = {deck: deck.slice(), matched: matched.slice(), errors: errores};
        if (matched.length === deck.length) st.result = "win";
        result = st.result || "";
        api.save(st); refrescar();
      } else {
        errores++;
        st = {deck: deck.slice(), matched: matched.slice(), errors: errores};
        if (errores >= vidas) st.result = "fail";
        result = st.result || "";
        api.save(st);
        bloqueado = true; refrescar();
        if (!result) setTimeout(function(){ abiertas = []; bloqueado = false; refrescar(); }, espera);
      }
    }

    function pintar(){
      root.innerHTML = "";
      var w = el("div", "mem"); root.appendChild(w);
      w.appendChild(el("p", "esc-ayuda", "Da la vuelta a dos cartas cada vez y encuentra todas las parejas. " +
        (isFinite(vidas) ? "Tienes " + vidas + (vidas === 1 ? " vida" : " vidas") + ": cada pareja que no coincide gasta una." : "No hay límite de fallos.")));
      if (isFinite(vidas)){ vidasEl = el("div", "ah-vidas"); w.appendChild(vidasEl); }
      infoEl = el("div", "mem-info"); w.appendChild(infoEl);

      var grid = el("div", "mem-grid"); grid.style.setProperty("--cols", cols); w.appendChild(grid);
      cartas = deck.map(function(s, i){
        var b = el("button", "mem-carta"); b.type = "button";
        var inner = el("span", "mem-in");
        inner.appendChild(el("span", "mem-dorso", "❄"));
        var cara = el("span", "mem-cara");
        if (esImagen(s)){ var im = document.createElement("img"); im.src = s; im.alt = ""; im.draggable = false; cara.appendChild(im); }
        else cara.textContent = s;
        inner.appendChild(cara); b.appendChild(inner);
        b.onclick = function(){ pulsar(i); };
        grid.appendChild(b);
        return b;
      });
      msgEl = el("p", "esc-msg", ""); msgEl.setAttribute("aria-live", "polite"); w.appendChild(msgEl);

      if (!estado && vista > 0){
        previsualizando = true;
        setTimeout(function(){ previsualizando = false; refrescar(); }, vista);
      }
      refrescar();
    }
    pintar();
  };

  /* ===== Memoria de números ===== */
  JUEGOS.numeros = function(root, cfg, estado, api){
    var digitos = (cfg.digits && cfg.digits.length) ? cfg.digits.map(function(d){ return Math.max(1, Math.floor(d)); }) : [3, 5, 7];
    var N = digitos.length;
    var vidas = cfg.maxErrors > 0 ? Math.floor(cfg.maxErrors) : 1;   // por defecto, un fallo termina el juego
    function segundos(r){
      var s = Array.isArray(cfg.seconds) ? cfg.seconds[Math.min(r, cfg.seconds.length - 1)] : cfg.seconds;
      return s > 0 ? s : 3;
    }
    function generar(d){
      var t = String(1 + Math.floor(Math.random() * 9));
      for (var i = 1; i < d; i++) t += Math.floor(Math.random() * 10);
      return t;
    }

    var ronda = (estado && estado.round) || 0;
    var errores = (estado && estado.errors) || 0;
    var num = (estado && estado.num) || "";
    var result = (estado && estado.result) || "";
    var ultimo = (estado && estado.last) || "";
    var aviso = "", avisoCls = "", msgEl = null, fase = "";
    if (num && num.length !== digitos[ronda]) num = "";
    if (!result && ronda >= N){ result = "win"; api.save({round: ronda, errors: errores, result: "win"}); }
    fase = result ? "final" : (num ? "escribir" : "intro");
    if (fase === "escribir") aviso = "Ya has visto el número de esta ronda: escríbelo de memoria.";

    function decir(t, c){ aviso = t; avisoCls = c || ""; if (msgEl){ msgEl.textContent = t; msgEl.className = "esc-msg " + avisoCls; } }

    function empezar(){
      num = generar(digitos[ronda]);
      api.save({round: ronda, errors: errores, num: num});
      aviso = ""; avisoCls = ""; fase = "ver"; pintar();
      setTimeout(function(){ if (fase === "ver" && !result){ fase = "escribir"; pintar(); } }, segundos(ronda) * 1000);
    }

    function comprobar(valor){
      if (valor.length !== digitos[ronda]){ decir("Escribe las " + digitos[ronda] + " cifras.", "err"); return; }
      if (valor === num){
        ronda++; num = "";
        if (ronda >= N){ result = "win"; api.save({round: ronda, errors: errores, result: "win"}); fase = "final"; }
        else { api.save({round: ronda, errors: errores, num: ""}); aviso = "✓ ¡Correcto!"; avisoCls = "ok"; fase = "intro"; }
      } else {
        var era = num; errores++;
        if (errores >= vidas){
          result = "fail"; ultimo = era; num = "";
          api.save({round: ronda, errors: errores, result: "fail", last: era}); fase = "final";
        } else {
          num = ""; api.save({round: ronda, errors: errores, num: ""});
          var q = vidas - errores;
          aviso = "✗ No era ese: era " + era + ". Te quedan " + q + (q === 1 ? " vida." : " vidas."); avisoCls = "err"; fase = "intro";
        }
      }
      pintar();
    }

    function pintar(){
      root.innerHTML = "";
      var w = el("div", "nm"); root.appendChild(w);
      w.appendChild(el("p", "esc-ayuda", "Verás un número durante unos segundos. Cuando desaparezca, escríbelo. Hay " + N + (N === 1 ? " ronda" : " rondas") + "." +
        (vidas === 1 ? " Un fallo y se acaba." : "")));

      var pts = el("div", "nm-puntos"); w.appendChild(pts);
      for (var r = 0; r < N; r++) pts.appendChild(el("span", "nm-punto" + (r < ronda ? " hecha" : (r === ronda && !result ? " actual" : ""))));
      if (vidas > 1){
        var v = el("div", "ah-vidas"); w.appendChild(v);
        for (var k = 0; k < vidas; k++) v.appendChild(el("span", "ah-vida" + (k < errores ? " perdida" : "")));
      }

      if (fase === "intro"){
        w.appendChild(el("p", "nm-info", "Ronda " + (ronda + 1) + " de " + N + ": " + digitos[ronda] + " dígitos, " + segundos(ronda) + " s para memorizarlos."));
        var b = el("button", "primary", "Empezar ronda"); b.type = "button"; b.onclick = empezar; w.appendChild(b);
      } else if (fase === "ver"){
        w.appendChild(el("p", "nm-info", "Ronda " + (ronda + 1) + " de " + N + ". ¡Memoriza!"));
        var c = el("div", "nm-cifras"); w.appendChild(c);
        for (var i = 0; i < num.length; i++) c.appendChild(el("div", "nm-cifra", num[i]));
        var barra = el("div", "nm-barra"), prog = el("div", "nm-prog");
        prog.style.animationDuration = segundos(ronda) + "s"; barra.appendChild(prog); w.appendChild(barra);
      } else if (fase === "escribir"){
        w.appendChild(el("p", "nm-info", "Ronda " + (ronda + 1) + " de " + N + ". Escribe el número de " + digitos[ronda] + " cifras."));
        var f = el("div", "nm-form"); w.appendChild(f);
        var inp = document.createElement("input");
        inp.type = "text"; inp.className = "nm-input"; inp.maxLength = digitos[ronda];
        inp.setAttribute("inputmode", "numeric"); inp.setAttribute("pattern", "[0-9]*");
        inp.autocomplete = "off"; inp.setAttribute("aria-label", "Número que has visto");
        f.appendChild(inp);
        var ok = el("button", "primary", "Comprobar"); ok.type = "button"; f.appendChild(ok);
        inp.addEventListener("input", function(){ inp.value = inp.value.replace(/\D/g, ""); });
        inp.addEventListener("keydown", function(e){ if (e.key === "Enter") comprobar(inp.value); });
        ok.onclick = function(){ comprobar(inp.value); };
        setTimeout(function(){ if (inp.focus) inp.focus(); }, 0);
      }

      msgEl = el("p", "esc-msg " + avisoCls, aviso); msgEl.setAttribute("aria-live", "polite"); w.appendChild(msgEl);
      if (fase === "final"){
        if (result === "win") decir("🎉 ¡Has superado todas las rondas! Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets."), "ok");
        else decir("Has fallado en la ronda " + (ronda + 1) + (ultimo ? ": el número era " + ultimo + "." : "."), "err");
      }
    }
    pintar();
  };

  /* ===== Memoria de patrón en casillero ===== */
  JUEGOS.casillas = function(root, cfg, estado, api){
    var cantidades = (cfg.cells && cfg.cells.length) ? cfg.cells.map(function(c){ return Math.max(1, Math.floor(c)); }) : [3, 5, 7];
    var N = cantidades.length;
    var vidas = cfg.maxErrors > 0 ? Math.floor(cfg.maxErrors) : 1;   // por defecto, un fallo termina el juego

    function porRonda(v, r, def){
      if (Array.isArray(v)) return v.length ? v[Math.min(r, v.length - 1)] : def;
      return v != null ? v : def;
    }
    function segundos(r){ var s = porRonda(cfg.seconds, r, 3); return s > 0 ? s : 3; }
    /* grid: 4 = tablero de 4x4; "5x3" = 5 columnas y 3 filas */
    function dims(r){
      var g = porRonda(cfg.grid, r, 3), m = /^\s*(\d+)\s*[x×]\s*(\d+)\s*$/i.exec(String(g));
      var c = m ? parseInt(m[1], 10) : Math.floor(Number(g));
      var f = m ? parseInt(m[2], 10) : Math.floor(Number(g));
      if (!(c >= 1)) c = 3; if (!(f >= 1)) f = 3;
      if (c * f < 2) c = 2;
      return {c: c, f: f};
    }
    function cuantas(r){ var d = dims(r); return Math.min(cantidades[r], d.c * d.f - 1); }
    function generar(r){
      var d = dims(r), idx = [];
      for (var i = 0; i < d.c * d.f; i++) idx.push(i);
      return barajar(idx).slice(0, cuantas(r)).sort(function(a, b){ return a - b; });
    }

    var ronda = (estado && estado.round) || 0;
    var errores = (estado && estado.errors) || 0;
    var pat = (estado && estado.pat) ? estado.pat.slice() : [];
    var result = (estado && estado.result) || "";
    var ultimo = (estado && estado.last) || null;
    var sel = [], aviso = "", avisoCls = "", msgEl = null, infoSel = null, celdas = [], fase = "";
    if (pat.length && (ronda >= N || pat.length !== cuantas(ronda))) pat = [];
    if (!result && ronda >= N){ result = "win"; api.save({round: ronda, errors: errores, result: "win"}); }
    fase = result ? "final" : (pat.length ? "escribir" : "intro");
    if (fase === "escribir") aviso = "Ya has visto el patrón de esta ronda: márcalo de memoria.";

    function decir(t, c){ aviso = t; avisoCls = c || ""; if (msgEl){ msgEl.textContent = t; msgEl.className = "esc-msg " + avisoCls; } }

    function empezar(){
      pat = generar(ronda);
      api.save({round: ronda, errors: errores, pat: pat.slice()});
      aviso = ""; avisoCls = ""; sel = []; fase = "ver"; pintar();
      setTimeout(function(){ if (fase === "ver" && !result){ fase = "escribir"; pintar(); } }, segundos(ronda) * 1000);
    }

    function comprobar(){
      var n = pat.length;
      if (sel.length !== n){ decir("Marca exactamente " + n + (n === 1 ? " casilla." : " casillas."), "err"); return; }
      var bien = sel.every(function(i){ return pat.indexOf(i) >= 0; });
      if (bien){
        ronda++; pat = []; sel = [];
        if (ronda >= N){ result = "win"; api.save({round: ronda, errors: errores, result: "win"}); fase = "final"; }
        else { api.save({round: ronda, errors: errores, pat: []}); aviso = "✓ ¡Correcto!"; avisoCls = "ok"; fase = "intro"; }
      } else {
        errores++;
        if (errores >= vidas){
          result = "fail"; ultimo = {pat: pat.slice(), sel: sel.slice()};
          api.save({round: ronda, errors: errores, result: "fail", last: ultimo}); fase = "final";
        } else {
          pat = []; sel = []; api.save({round: ronda, errors: errores, pat: []});
          var q = vidas - errores;
          aviso = "✗ Ese no era el patrón. Te quedan " + q + (q === 1 ? " vida." : " vidas."); avisoCls = "err"; fase = "intro";
        }
      }
      pintar();
    }

    function marcar(i){
      var k = sel.indexOf(i);
      if (k >= 0) sel.splice(k, 1);
      else if (sel.length >= pat.length){ decir("Ya has marcado " + pat.length + ". Quita alguna para cambiarla.", "err"); return; }
      else sel.push(i);
      if (aviso){ decir("", ""); }
      celdas.forEach(function(c, j){ c.className = "pt-celda" + (sel.indexOf(j) >= 0 ? " sel" : ""); });
      if (infoSel) infoSel.textContent = "Marcadas: " + sel.length + " de " + pat.length;
    }

    function tablero(modo){
      var d = dims(ronda), t = el("div", "pt-tablero");
      t.style.setProperty("--cols", d.c);
      celdas = [];
      for (var i = 0; i < d.c * d.f; i++){
        (function(i){
          var interactiva = modo === "escribir";
          var c = el(interactiva ? "button" : "div", "pt-celda");
          if (interactiva){ c.type = "button"; c.onclick = function(){ marcar(i); }; }
          var enPat = (modo === "final" && ultimo ? ultimo.pat : pat).indexOf(i) >= 0;
          var enSel = modo === "final" && ultimo ? ultimo.sel.indexOf(i) >= 0 : sel.indexOf(i) >= 0;
          var est = "", txt = "";
          if (modo === "ver" && enPat) est = " on";
          else if (modo === "escribir" && enSel) est = " sel";
          else if (modo === "final"){
            if (enPat && enSel){ est = " ok"; txt = "✓"; }
            else if (enPat){ est = " miss"; txt = "●"; }
            else if (enSel){ est = " bad"; txt = "✗"; }
          }
          c.className = "pt-celda" + est; c.textContent = txt;
          c.setAttribute("aria-label", "Fila " + (Math.floor(i / d.c) + 1) + ", columna " + (i % d.c + 1));
          celdas.push(c); t.appendChild(c);
        })(i);
      }
      return t;
    }

    function pintar(){
      root.innerHTML = "";
      var w = el("div", "nm"); root.appendChild(w);
      w.appendChild(el("p", "esc-ayuda", "Verás unas casillas marcadas durante unos segundos. Cuando desaparezcan, marca las mismas. Hay " + N + (N === 1 ? " ronda" : " rondas") + "." +
        (vidas === 1 ? " Un fallo y se acaba." : "")));
      var pts = el("div", "nm-puntos"); w.appendChild(pts);
      for (var r = 0; r < N; r++) pts.appendChild(el("span", "nm-punto" + (r < ronda ? " hecha" : (r === ronda && !result ? " actual" : ""))));
      if (vidas > 1){
        var v = el("div", "ah-vidas"); w.appendChild(v);
        for (var k = 0; k < vidas; k++) v.appendChild(el("span", "ah-vida" + (k < errores ? " perdida" : "")));
      }
      infoSel = null;
      var d = dims(ronda);
      if (fase === "intro"){
        w.appendChild(el("p", "nm-info", "Ronda " + (ronda + 1) + " de " + N + ": tablero de " + d.c + "×" + d.f + ", " + cuantas(ronda) + " casillas, " + segundos(ronda) + " s para memorizarlas."));
        var b = el("button", "primary", "Empezar ronda"); b.type = "button"; b.onclick = empezar; w.appendChild(b);
      } else if (fase === "ver"){
        w.appendChild(el("p", "nm-info", "Ronda " + (ronda + 1) + " de " + N + ". ¡Memoriza las casillas rojas!"));
        w.appendChild(tablero("ver"));
        var barra = el("div", "nm-barra"), prog = el("div", "nm-prog");
        prog.style.animationDuration = segundos(ronda) + "s"; barra.appendChild(prog); w.appendChild(barra);
      } else if (fase === "escribir"){
        w.appendChild(el("p", "nm-info", "Ronda " + (ronda + 1) + " de " + N + ". Marca las casillas que has visto."));
        w.appendChild(tablero("escribir"));
        infoSel = el("div", "mem-info", "Marcadas: " + sel.length + " de " + pat.length); w.appendChild(infoSel);
        var ok = el("button", "primary", "Comprobar"); ok.type = "button"; ok.onclick = comprobar; w.appendChild(ok);
      } else if (fase === "final" && result === "fail" && ultimo){
        w.appendChild(tablero("final"));
        w.appendChild(el("div", "mem-info", "✓ acertada · ● te faltó · ✗ de más"));
      }
      msgEl = el("p", "esc-msg " + avisoCls, aviso); msgEl.setAttribute("aria-live", "polite"); w.appendChild(msgEl);
      if (fase === "final"){
        if (result === "win") decir("🎉 ¡Has superado todas las rondas! Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets."), "ok");
        else decir("Has fallado en la ronda " + (ronda + 1) + ".", "err");
      }
    }
    pintar();
  };
})();