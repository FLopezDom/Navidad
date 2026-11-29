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

      tab.addEventListener("click", function(e){
        if (won) return;
        var b = e.target.closest(".sopa-celda"); if (!b) return;
        var rc = rcDe(b);
        if (!ultimoToque){ ultimoToque = rc; limpiarSeleccion(); b.classList.add("sel"); return; }
        if (!intentar(ultimoToque, rc)){ ultimoToque = rc; limpiarSeleccion(); b.classList.add("sel"); }
        else { ultimoToque = null; }
      });

      tab.addEventListener("pointerdown", function(e){
        if (won) return;
        var b = e.target.closest(".sopa-celda"); if (!b) return;
        arrastrando = true; ultimoToque = null; inicio = rcDe(b);
        limpiarSeleccion(); b.classList.add("sel");
        if (tab.setPointerCapture){ try { tab.setPointerCapture(e.pointerId); } catch(err){} }
      });
      tab.addEventListener("pointermove", function(e){
        if (!arrastrando || !inicio || won) return;
        var b = celdaEn(e.clientX, e.clientY); if (!b) return;
        marcarTrazo(inicio, rcDe(b));
      });
      tab.addEventListener("pointerup", function(e){
        if (!arrastrando || !inicio || won){ arrastrando = false; return; }
        arrastrando = false;
        var b = celdaEn(e.clientX, e.clientY);
        if (b && intentar(inicio, rcDe(b))) return;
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
})();