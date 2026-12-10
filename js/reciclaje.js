// reciclaje.js - Módulo de reciclaje y puntos (HU-06 a HU-09) con jQuery + AJAX.
// Todas las peticiones van a api/reciclaje_procesar.php con el campo "accion".
// Requiere abrir el sitio desde XAMPP (http://localhost/...), no con doble clic.
// Va dentro de una función para no chocar con los nombres globales de usuarios.js.

(function () {
  "use strict";

  var API = "../api/reciclaje_procesar.php";
  var NOMBRE_CATEGORIA = { comida: "Comida", papeleria: "Papelería", hogar: "Hogar" };
  var ICONO_CATEGORIA = { comida: "🍽️", papeleria: "📓", hogar: "🏠" };

  /* ---------- Utilidades ---------- */

  // Evita que texto de la base de datos se interprete como HTML
  function esc(t) {
    return String(t === null || t === undefined ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function dos(n) { return n < 10 ? "0" + n : "" + n; }
  function fechaHoy() {
    var d = new Date();
    return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate());
  }
  function fechaCorta(iso) { return iso.substr(8, 2) + "/" + iso.substr(5, 2) + "/" + iso.substr(0, 4); }
  function nombreCategoria(c) { return NOMBRE_CATEGORIA[c] || c; }
  function iconoCategoria(c) { return ICONO_CATEGORIA[c] || "♻️"; }

  function alerta(tipo, html) {
    return '<div class="alert alert-' + tipo + '" role="alert">' + html + "</div>";
  }
  function mostrar(tipo, html) {
    $("#mensaje").html(alerta(tipo, html));
  }
  function mostrarErrores(errores) {
    var items = "";
    for (var i = 0; i < errores.length; i++) { items += "<li>" + esc(errores[i]) + "</li>"; }
    mostrar("danger", "<strong>Revisa estos datos:</strong><ul class=\"mb-0\">" + items + "</ul>");
  }

  // Envía una acción al servidor y devuelve la respuesta a la función alTerminar
  function enviar(datos, alTerminar) {
    $.ajax({ url: API, method: "POST", data: datos, dataType: "json" })
      .done(function (resp) {
        // Si la sesión expiró, se vuelve al login
        if (resp.sesion === false) {
          window.location.href = "login.html";
          return;
        }
        alTerminar(resp);
      })
      .fail(function () {
        alTerminar({ ok: false, mensaje: "No se pudo conectar con el servidor. Revisa que Apache y MySQL estén encendidos en XAMPP." });
      });
  }

  // Llena un <select> con objetos { id, nombre }
  function llenarSelect(id, lista, textoInicial) {
    var $s = $("#" + id).empty();
    $s.append($("<option>").val("").text(textoInicial));
    lista.forEach(function (item) {
      $s.append($("<option>").val(item.id).text(item.nombre));
    });
  }

  function idUrl() { return Number(new URLSearchParams(location.search).get("id")); }

  /* ---------- HU-06: Registrar entrega ---------- */
  function iniciarRegistrar() {
    var materiales = [];
    var centros = [];

    function material(id) {
      for (var i = 0; i < materiales.length; i++) {
        if (Number(materiales[i].id) === Number(id)) { return materiales[i]; }
      }
      return null;
    }

    function vistaPrevia() {
      var kg = parseFloat(String($("#peso").val()).replace(",", "."));
      var m = material($("#material").val());
      var pts = (isNaN(kg) || m === null) ? 0 : Math.round(kg * Number(m.puntos_por_kg));
      $("#vistaPuntos").text(pts);
    }

    // Solo se ofrecen los centros que reciben el material elegido
    function pintarCentros() {
      var elegido = $("#centro").val();
      var matId = Number($("#material").val());
      var lista = centros.filter(function (c) {
        return matId === 0 || c.materiales.indexOf(matId) !== -1;
      });
      llenarSelect("centro", lista, "Selecciona un centro");
      if (lista.some(function (c) { return String(c.id) === String(elegido); })) {
        $("#centro").val(elegido);
      }
    }

    function registrar() {
      var materialId = $("#material").val();
      var peso = String($("#peso").val()).replace(",", ".");
      var kg = parseFloat(peso);
      var centroId = $("#centro").val();
      var fecha = $("#fecha").val();
      var notas = $.trim($("#notas").val());
      var errores = [];

      if (materialId === "") { errores.push("Elige el tipo de material."); }
      if (isNaN(kg) || kg <= 0) { errores.push("Escribe un peso mayor que 0 kg."); }
      else if (kg > 500) { errores.push("El peso máximo por entrega es 500 kg."); }
      if (centroId === "") { errores.push("Elige dónde entregaste el material."); }
      if (fecha === "") { errores.push("Indica la fecha de entrega."); }
      else if (fecha > fechaHoy()) { errores.push("La fecha no puede ser futura."); }
      if (!$("#confirmo").is(":checked")) { errores.push("Marca la confirmación de los datos."); }

      if (errores.length > 0) {
        mostrarErrores(errores);
        return;
      }

      $("#btnRegistrar").prop("disabled", true);
      enviar({
        accion: "registrar_entrega",
        material_id: materialId,
        centro_id: centroId,
        peso: peso,
        fecha: fecha,
        notas: notas
      }, function (resp) {
        $("#btnRegistrar").prop("disabled", false);
        if (!resp.ok) {
          mostrar("danger", esc(resp.mensaje));
          return;
        }
        mostrar("success", esc(resp.mensaje) + ' Puedes ver su estado en el <a href="historial-entregas.html">historial</a>.');
        $("#formEntrega")[0].reset();
        $("#fecha").val(fechaHoy());
        pintarCentros();
        vistaPrevia();
      });
    }

    $("#fecha").val(fechaHoy()).attr("max", fechaHoy());

    enviar({ accion: "datos_entrega" }, function (resp) {
      if (!resp.ok) {
        mostrar("danger", esc(resp.mensaje));
        return;
      }
      materiales = resp.materiales;
      centros = resp.centros;
      llenarSelect("material", materiales, "Selecciona un material");
      pintarCentros();

      var $lista = $("#tarifas").empty();
      materiales.forEach(function (m) {
        $lista.append($("<li>").text(m.nombre + ": " + m.puntos_por_kg + " pts por kg"));
      });
    });

    $("#material").on("change", function () { pintarCentros(); vistaPrevia(); });
    $("#peso").on("input", vistaPrevia);
    $("#formEntrega").on("submit", function (ev) {
      ev.preventDefault();
      registrar();
    });
  }

  /* ---------- HU-07: Historial de entregas ---------- */
  function pintarHistorial() {
    enviar({
      accion: "historial",
      material_id: $("#fMaterial").val(),
      estado: $("#fEstado").val()
    }, function (resp) {
      if (!resp.ok) {
        $("#lista").html('<div class="col-12">' + alerta("danger", esc(resp.mensaje)) + "</div>");
        $("#resumen").empty();
        return;
      }
      var html = "";
      resp.entregas.forEach(function (e) {
        var puntos = e.estado === "Confirmada"
          ? '<span class="pts">+' + e.puntos + " puntos</span>"
          : '<span class="estado estado--pendiente">Pendiente de confirmar</span>';
        html += '<div class="col-12 col-md-6 col-lg-4"><article class="card h-100"><div class="card-body">' +
          '<h3 class="card-title h5">' + esc(e.material) + "</h3>" +
          '<p class="card-text mb-1">' + e.kg + " kg, " + fechaCorta(e.fecha) + "</p>" +
          '<p class="card-text text-muted small mb-2">' + esc(e.centro) + "</p>" +
          (e.notas ? '<p class="card-text small fst-italic">' + esc(e.notas) + "</p>" : "") +
          puntos + "</div></article></div>";
      });
      $("#lista").html(html || '<div class="col-12"><div class="alert alert-secondary">No hay entregas para mostrar.</div></div>');

      var r = resp.resumen;
      $("#resumen").html(r.cantidad > 0
        ? '<div class="alert alert-success">Entregas: <strong>' + r.cantidad + "</strong>. Material: <strong>" +
          Number(r.kg).toFixed(2) + " kg</strong>. Puntos ganados: <strong>" + r.puntos + "</strong>" +
          (r.pendientes > 0 ? ". Por confirmar: <strong>" + r.pendientes + "</strong>" : "") + ".</div>"
        : "");
    });
  }

  function iniciarHistorial() {
    enviar({ accion: "datos_entrega" }, function (resp) {
      if (resp.ok) {
        llenarSelect("fMaterial", resp.materiales, "Todos los materiales");
      }
      pintarHistorial();
    });
    $("#fMaterial, #fEstado").on("change", pintarHistorial);
  }

  /* ---------- HU-08: Mis puntos (saldo calculado) ---------- */
  function iniciarPuntos() {
    enviar({ accion: "resumen_puntos" }, function (resp) {
      if (!resp.ok) {
        $("main").prepend(alerta("danger", esc(resp.mensaje)));
        return;
      }
      $("#saldo").text(resp.saldo);
      $("#ganados").text(resp.ganados);
      $("#gastados").text(resp.gastados);
      $("#nEntregas").text(resp.entregas);
      $("#avisoPendientes").text(resp.pendientes > 0
        ? resp.pendientes + (resp.pendientes === 1 ? " entrega espera" : " entregas esperan") + " confirmación del centro; sus puntos aún no están en tu saldo."
        : "");

      if (resp.proxima === null) {
        $("#meta").html("<p class='mb-0'>Ya puedes canjear cualquier recompensa del catálogo.</p>");
      } else {
        var p = resp.proxima;
        $("#meta").html("<p class='mb-0'><strong>" + esc(p.nombre) + "</strong> cuesta " + p.costo +
          " puntos. Te faltan <strong>" + (p.costo - resp.saldo) + "</strong>.</p>" +
          "<div class='progreso'><div id='barra'></div></div>");
        $("#barra").css("width", Math.max(0, Math.min(100, Math.round(resp.saldo / p.costo * 100))) + "%");
      }

      var htmlE = "";
      resp.ultimas.forEach(function (e) {
        htmlE += "<li>" + esc(e.material) + ", " + Number(e.kg) + " kg (" + fechaCorta(e.fecha) + ") " +
          (e.estado === "Confirmada"
            ? '<span class="pts">+' + e.puntos + "</span>"
            : '<span class="estado estado--pendiente">Pendiente</span>') + "</li>";
      });
      $("#listaEntregas").html(htmlE || "<li class='text-muted'>Todavía no has registrado entregas.</li>");

      var htmlC = "";
      resp.canjes.forEach(function (c) {
        htmlC += "<li>" + esc(c.nombre) + " en " + esc(c.comercio) + " (" + fechaCorta(c.fecha) + ") " +
          "<span class='pts'>-" + c.costo + "</span>" +
          "<br><small class='text-muted'>Código: <span class='codigo-chico'>" + esc(c.codigo) + "</span></small></li>";
      });
      $("#listaCanjes").html(htmlC || "<li class='text-muted'>Todavía no has canjeado recompensas.</li>");
    });
  }

  /* ---------- HU-09: Catálogo de recompensas ---------- */
  function iniciarCatalogo() {
    var recompensas = [];
    var saldo = 0;

    function pintar() {
      var categoria = $("#fCategoria").val();
      var ascendente = $("#ordAsc").is(":checked");
      var soloPuedo = $("#soloPuedo").is(":checked");

      var lista = recompensas.filter(function (r) {
        return (categoria === "" || r.categoria === categoria) && (!soloPuedo || saldo >= Number(r.costo));
      });
      if (!ascendente) { lista = lista.slice().reverse(); }

      var html = "";
      lista.forEach(function (r) {
        var costo = Number(r.costo);
        var alcanza = saldo >= costo;
        html += '<div class="col-sm-6 col-lg-4"><article class="card h-100"><div class="card-body d-flex flex-column">' +
          '<div class="icono">' + iconoCategoria(r.categoria) + "</div>" +
          '<h3 class="card-title h5">' + esc(r.nombre) + "</h3>" +
          '<p class="card-text text-muted mb-1">' + esc(r.comercio) + " (" + esc(nombreCategoria(r.categoria)) + ")</p>" +
          '<p class="mb-1"><span class="pts">' + costo + " puntos</span></p>" +
          '<p class="small text-muted">' + (alcanza ? "Tienes puntos suficientes." : "Te faltan " + (costo - saldo) + " puntos.") + "</p>" +
          '<a class="btn ' + (alcanza ? "btn-warning" : "btn-outline-secondary") + ' mt-auto" href="detalle-recompensa.html?id=' + Number(r.id) + '">Ver detalle</a>' +
          "</div></article></div>";
      });
      $("#rejilla").html(html || '<div class="col-12"><div class="alert alert-secondary">No hay recompensas con esos filtros.</div></div>');
    }

    var opciones = [];
    Object.keys(NOMBRE_CATEGORIA).forEach(function (k) { opciones.push({ id: k, nombre: NOMBRE_CATEGORIA[k] }); });
    llenarSelect("fCategoria", opciones, "Todas las categorías");

    enviar({ accion: "catalogo" }, function (resp) {
      if (!resp.ok) {
        $("#rejilla").html('<div class="col-12">' + alerta("danger", esc(resp.mensaje)) + "</div>");
        return;
      }
      recompensas = resp.recompensas;
      saldo = resp.saldo;
      $("#saldo").text(saldo);
      pintar();
    });

    $("#fCategoria, #ordAsc, #ordDesc, #soloPuedo").on("change", pintar);
  }

  /* ---------- HU-09: Detalle y canje ---------- */
  function iniciarDetalle() {
    var id = idUrl();
    var recompensa = null;
    var saldo = 0;

    function pintarSaldo() {
      var alcanza = saldo >= Number(recompensa.costo);
      $("#saldo").text(saldo);
      $("#btnCanjear").prop("disabled", !alcanza);
      $("#faltan").text(alcanza ? "Tienes puntos suficientes para canjear."
        : "Te faltan " + (Number(recompensa.costo) - saldo) + " puntos. Registra más entregas para llegar.");
    }

    // Vuelve a pedir el saldo (por si cambió desde otra pestaña o dispositivo)
    function refrescarSaldo() {
      enviar({ accion: "detalle_recompensa", id: id }, function (resp) {
        if (resp.ok) {
          saldo = resp.saldo;
          pintarSaldo();
        }
      });
    }

    function canjear() {
      $("#si").prop("disabled", true);
      enviar({ accion: "canjear", id: id }, function (resp) {
        if (!resp.ok) {
          $("#confirmacion").html(alerta("danger", esc(resp.mensaje)));
          refrescarSaldo();
          return;
        }
        saldo = resp.saldo;
        pintarSaldo();
        $("#btnCanjear").prop("disabled", true);
        $("#confirmacion").html('<div class="alert alert-success">' +
          "<strong>Canje realizado.</strong> Presenta este código en " + esc(resp.comercio) + ":" +
          '<p class="codigo mb-1">' + esc(resp.codigo) + "</p>" +
          '<a href="mis-puntos.html">Ver mis puntos</a></div>');
      });
    }

    enviar({ accion: "detalle_recompensa", id: id }, function (resp) {
      if (!resp.ok) {
        $("#contenido").html('<div class="col-12">' + alerta("danger",
          esc(resp.mensaje) + ' <a href="catalogo-recompensas.html">Elige una del catálogo</a>.') + "</div>");
        return;
      }
      recompensa = resp.recompensa;
      saldo = resp.saldo;

      document.title = recompensa.nombre + " - Reciclaje Comunitario";
      $("#icono").text(iconoCategoria(recompensa.categoria));
      $("#nombre").text(recompensa.nombre);
      $("#comercio").text(recompensa.comercio + " (" + nombreCategoria(recompensa.categoria) + ")");
      $("#descripcion").text(recompensa.descripcion || "");
      $("#costo").text(recompensa.costo);
      var $cond = $("#condiciones").empty();
      recompensa.condiciones.forEach(function (c) { $cond.append($("<li>").text(c)); });
      pintarSaldo();
    });

    $("#btnCanjear").on("click", function () {
      $("#confirmacion").html('<div class="alert alert-warning">' +
        "<p>Se descontarán " + esc(recompensa.costo) + " puntos de tu saldo. ¿Confirmas el canje?</p>" +
        '<button type="button" id="si" class="btn btn-primary me-2">Sí, canjear</button>' +
        '<button type="button" id="no" class="btn btn-outline-secondary">Cancelar</button></div>');
      $("#no").on("click", function () { $("#confirmacion").empty(); });
      $("#si").on("click", canjear);
    });
  }

  $(function () {
    switch (document.body.id) {
      case "pagina-registrar": iniciarRegistrar(); break;
      case "pagina-historial": iniciarHistorial(); break;
      case "pagina-puntos": iniciarPuntos(); break;
      case "pagina-catalogo": iniciarCatalogo(); break;
      case "pagina-detalle": iniciarDetalle(); break;
    }
  });
})();
