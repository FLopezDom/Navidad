/* Minijuegos del calendario.
   Cada juego es una función: JUEGOS.<id>(raiz, config, estado, api)
   - raiz:   elemento donde se dibuja el juego
   - config: datos del juego (definidos en PLAN, en script.js)
   - estado: progreso guardado (o null)
   - api.save(estado): guarda el progreso
   - api.tickets: tickets que da el juego
   Para marcar el día como resuelto: api.save({result:"win", ...}) */
var JUEGOS = {};

(function(){
  /* Palabras de 4 letras que se aceptan al instante (sin consultar internet) */
  var SEMILLA = ("capa copa copo cupo cepa pepa papa pipa pupa popa pata pato gato gata mata mato mapa mama " +
    "casa cosa mesa masa pasa rosa sopa ropa topo tapa tipo pino pico poco loco lana luna cuna cena pena vena " +
    "vela tela lava nada rama cama fama lama cara caro cero ceja coma come como cola cubo cuco palo pelo mano " +
    "malo male mole mula pala pila pilo polo pozo bola bolo boda moda modo lobo lomo").split(" ");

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

  /* ===== Trivia: ejemplo mínimo para probar el circuito de un juego nuevo =====
     Config esperada en PLAN: { id:"trivia", q:"pregunta", options:["A","B","C"], answer:0 } */
  JUEGOS.trivia = function(root, cfg, estado, api){
    root.innerHTML = "";
    var ganado = !!(estado && estado.result === "win");

    root.appendChild(el("p", "esc-ayuda", cfg.q || "Pregunta"));

    if (ganado) {
      root.appendChild(el("p", "esc-msg ok", "¡Acertado! Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets.")));
      return;
    }

    var msg = el("p", "esc-msg", "");
    var opts = el("div", "row");
    (cfg.options || []).forEach(function(op, i){
      var b = el("button", "", op); b.type = "button";
      b.onclick = function(){
        if (i === cfg.answer) {
          api.save({result:"win", choice:i});
          root.innerHTML = "";
          root.appendChild(el("p", "esc-msg ok", "¡Acertado! Has ganado " + api.tickets + (api.tickets === 1 ? " ticket." : " tickets.")));
        } else {
          msg.textContent = "No era esa. Inténtalo otra vez.";
          msg.className = "esc-msg err";
        }
      };
      opts.appendChild(b);
    });
    root.appendChild(opts);
    root.appendChild(msg);
  };
})();