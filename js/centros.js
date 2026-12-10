// centros.js - Módulo de centros de acopio (HU-10 a HU-12) con jQuery + AJAX:
// directorio, detalle, registro/edición, panel del encargado y rutas.
// Todas las peticiones van a api/centros_procesar.php con el campo "accion".
// Requiere abrir el sitio desde XAMPP (http://localhost/...), no con doble clic.
// Va dentro de una función para no chocar con los nombres globales de usuarios.js.

(function () {
  "use strict";

  var API = "../api/centros_procesar.php";

  /* ---------- Utilidades ---------- */

  // Evita que texto de la base de datos se interprete como HTML
  function esc(t) {
    return String(t === null || t === undefined ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function fechaCorta(iso) { return iso.substr(8, 2) + "/" + iso.substr(5, 2) + "/" + iso.substr(0, 4); }
  function idUrl() { return Number(new URLSearchParams(location.search).get("id")); }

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

  // Etiquetas (chips) a partir de una lista de textos u objetos { nombre }
  function etiquetas(lista) {
    var html = "";
    lista.forEach(function (x) {
      html += '<span class="etiqueta">' + esc(typeof x === "string" ? x : x.nombre) + "</span>";
    });
    return html;
  }

  /* ---------- HU-10: Directorio de centros ---------- */
  function iniciarCentros() {
    var temporizador = null;

    function pintar() {
      enviar({
        accion: "listar_centros",
        q: $.trim($("#buscar").val()),
        zona_id: $("#zona").val(),
        material_id: $("#material").val()
      }, function (resp) {
        if (!resp.ok) {
          $("#lista").html('<div class="col-12">' + alerta("danger", esc(resp.mensaje)) + "</div>");
          $("#total").text("");
          return;
        }
        var html = "";
        resp.centros.forEach(function (c) {
          html += '<div class="col-sm-6 col-lg-4"><article class="card h-100"><div class="card-body d-flex flex-column">' +
            '<h2 class="h5 card-title">' + esc(c.nombre) + "</h2>" +
            '<p class="zona mb-1">' + esc(c.zona) + "</p>" +
            '<p class="mb-2">' + esc(c.horario) + "</p>" +
            '<div class="mb-3">' + etiquetas(c.materiales) + "</div>" +
            '<a class="btn btn-primary mt-auto" href="centro-detalle.html?id=' + Number(c.id) + '">Ver detalle</a>' +
            "</div></article></div>";
        });
        var n = resp.centros.length;
        $("#total").text(n + (n === 1 ? " centro encontrado" : " centros encontrados"));
        $("#lista").html(n > 0 ? html :
          '<div class="col-12"><div class="alert alert-secondary">No hay centros con esos filtros. Prueba quitar alguno.</div></div>');
      });
    }

    enviar({ accion: "catalogos" }, function (resp) {
      if (resp.ok) {
        llenarSelect("zona", resp.zonas, "Todas las zonas");
        llenarSelect("material", resp.materiales, "Todos los materiales");
        // Solo el administrador registra centros; el panel es para encargados y administrador
        $("#btnRegistrarCentro").prop("hidden", resp.rol !== "administrador");
        $("#btnPanel").prop("hidden", resp.rol !== "administrador" && resp.rol !== "encargado");
      }
      pintar();
    });

    // Se espera un momento al escribir para no consultar con cada tecla
    $("#buscar").on("input", function () {
      clearTimeout(temporizador);
      temporizador = setTimeout(pintar, 250);
    });
    $("#zona, #material").on("change", pintar);
  }

  /* ---------- Detalle de un centro ---------- */
  function iniciarDetalleCentro() {
    var $cont = $("#detalle");

    enviar({ accion: "detalle_centro", id: idUrl() }, function (resp) {
      if (!resp.ok) {
        $cont.html(alerta("danger", esc(resp.mensaje) + ' <a href="centros.html">Volver al directorio</a>.'));
        return;
      }
      var c = resp.centro;
      document.title = c.nombre + " - Reciclaje Comunitario";
      var mapa = "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(c.nombre + ", " + c.direccion + ", " + c.zona);

      $cont.html(
        "<h1>" + esc(c.nombre) + '</h1><p class="zona">' + esc(c.zona) + "</p>" +
        '<div id="mensaje"></div>' +
        '<div class="card card-body mb-3"><dl class="row mb-0">' +
        '<dt class="col-sm-3">Horario</dt><dd class="col-sm-9">' + esc(c.horario) + "</dd>" +
        '<dt class="col-sm-3">Ubicación</dt><dd class="col-sm-9">' + esc(c.direccion) + "</dd>" +
        '<dt class="col-sm-3">Teléfono</dt><dd class="col-sm-9">' + esc(c.telefono) + "</dd>" +
        '<dt class="col-sm-3">Materiales aceptados</dt><dd class="col-sm-9 mb-0">' + etiquetas(c.materiales) + "</dd>" +
        "</dl></div>" +
        '<a class="btn btn-primary me-2 mb-2" href="' + mapa + '" target="_blank" rel="noopener">Ver en el mapa</a>' +
        (resp.permisos.editar
          ? '<a class="btn btn-outline-secondary me-2 mb-2" href="centro-form.html?id=' + Number(c.id) + '">Editar centro</a>' : "") +
        (resp.permisos.eliminar
          ? '<button type="button" id="btnEliminar" class="btn btn-outline-danger me-2 mb-2">Desactivar centro</button>' : "") +
        '<a class="btn btn-outline-secondary mb-2" href="centros.html">Volver al directorio</a>');

      $("#btnEliminar").on("click", function () {
        if (!window.confirm("¿Desactivar \"" + c.nombre + "\"? Dejará de aparecer en el directorio.")) {
          return;
        }
        enviar({ accion: "eliminar_centro", id: c.id }, function (r) {
          if (r.ok) {
            window.location.href = "centros.html";
          } else {
            mostrar("danger", esc(r.mensaje));
          }
        });
      });
    });
  }

  /* ---------- HU-11: Registrar o editar un centro ---------- */
  function iniciarFormCentro() {
    var id = idUrl();           // 0 cuando se registra un centro nuevo
    var editando = id > 0;

    // Muestra el aviso y oculta el formulario
    function bloquear(texto) {
      $("#formCentro").hide();
      mostrar("warning", esc(texto) + ' <a href="centros.html">Volver al directorio</a>.');
    }

    enviar({ accion: "catalogos" }, function (cat) {
      if (!cat.ok) {
        bloquear(cat.mensaje);
        return;
      }
      if (cat.rol === "") {
        window.location.href = "login.html";
        return;
      }
      if (!editando && cat.rol !== "administrador") {
        bloquear("Solo el administrador puede registrar centros nuevos.");
        return;
      }

      llenarSelect("zona", cat.zonas, "Selecciona una zona");

      var checks = "";
      cat.materiales.forEach(function (m) {
        checks += '<div class="form-check form-check-inline">' +
          '<input class="form-check-input" type="checkbox" name="materiales" id="mat' + Number(m.id) + '" value="' + Number(m.id) + '">' +
          '<label class="form-check-label" for="mat' + Number(m.id) + '">' + esc(m.nombre) + "</label></div>";
      });
      $("#materiales").html(checks);

      // Quién encarga el centro solo lo define el administrador
      if (cat.rol === "administrador") {
        var enc = "";
        cat.encargados.forEach(function (e) {
          enc += '<div class="form-check form-check-inline">' +
            '<input class="form-check-input" type="checkbox" name="encargados" id="enc' + Number(e.id) + '" value="' + Number(e.id) + '">' +
            '<label class="form-check-label" for="enc' + Number(e.id) + '">' + esc(e.nombre) + "</label></div>";
        });
        $("#encargados").html(enc || '<span class="text-muted">No hay personas con rol de encargado.</span>');
        $("#bloqueEncargados").prop("hidden", false);
      }

      if (!editando) { return; }

      $("#titulo").text("Editar centro de acopio");
      enviar({ accion: "detalle_centro", id: id }, function (resp) {
        if (!resp.ok) {
          bloquear(resp.mensaje);
          return;
        }
        if (!resp.permisos.editar) {
          bloquear("No tienes permiso para editar este centro.");
          return;
        }
        var c = resp.centro;
        $("#nombre").val(c.nombre);
        $("#zona").val(c.zona_id);
        $("#direccion").val(c.direccion);
        $("#telefono").val(c.telefono);
        $("#horario").val(c.horario);
        c.materiales.forEach(function (m) { $("#mat" + Number(m.id)).prop("checked", true); });
        (c.encargados || []).forEach(function (e) { $("#enc" + Number(e)).prop("checked", true); });
      });
    });

    function valoresMarcados(nombre) {
      return $("input[name='" + nombre + "']:checked").map(function () { return $(this).val(); }).get();
    }

    $("#formCentro").on("submit", function (ev) {
      ev.preventDefault();
      var nombre = $.trim($("#nombre").val());
      var zona = $("#zona").val();
      var direccion = $.trim($("#direccion").val());
      var telefono = $.trim($("#telefono").val());
      var horario = $.trim($("#horario").val());
      var materiales = valoresMarcados("materiales");
      var errores = [];

      if (nombre.length < 3) { errores.push("Escribe el nombre del centro (mínimo 3 letras)."); }
      if (zona === "") { errores.push("Selecciona la zona."); }
      if (direccion.length < 5) { errores.push("Escribe la dirección o señas del centro."); }
      if (!/^[0-9+\- ]{8,15}$/.test(telefono)) { errores.push("El teléfono debe tener entre 8 y 15 números."); }
      if (horario === "") { errores.push("Indica el horario de atención."); }
      if (materiales.length === 0) { errores.push("Marca al menos un material aceptado."); }

      if (errores.length > 0) {
        mostrarErrores(errores);
        return;
      }

      $("#formCentro button[type=submit]").prop("disabled", true);
      enviar({
        accion: editando ? "editar_centro" : "crear_centro",
        id: id,
        nombre: nombre,
        zona_id: zona,
        direccion: direccion,
        telefono: telefono,
        horario: horario,
        materiales: materiales,
        encargados: valoresMarcados("encargados")
      }, function (resp) {
        if (resp.ok) {
          window.location.href = "centros.html";
          return;
        }
        $("#formCentro button[type=submit]").prop("disabled", false);
        mostrar("danger", esc(resp.mensaje));
      });
    });
  }

  /* ---------- HU-12: Panel del encargado ---------- */
  function iniciarPanel() {

    function pintar() {
      var centroId = $("#centro").val();
      if (!centroId) { return; }
      enviar({ accion: "entregas_centro", centro_id: centroId, estado: $("#fEstado").val() }, function (resp) {
        if (!resp.ok) {
          $("#tabla").html('<tr><td colspan="6">' + alerta("danger", esc(resp.mensaje)) + "</td></tr>");
          return;
        }
        var html = "";
        resp.entregas.forEach(function (e) {
          var pendiente = e.estado === "Pendiente";
          html += "<tr><td>" + fechaCorta(e.fecha) + "</td><td>" + esc(e.persona) + "</td><td>" + esc(e.material) +
            "</td><td>" + e.kg + " kg</td>" +
            "<td>" + (pendiente ? '<span class="text-muted">' + e.puntos_estimados + " (a asignar)</span>" : "<strong>" + e.puntos + "</strong>") + "</td><td>" +
            (pendiente
              ? '<button type="button" class="btn btn-sm btn-primary" data-id="' + Number(e.id) + '" data-persona="' + esc(e.persona) +
                '" data-puntos="' + e.puntos_estimados + '">Confirmar entrega</button>'
              : '<span class="etiqueta etiqueta--ok">Confirmada</span>') +
            "</td></tr>";
        });
        $("#resumen").text(resp.pendientes + (resp.pendientes === 1 ? " entrega por confirmar" : " entregas por confirmar"));
        // Mantiene al día el contador del desplegable (solo si la lista no está filtrada por "confirmadas")
        if ($("#fEstado").val() !== "Confirmada") {
          var $op = $("#centro option:selected");
          $op.text($op.attr("data-nombre") + " (" + resp.pendientes + " por confirmar)");
        }
        $("#tabla").html(html || '<tr><td colspan="6" class="text-muted">Este centro no tiene entregas para mostrar.</td></tr>');
      });
    }

    enviar({ accion: "mis_centros" }, function (resp) {
      if (!resp.ok) {
        $("#panel").hide();
        mostrar("warning", esc(resp.mensaje) + ' <a href="centros.html">Ir al directorio</a>.');
        return;
      }
      if (resp.centros.length === 0) {
        $("#panel").hide();
        mostrar("info", "Todavía no tienes centros asignados. Pídele al administrador que te asigne uno.");
        return;
      }
      var $sel = $("#centro").empty();
      resp.centros.forEach(function (c) {
        $sel.append($("<option>").val(c.id).attr("data-nombre", c.nombre).text(c.nombre + " (" + c.pendientes + " por confirmar)"));
      });
      pintar();
    });

    $("#tabla").on("click", "button[data-id]", function () {
      var $btn = $(this);
      var persona = $btn.attr("data-persona");
      var puntos = $btn.attr("data-puntos");
      if (!window.confirm("¿Confirmar la entrega de " + persona + "? Se le asignarán " + puntos + " puntos.")) {
        return;
      }
      $btn.prop("disabled", true);
      enviar({ accion: "confirmar_entrega", id: $btn.attr("data-id") }, function (resp) {
        mostrar(resp.ok ? "success" : "danger", esc(resp.mensaje));
        pintar();
      });
    });
    $("#centro, #fEstado").on("change", pintar);
  }

  /* ---------- Rutas de recolección ---------- */
  function iniciarRutas() {

    function pintar() {
      enviar({ accion: "listar_rutas", zona_id: $("#zona").val() }, function (resp) {
        if (!resp.ok) {
          $("#tabla").html('<tr><td colspan="5">' + alerta("danger", esc(resp.mensaje)) + "</td></tr>");
          return;
        }
        var html = "";
        resp.rutas.forEach(function (r) {
          html += "<tr><td>" + esc(r.nombre) + "</td><td>" + esc(r.zona) + "</td><td>" + esc(r.dia) +
            "</td><td>" + esc(r.hora) + "</td><td>" + etiquetas(r.materiales) + "</td></tr>";
        });
        $("#tabla").html(html || '<tr><td colspan="5" class="text-muted">No hay rutas en esa zona todavía.</td></tr>');
      });
    }

    enviar({ accion: "catalogos" }, function (resp) {
      if (resp.ok) {
        llenarSelect("zona", resp.zonas, "Todas las zonas");
      }
      pintar();
    });
    $("#zona").on("change", pintar);
  }

  $(function () {
    switch (document.body.id) {
      case "pagina-centros": iniciarCentros(); break;
      case "pagina-centro-detalle": iniciarDetalleCentro(); break;
      case "pagina-centro-form": iniciarFormCentro(); break;
      case "pagina-panel": iniciarPanel(); break;
      case "pagina-rutas": iniciarRutas(); break;
    }
  });
})();
