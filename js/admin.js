// Módulo de administración (jQuery + AJAX).
// Todas las peticiones van a api/admin_procesar.php con el campo "accion".

var ROLES = ["usuario", "encargado", "administrador"];

function fechaCorta(iso) {
  return iso.substr(8, 2) + "/" + iso.substr(5, 2) + "/" + iso.substr(0, 4);
}

function nombreRol(rol) {
  switch (rol) {
    case "usuario": return "Usuario";
    case "encargado": return "Encargado de centro";
    case "administrador": return "Administrador";
    default: return "";
  }
}

// Muestra un mensaje de éxito o error (alerta de Bootstrap)
function mostrarMensaje(texto, exito) {
  $("#mensaje")
    .empty()
    .append($("<div>").addClass("alert " + (exito ? "alert-success" : "alert-danger")).attr("role", "alert").text(texto));
}

// Envía una acción al servidor y devuelve la respuesta a la función alTerminar
function enviar(datos, alTerminar) {
  $.ajax({
    url: "../api/admin_procesar.php",
    method: "POST",
    data: datos,
    dataType: "json"
  })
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
  var $select = $("#" + id).empty();
  if (textoInicial !== "") {
    $select.append($("<option>").val("").text(textoInicial));
  }
  lista.forEach(function (item) {
    $select.append($("<option>").val(item.id).text(item.nombre));
  });
}

// Botón y envío del formulario ejecutan la misma función
function enlazarFormulario(idBoton, funcion) {
  $("#" + idBoton).on("click", funcion);
  $("#" + idBoton).closest("form").on("submit", function (ev) {
    ev.preventDefault();
    funcion();
  });
}

function agregarAccionesSesionAdmin() {
  var $menu = $("header nav");
  if ($menu.length === 0) {
    return;
  }
  if ($("#enlacePerfilAdmin").length === 0) {
    $menu.append($("<a>").attr({ id: "enlacePerfilAdmin", href: "editar-perfil.html" }).text("Mi perfil"));
  }
  if ($("#enlaceSalirAdmin").length === 0) {
    var $salir = $("<a>").attr({ id: "enlaceSalirAdmin", href: "#" }).text("Cerrar sesión");
    $salir.on("click", function (ev) {
      ev.preventDefault();
      $.ajax({ url: "../api/logout.php", method: "POST" }).always(function () {
        window.location.href = "login.html";
      });
    });
    $menu.append($salir);
  }
}

/* ---------- Dashboard ---------- */

function iniciarDashboard() {
  enviar({ accion: "dashboard" }, function (resp) {
    if (!resp.ok) {
      mostrarMensaje(resp.mensaje, false);
      return;
    }
    $("#usuariosActivos").text(resp.usuarios_activos);
    $("#kgMes").text(resp.kg_mes.toFixed(1));
    $("#centros").text(resp.centros);

    var $lista = $("#recientes").empty();
    if (resp.recientes.length === 0) {
      $lista.append($("<li>").addClass("text-muted").text("No hay actividad reciente."));
    }
    resp.recientes.forEach(function (r) {
      var estado = r.estado === "Confirmada" ? "" : " · " + r.estado;
      $lista.append($("<li>")
        .append($("<span>").text(r.material + ", " + parseFloat(r.kg) + " kg (" + r.zona + ")" + estado))
        .append($("<span>").text(fechaCorta(r.fecha))));
    });
  });
}

/* ---------- Usuarios y roles ---------- */

function cargarUsuarios() {
  enviar({ accion: "listar_usuarios" }, function (resp) {
    if (!resp.ok) {
      mostrarMensaje(resp.mensaje, false);
      return;
    }
    var $lista = $("#listaUsuarios").empty();

    resp.usuarios.forEach(function (u) {
      var esYo = (parseInt(u.id, 10) === resp.yo);
      var $select = $("<select>").addClass("form-select mb-3 selector-rol").attr("id", "rol-" + u.id).attr("data-id", u.id).prop("disabled", esYo);
      ROLES.forEach(function (r) {
        $select.append($("<option>").val(r).text(nombreRol(r)).prop("selected", u.rol === r));
      });

      var $interruptor = $("<input>").attr({ type: "checkbox", role: "switch", id: "act-" + u.id, "data-id": u.id })
        .addClass("form-check-input interruptor-estado")
        .prop("checked", parseInt(u.activo, 10) === 1).prop("disabled", esYo);

      var $titulo = $("<h3>").addClass("card-title h5").text(u.nombre);
      if (esYo) {
        $titulo.append($("<span>").addClass("text-muted small").text(" (tu cuenta)"));
      }

      $lista.append($("<div>").addClass("col-md-6").append(
        $("<article>").addClass("card").append(
          $("<div>").addClass("card-body")
            .append($titulo)
            .append($("<p>").addClass("text-muted small mb-2").text(u.correo))
            .append($("<label>").addClass("form-label").attr("for", "rol-" + u.id).text("Rol"))
            .append($select)
            .append($("<div>").addClass("form-check form-switch")
              .append($interruptor)
              .append($("<label>").addClass("form-check-label").attr("for", "act-" + u.id).text("Cuenta activa")))
        )
      ));
    });
  });
}

