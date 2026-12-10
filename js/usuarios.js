// recuperar contraseña y perfil. Habla con la API PHP de la carpeta api/.
// Requiere abrir el sitio desde XAMPP (http://localhost/...), no con doble clic.

/* ---------- Comunicación con la API ---------- */
function rutaApi(archivo) {
  return (document.body.id === "pagina-inicio" ? "api/" : "../api/") + archivo;
}

function armarCuerpoPost(datos) {
  var params = new URLSearchParams();
  var claves = Object.keys(datos);
  for (var i = 0; i < claves.length; i++) {
    var k = claves[i];
    var v = datos[k];
    if (v !== undefined && v !== null) {
      params.append(k, typeof v === "boolean" ? (v ? "1" : "0") : String(v));
    }
  }
  return params.toString();
}

// Sin "datos" hace una consulta (GET); con "datos" los envía (POST).
function llamarApi(archivo, datos) {
  var opciones = {};
  if (datos !== undefined) {
    opciones = {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
      body: armarCuerpoPost(datos)
    };
  }
  return fetch(rutaApi(archivo), opciones)
    .then(function (respuesta) {
      return respuesta.json();
    })
    .catch(function () {
      return {
        ok: false,
        error: "No se pudo conectar con el servidor. Revisa que XAMPP (Apache y MySQL) esté encendido."
      };
    });
}

function listaErrores(r) {
  if (r && Array.isArray(r.errores) && r.errores.length > 0) {
    return r.errores;
  }
  if (r && r.error) {
    return [r.error];
  }
  return ["Ocurrió un error. Intenta de nuevo."];
}

/* ---------- Validaciones rápidas (el servidor vuelve a validar todo) ---------- */
function correoValido(correo) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
}

function validarNombre(nombre) {
  if (nombre.length < 3) {
    return "Escribe tu nombre completo (mínimo 3 letras).";
  }
  if (/[0-9]/.test(nombre)) {
    return "El nombre no puede contener números.";
  }
  return "";
}

function validarClave(clave, clave2) {
  if (clave.length < 8) {
    return "La contraseña debe tener al menos 8 caracteres.";
  }
  if (!/[A-Za-z]/.test(clave) || !/[0-9]/.test(clave)) {
    return "La contraseña debe combinar letras y números.";
  }
  if (clave !== clave2) {
    return "Las contraseñas no coinciden.";
  }
  return "";
}

/* ---------- Mensajes y utilidades de pantalla ---------- */
function mostrarErrores(errores) {
  var items = "";
  for (var e = 0; e < errores.length; e++) {
    if (errores[e] !== "") {
      items += "<li>" + errores[e] + "</li>";
    }
  }
  document.getElementById("mensaje").innerHTML =
    '<div class="alert alert-danger" role="alert"><strong>Revisa estos datos:</strong><ul class="mb-0">' + items + "</ul></div>";
}

function mostrarMensaje(tipo, html) {
  document.getElementById("mensaje").innerHTML =
    '<div class="alert alert-' + tipo + '" role="alert">' + html + "</div>";
}

// Llena el select con las zonas de la base de datos. Devuelve la promesa para poder esperarla.
function llenarZonas(id, textoInicial) {
  return llamarApi("zonas.php").then(function (r) {
    var select = document.getElementById(id);
    select.innerHTML = "";
    var inicial = document.createElement("option");
    inicial.value = "";
    inicial.innerHTML = textoInicial;
    select.appendChild(inicial);
    if (!r.ok || !Array.isArray(r.zonas)) {
      return;
    }
    for (var i = 0; i < r.zonas.length; i++) {
      var op = document.createElement("option");
      op.value = r.zonas[i].id;
      op.textContent = r.zonas[i].nombre;
      select.appendChild(op);
    }
  });
}

function activarMostrarClave(idCheck, idsCampos) {
  var check = document.getElementById(idCheck);
  if (!check) {
    return;
  }
  check.addEventListener("change", function () {
    var tipo = this.checked ? "text" : "password";
    for (var i = 0; i < idsCampos.length; i++) {
      var campo = document.getElementById(idsCampos[i]);
      if (campo) {
        campo.type = tipo;
      }
    }
  });
}

/* ---------- Página de inicio ---------- */
function iniciarInicio() {
  llamarApi("sesion.php").then(function (r) {
    var saludo = document.getElementById("saludo");
    if (saludo && r.ok && r.usuario) {
      saludo.textContent = "Hola, " + r.usuario.nombre.split(" ")[0] + ". ¡Qué bueno verte de nuevo!";
    }
  });
}

/* ---------- Registro (HU-01) ---------- */
function iniciarRegistro() {
  llenarZonas("zona", "Selecciona tu zona");
  activarMostrarClave("verClave", ["clave", "clave2"]);

  document.getElementById("formRegistro").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var nombre = document.getElementById("nombre").value.trim();
    var correo = document.getElementById("correo").value.trim();
    var zona = document.getElementById("zona").value;
    var direccion = document.getElementById("direccion").value.trim();
    var clave = document.getElementById("clave").value;
    var clave2 = document.getElementById("clave2").value;
    var acepto = document.getElementById("acepto").checked;
    var errores = [];

    var errNombre = validarNombre(nombre);
    if (errNombre !== "") {
      errores.push(errNombre);
    }
    if (correo === "") {
      errores.push("Escribe tu correo electrónico.");
    } else if (!correoValido(correo)) {
      errores.push("El correo no tiene un formato válido (ejemplo: nombre@correo.com).");
    }
    if (zona === "") {
      errores.push("Elige tu zona.");
    }
    var errClave = validarClave(clave, clave2);
    if (errClave !== "") {
      errores.push(errClave);
    }
    if (!acepto) {
      errores.push("Debes aceptar el uso de tus datos para continuar.");
    }

    if (errores.length > 0) {
      mostrarErrores(errores);
      return;
    }

    llamarApi("registro.php", {
      nombre: nombre,
      correo: correo,
      zona_id: zona,
      direccion: direccion,
      clave: clave,
      clave2: clave2,
      acepto: acepto ? "1" : "0"
    }).then(function (r) {
      if (!r.ok) {
        mostrarErrores(listaErrores(r));
        return;
      }
      mostrarMensaje("success", '<strong>Cuenta creada.</strong> Ya puedes <a href="login.html">iniciar sesión</a>.');
      document.getElementById("formRegistro").reset();
    });
  });
}

/* ---------- Inicio de sesión (HU-02) ---------- */
function iniciarLogin() {
  activarMostrarClave("verClave", ["claveLogin"]);

  document.getElementById("formLogin").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var correo = document.getElementById("correoLogin").value.trim();
    var clave = document.getElementById("claveLogin").value;
    var errores = [];

    if (correo === "") {
      errores.push("Escribe tu correo electrónico.");
    } else if (!correoValido(correo)) {
      errores.push("El correo no tiene un formato válido.");
    }
    if (clave === "") {
      errores.push("Escribe tu contraseña.");
    }

    if (errores.length > 0) {
      mostrarErrores(errores);
      return;
    }

    llamarApi("login.php", {
      correo: correo,
      clave: clave
    }).then(function (r) {
      if (!r.ok) {
        mostrarErrores(listaErrores(r));
        return;
      }
      location.href = r.destino;
    });
  });
}

/* ---------- Recuperar contraseña (HU-03) ---------- */
function iniciarRecuperar() {
  activarMostrarClave("verClave", ["claveNueva", "claveNueva2"]);

  // Paso 1: pedir el código
  document.getElementById("formSolicitar").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var correo = document.getElementById("correoRec").value.trim();
    if (correo === "") {
      mostrarErrores(["Escribe tu correo electrónico."]);
      return;
    }
    if (!correoValido(correo)) {
      mostrarErrores(["El correo no tiene un formato válido."]);
      return;
    }

    llamarApi("recuperar.php", {
      accion: "solicitar",
      correo: correo
    }).then(function (r) {
      if (!r.ok) {
        mostrarErrores(listaErrores(r));
        return;
      }
      var texto = r.mensaje;
      // Solo en modo demostración (XAMPP no envía correos): la API devuelve el código.
      if (r.codigo_demo) {
        texto += "<br><small>Modo demostración: tu código es <strong>" + r.codigo_demo + "</strong>.</small>";
      }
      mostrarMensaje("info", texto);
      document.getElementById("formRestablecer").classList.remove("d-none");
    });
  });

  // Paso 2: validar el código y cambiar la contraseña
  document.getElementById("formRestablecer").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var correo = document.getElementById("correoRec").value.trim();
    var codigo = document.getElementById("codigo").value.trim();
    var clave = document.getElementById("claveNueva").value;
    var clave2 = document.getElementById("claveNueva2").value;
    var errores = [];

    if (codigo === "") {
      errores.push("Escribe el código de verificación.");
    }
    var errClave = validarClave(clave, clave2);
    if (errClave !== "") {
      errores.push(errClave);
    }
    if (errores.length > 0) {
      mostrarErrores(errores);
      return;
    }

    llamarApi("recuperar.php", {
      accion: "restablecer",
      correo: correo,
      codigo: codigo,
      clave: clave,
      clave2: clave2
    }).then(function (r) {
      if (!r.ok) {
        mostrarErrores(listaErrores(r));
        return;
      }
      mostrarMensaje("success", '<strong>Contraseña actualizada.</strong> Ya puedes <a href="login.html">iniciar sesión</a>.');
      document.getElementById("formRestablecer").reset();
      document.getElementById("formRestablecer").classList.add("d-none");
      document.getElementById("formSolicitar").reset();
    });
  });
}