function iniciarUsuarios() {
  // Los controles se crean dinámicamente, por eso se usa delegación de eventos
  $("#listaUsuarios").on("change", ".selector-rol", function () {
    enviar({ accion: "cambiar_rol", id: $(this).data("id"), rol: $(this).val() }, function (resp) {
      mostrarMensaje(resp.mensaje, resp.ok);
      if (!resp.ok) {
        cargarUsuarios();
      }
    });
  });
  $("#listaUsuarios").on("change", ".interruptor-estado", function () {
    enviar({ accion: "cambiar_estado", id: $(this).data("id"), activo: $(this).is(":checked") ? 1 : 0 }, function (resp) {
      mostrarMensaje(resp.mensaje, resp.ok);
      if (!resp.ok) {
        cargarUsuarios();
      }
    });
  });
  cargarUsuarios();
}

/* ---------- Materiales ---------- */

function cargarMateriales() {
  enviar({ accion: "listar_materiales" }, function (resp) {
    var $lista = $("#listaMateriales").empty();
    if (!resp.ok) {
      mostrarMensaje(resp.mensaje, false);
      return;
    }
    if (resp.materiales.length === 0) {
      $lista.append($("<li>").addClass("text-muted").text("No hay materiales en el catálogo."));
    }
    resp.materiales.forEach(function (m) {
      $lista.append($("<li>")
        .append($("<span>").text(m.nombre + " ")
          .append($("<span>").addClass("pts").text(m.puntos + " pts por kg")))
        .append($("<button>").attr({ type: "button", "data-id": m.id }).addClass("btn btn-outline-danger btn-sm eliminar-material").text("Eliminar")));
    });
  });
}

function agregarMaterialDesdeFormulario() {
  var nombre = $("#nombreMat").val();
  var puntos = $("#puntosMat").val();
  var errores = [
    validarTexto(nombre, "el nombre", 3),
    validarNumero(puntos, "puntos por kg", 1, 1000)
  ];
  if (!mostrarErrores("mensaje", errores)) {
    return;
  }
  enviar({ accion: "agregar_material", nombre: nombre.trim(), puntos: parseInt(puntos, 10) }, function (resp) {
    mostrarMensaje(resp.mensaje, resp.ok);
    if (resp.ok) {
      $("#nombreMat, #puntosMat").val("");
      cargarMateriales();
    }
  });
}

function iniciarMateriales() {
  $("#listaMateriales").on("click", ".eliminar-material", function () {
    enviar({ accion: "eliminar_material", id: $(this).data("id") }, function (resp) {
      mostrarMensaje(resp.mensaje, resp.ok);
      cargarMateriales();
    });
  });
  enlazarFormulario("btnAgregarMat", agregarMaterialDesdeFormulario);
  cargarMateriales();
}

/* ---------- Comercios y recompensas ---------- */

function cargarComercios() {
  enviar({ accion: "listar_comercios" }, function (resp) {
    if (!resp.ok) {
      mostrarMensaje(resp.mensaje, false);
      return;
    }
    var $lista = $("#listaComercios").empty();
    resp.comercios.forEach(function (c) {
      $lista.append($("<li>").append($("<span>").text(c.nombre)));
    });
    var elegido = $("#comercioRec").val();
    llenarSelect("comercioRec", resp.comercios, "Selecciona un comercio");
    $("#comercioRec").val(elegido);
  });
}

function cargarRecompensas() {
  enviar({ accion: "listar_recompensas" }, function (resp) {
    var $rejilla = $("#rejillaRec").empty();
    if (!resp.ok) {
      mostrarMensaje(resp.mensaje, false);
      return;
    }
    if (resp.recompensas.length === 0) {
      $rejilla.append($("<p>").addClass("text-muted").text("No hay recompensas disponibles."));
    }
    resp.recompensas.forEach(function (r) {
      $rejilla.append($("<div>").addClass("col-sm-6 col-lg-4").append(
        $("<article>").addClass("card h-100").append(
          $("<div>").addClass("card-body d-flex flex-column")
            .append($("<h3>").addClass("card-title h5").text(r.nombre))
            .append($("<p>").addClass("card-text text-muted mb-1").text(r.comercio))
            .append($("<p>").addClass("mb-3").append($("<span>").addClass("pts").text(r.costo + " puntos")))
            .append($("<button>").attr({ type: "button", "data-id": r.id }).addClass("btn btn-outline-danger btn-sm mt-auto eliminar-recompensa").text("Eliminar"))
        )
      ));
    });
  });
}

function agregarComercioDesdeFormulario() {
  var nombre = $("#nombreComercio").val();
  if (!mostrarErrores("mensaje", [validarTexto(nombre, "el nombre del comercio", 3)])) {
    return;
  }
  enviar({ accion: "agregar_comercio", nombre: nombre.trim() }, function (resp) {
    mostrarMensaje(resp.mensaje, resp.ok);
    if (resp.ok) {
      $("#nombreComercio").val("");
      cargarComercios();
    }
  });
}