/* ---------- Editar perfil y cerrar sesión (HU-04 y HU-05) ---------- */
function iniciarPerfil() {
  var form = document.getElementById("formPerfil");
  activarMostrarClave("verClave", ["claveActual", "claveNueva", "claveNueva2"]);

  llenarZonas("zonaPerfil", "Selecciona tu zona").then(function () {
    return llamarApi("perfil.php");
  }).then(function (r) {
    if (!r.ok) {
      form.classList.add("d-none");
      mostrarMensaje("warning", 'Debes <a href="login.html">iniciar sesión</a> para ver tu perfil.');
      return;
    }
    document.getElementById("correoPerfil").value = r.perfil.correo;
    document.getElementById("nombrePerfil").value = r.perfil.nombre;
    document.getElementById("zonaPerfil").value = r.perfil.zona_id;
    document.getElementById("direccionPerfil").value = r.perfil.direccion === null ? "" : r.perfil.direccion;
    document.getElementById("saludoPerfil").textContent = "Sesión iniciada como " + r.perfil.nombre + ".";
  });

  document.getElementById("btnSalir").addEventListener("click", function () {
    llamarApi("logout.php", {}).then(function () {
      location.href = "login.html";
    });
  });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var nombre = document.getElementById("nombrePerfil").value.trim();
    var zona = document.getElementById("zonaPerfil").value;
    var direccion = document.getElementById("direccionPerfil").value.trim();
    var actual = document.getElementById("claveActual").value;
    var nueva = document.getElementById("claveNueva").value;
    var nueva2 = document.getElementById("claveNueva2").value;
    var errores = [];

    var errNombre = validarNombre(nombre);
    if (errNombre !== "") {
      errores.push(errNombre);
    }
    if (zona === "") {
      errores.push("Elige tu zona.");
    }

    var cambiaClave = actual !== "" || nueva !== "" || nueva2 !== "";
    if (cambiaClave) {
      var errClave = validarClave(nueva, nueva2);
      if (actual === "") {
        errores.push("Escribe tu contraseña actual.");
      }
      if (errClave !== "") {
        errores.push(errClave);
      }
    }
    if (errores.length > 0) {
      mostrarErrores(errores);
      return;
    }

    llamarApi("perfil.php", {
      nombre: nombre,
      zona_id: zona,
      direccion: direccion,
      clave_actual: actual,
      clave_nueva: nueva,
      clave_nueva2: nueva2
    }).then(function (r) {
      if (!r.ok) {
        mostrarErrores(listaErrores(r));
        return;
      }
      document.getElementById("saludoPerfil").textContent = "Sesión iniciada como " + r.nombre + ".";
      document.getElementById("claveActual").value = "";
      document.getElementById("claveNueva").value = "";
      document.getElementById("claveNueva2").value = "";
      mostrarMensaje("success", r.mensaje);
    });
  });
}

/* ---------- Actualizar barra de navegación y proteger páginas ---------- */
function actualizarMenuSesion() {
  
  var menu = document.querySelector("header.encabezado nav.menu");
  var paginasPrivadas = [
    "registrar-entrega.html",
    "historial-entregas.html",
    "mis-puntos.html",
    "catalogo-recompensas.html",
    "editar-perfil.html"
  ];
  var rutaActual = location.pathname.split("/").pop();

  llamarApi("sesion.php").then(function (r) {
    var logueado = r && r.ok && r.usuario;
var rolActual = logueado && r.usuario.rol ? r.usuario.rol : "";
if (rolActual === "administrador" && menu && rutaActual === "editar-perfil.html") {
      menu.innerHTML =
        '<a href="admin-dashboard.html">Dashboard</a>' +
        '<a href="admin-usuarios.html">Usuarios</a>' +
        '<a href="admin-materiales.html">Materiales</a>' +
        '<a href="admin-recompensas.html">Recompensas</a>' +
        '<a href="admin-reportes.html">Reportes</a>' +
        '<a href="editar-perfil.html" aria-current="page">Mi perfil</a>' +
        '<a href="#" id="enlaceCerrarSesionMenu">Cerrar sesión</a>';

      var btnCerrarAdmin = document.getElementById("enlaceCerrarSesionMenu");
      if (btnCerrarAdmin) {
        btnCerrarAdmin.addEventListener("click", function (ev) {
          ev.preventDefault();
          llamarApi("logout.php").finally(function () {
            window.location.href = "login.html";
          });
        });
      }
    }

  else if (rolActual === "administrador" && menu && !document.getElementById("enlaceAdminMenu")) {      
    var enlaceAdmin = document.createElement("a");
      enlaceAdmin.id = "enlaceAdminMenu";
      enlaceAdmin.href = document.body.id === "pagina-inicio" ? "pages/admin-dashboard.html" : "admin-dashboard.html";
      enlaceAdmin.textContent = "Administración";
      menu.insertBefore(enlaceAdmin, menu.firstChild);
    }
    if (rutaActual === "centros.html" && rolActual !== "encargado" && rolActual !== "administrador") {
      var botonesCentros = document.querySelectorAll("main a, main button");
      for (var b = 0; b < botonesCentros.length; b++) {
        var textoBtn = (botonesCentros[b].textContent || "").trim();
        if (textoBtn === "Registrar centro" || textoBtn === "Panel del encargado") {
          botonesCentros[b].style.display = "none";
        }
      }
    }
    if (!logueado) {
      if (paginasPrivadas.indexOf(rutaActual) !== -1) {
        location.replace("login.html");
        return;
      }
      if (menu) {
        var enlacesPub = menu.querySelectorAll("a");
        for (var i = 0; i < enlacesPub.length; i++) {
          var hrefPub = enlacesPub[i].getAttribute("href") || "";
          for (var p = 0; p < paginasPrivadas.length; p++) {
            if (hrefPub.indexOf(paginasPrivadas[p]) !== -1) {
              enlacesPub[i].style.display = "none";
            }
          }
        }
      }
      return;
    }
if (rutaActual === "login.html" || rutaActual === "registro.html") {
  location.replace(rolActual === "administrador" ? "admin-dashboard.html" : (rolActual === "encargado" ? "panel-encargado.html" : "mis-puntos.html"));
  return;
}
    if (!menu) {
      return;
    }
    var enlaces = menu.querySelectorAll("a");
    for (var j = 0; j < enlaces.length; j++) {
      var href = enlaces[j].getAttribute("href") || "";
      if (href.indexOf("login.html") !== -1 || href.indexOf("registro.html") !== -1) {
        enlaces[j].style.display = "none";
      }
    }
    if (!document.getElementById("enlaceCerrarSesionMenu")) {
      var salir = document.createElement("a");
      salir.id = "enlaceCerrarSesionMenu";
      salir.href = "#";
      salir.textContent = "Cerrar sesión";
      salir.addEventListener("click", function (ev) {
        ev.preventDefault();
        llamarApi("logout.php", {}).then(function () {
          location.replace(document.body.id === "pagina-inicio" ? "paginas/login.html" : "login.html");
        });
      });
      menu.appendChild(salir);
    }
  });
}

document.addEventListener("DOMContentLoaded", function () {
  actualizarMenuSesion();
  switch (document.body.id) {
    case "pagina-inicio": iniciarInicio(); break;
    case "pagina-registro": iniciarRegistro(); break;
    case "pagina-login": iniciarLogin(); break;
    case "pagina-recuperar": iniciarRecuperar(); break;
    case "pagina-perfil": iniciarPerfil(); break;
  }
});