function agregarRecompensaDesdeFormulario() {
  var nombre = $("#nombreRec").val();
  var comercio = $("#comercioRec").val();
  var categoria = $("#categoriaRec").val();
  var costo = $("#costoRec").val();
  var errores = [
    validarTexto(nombre, "el nombre de la recompensa", 3),
    validarSeleccion(comercio, "un comercio aliado"),
    validarSeleccion(categoria, "una categoría"),
    validarNumero(costo, "el costo en puntos", 1, 10000)
  ];
  if (!mostrarErrores("mensaje", errores)) {
    return;
  }
  enviar({
    accion: "agregar_recompensa",
    nombre: nombre.trim(),
    comercio_id: comercio,
    categoria: categoria,
    costo: parseInt(costo, 10)
  }, function (resp) {
    mostrarMensaje(resp.mensaje, resp.ok);
    if (resp.ok) {
      $("#nombreRec, #costoRec").val("");
      $("#comercioRec, #categoriaRec").val("");
      cargarRecompensas();
    }
  });
}

function iniciarRecompensas() {
  $("#rejillaRec").on("click", ".eliminar-recompensa", function () {
    enviar({ accion: "eliminar_recompensa", id: $(this).data("id") }, function (resp) {
      mostrarMensaje(resp.mensaje, resp.ok);
      cargarRecompensas();
    });
  });
  enlazarFormulario("btnAgregarComercio", agregarComercioDesdeFormulario);
  enlazarFormulario("btnAgregarRec", agregarRecompensaDesdeFormulario);
  cargarComercios();
  cargarRecompensas();
}

/* ---------- Reportes ---------- */

function tarjetaReporte(titulo, filas) {
  var $ul = $("<ul>").addClass("lista-simple");
  filas.forEach(function (f) {
    $ul.append($("<li>")
      .append($("<span>").text(f.nombre))
      .append($("<span>").addClass("pts").text(parseFloat(f.kg).toFixed(1) + " kg")));
  });
  return $("<div>").addClass("card card-body mb-3").append($("<h2>").addClass("h5").text(titulo)).append($ul);
}

function generarReporteDesdeFormulario() {
  var desde = $("#desde").val();
  var hasta = $("#hasta").val();

  var errores = [];
  if (desde !== "" && hasta !== "" && desde > hasta) {
    errores.push("La fecha inicial no puede ser mayor que la final.");
  }
  if (!mostrarErrores("mensaje", errores)) {
    return;
  }

  enviar({
    accion: "reporte",
    desde: desde,
    hasta: hasta,
    zona_id: $("#zona").val(),
    material_id: $("#material").val()
  }, function (resp) {
    var $resultado = $("#resultado").empty();
    if (!resp.ok) {
      mostrarMensaje(resp.mensaje, false);
      return;
    }
    if (resp.cantidad === 0) {
      $resultado.append($("<div>").addClass("alert alert-secondary").text("No hay entregas con esos filtros."));
      return;
    }
    $resultado
      .append($("<div>").addClass("alert alert-success")
        .append("Entregas: ").append($("<strong>").text(resp.cantidad))
        .append(". Material total: ").append($("<strong>").text(resp.total_kg.toFixed(1) + " kg"))
        .append(". Puntos otorgados: ").append($("<strong>").text(resp.total_puntos)).append("."))
      .append(tarjetaReporte("Kilogramos por material", resp.por_material))
      .append(tarjetaReporte("Kilogramos por zona", resp.por_zona));
  });
}

function iniciarReportes() {
  enviar({ accion: "listar_zonas" }, function (resp) {
    if (resp.ok) {
      llenarSelect("zona", resp.zonas, "Todas las zonas");
    }
  });
  enviar({ accion: "listar_materiales" }, function (resp) {
    if (resp.ok) {
      llenarSelect("material", resp.materiales, "Todos los materiales");
    }
  });
  enlazarFormulario("btnGenerar", generarReporteDesdeFormulario);
}

/* ---------- Arranque ---------- */

function iniciarModuloAdmin() {
  var pagina = document.body.id.replace("admin-", "");
  if (!verificarAcceso(pagina)) {
    return;
  }
  agregarAccionesSesionAdmin();
  switch (pagina) {
    case "dashboard": iniciarDashboard(); break;
    case "usuarios": iniciarUsuarios(); break;
    case "materiales": iniciarMateriales(); break;
    case "recompensas": iniciarRecompensas(); break;
    case "reportes": iniciarReportes(); break;
  }
}

$(function () {
  // Primero se confirma la sesión y el rol; si no es administrador, se vuelve al login
  $.ajax({ url: "../api/sesion.php", dataType: "json" })
    .done(function (data) {
      var rol = data && data.ok && data.usuario && data.usuario.rol ? data.usuario.rol : "";
      if (rol !== "administrador") {
        window.location.replace("login.html");
        return;
      }
      establecerRolActual(rol);
      iniciarModuloAdmin();
    })
    .fail(function () {
      window.location.replace("login.html");
    });
});
