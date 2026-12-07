// admin.js - Módulo de administración: dashboard, usuarios, materiales,
// recompensas y reportes.

var ROLES = ["usuario", "encargado", "administrador"];
var ZONAS = ["San José", "Alajuela", "Cartago", "Heredia", "Liberia", "Puntarenas", "Limón"];
var CENTROS_TOTAL = 4;

function dos(n) {
  return n < 10 ? "0" + n : "" + n;
}

function formatoFecha(d) {
  return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate());
}

function fechaHoy() {
  return formatoFecha(new Date());
}

function haceDias(n) {
  var d = new Date();
  d.setDate(d.getDate() - n);
  return formatoFecha(d);
}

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

var usuarios = [
  { nombre: "Ana Mora", correo: "ana.mora@ejemplo.com", rol: "administrador", activo: true },
  { nombre: "Luis Vargas", correo: "luis.vargas@ejemplo.com", rol: "encargado", activo: true },
  { nombre: "Marta Rojas", correo: "marta.rojas@ejemplo.com", rol: "usuario", activo: true },
  { nombre: "Carlos Pérez", correo: "carlos.perez@ejemplo.com", rol: "usuario", activo: false },
  { nombre: "Sofía Jiménez", correo: "sofia.jimenez@ejemplo.com", rol: "usuario", activo: true },
  { nombre: "Diego Castro", correo: "diego.castro@ejemplo.com", rol: "encargado", activo: false }
];

var materiales = [
  { nombre: "Papel", puntos: 10 },
  { nombre: "Cartón", puntos: 8 },
  { nombre: "Plástico", puntos: 15 },
  { nombre: "Vidrio", puntos: 6 },
  { nombre: "Aluminio", puntos: 25 },
  { nombre: "Tetra Pak", puntos: 12 }
];

var comercios = [
  "Soda La Esquina",
  "Papelería Verde",
  "Super Mercado Comunal",
  "Vivero Altos del Valle",
  "Centro de copiado Central"
];

var recompensas = [
  { nombre: "Café americano gratis", comercio: "Soda La Esquina", costo: 120 },
  { nombre: "Bolsa reutilizable", comercio: "Super Mercado Comunal", costo: 150 },
  { nombre: "Libreta ecológica", comercio: "Papelería Verde", costo: 180 },
  { nombre: "Almuerzo con 20% de descuento", comercio: "Soda La Esquina", costo: 250 },
  { nombre: "50 copias gratis", comercio: "Centro de copiado Central", costo: 300 },
  { nombre: "Planta de interior pequeña", comercio: "Vivero Altos del Valle", costo: 400 }
];

var entregas = [
  { fecha: haceDias(40), zona: "Heredia", material: "Vidrio", kg: 8 },
  { fecha: haceDias(33), zona: "San José", material: "Papel", kg: 12.5 },
  { fecha: haceDias(21), zona: "Alajuela", material: "Plástico", kg: 6 },
  { fecha: haceDias(14), zona: "Heredia", material: "Aluminio", kg: 3.5 },
  { fecha: haceDias(10), zona: "San José", material: "Cartón", kg: 15 },
  { fecha: haceDias(6), zona: "Cartago", material: "Papel", kg: 9 },
  { fecha: haceDias(4), zona: "San José", material: "Plástico", kg: 7.5 },
  { fecha: haceDias(3), zona: "Heredia", material: "Tetra Pak", kg: 4 },
  { fecha: haceDias(1), zona: "Alajuela", material: "Aluminio", kg: 2.8 },
  { fecha: haceDias(0), zona: "San José", material: "Vidrio", kg: 10 }
];

function llenarSelectAdmin(id, valores, etiqueta, textoInicial) {
  var select = document.getElementById(id);
  if (!select) {
    return;
  }
  select.innerHTML = "";
  if (textoInicial !== "") {
    var inicial = document.createElement("option");
    inicial.value = "";
    inicial.innerHTML = textoInicial;
    select.appendChild(inicial);
  }
  for (var i = 0; i < valores.length; i++) {
    var op = document.createElement("option");
    op.value = valores[i];
    op.innerHTML = etiqueta(valores[i]);
    select.appendChild(op);
  }
}

function igualAdmin(x) {
  return x;
}

function agregarAccionesSesionAdmin() {
  var menu = document.querySelector("header nav");
  if (!menu) {
    return;
  }

  if (!document.getElementById("enlacePerfilAdmin")) {
    var linkPerfil = document.createElement("a");
    linkPerfil.id = "enlacePerfilAdmin";
    linkPerfil.href = "editar-perfil.html";
    linkPerfil.textContent = "Mi perfil";
    menu.appendChild(linkPerfil);
  }

  if (!document.getElementById("enlaceSalirAdmin")) {
    var linkSalir = document.createElement("a");
    linkSalir.id = "enlaceSalirAdmin";
    linkSalir.href = "#";
    linkSalir.textContent = "Cerrar sesión";
    linkSalir.addEventListener("click", function (ev) {
      ev.preventDefault();
      fetch("../api/logout.php", { method: "POST", credentials: "same-origin" })
        .finally(function () {
          location.href = "login.html";
        });
    });
    menu.appendChild(linkSalir);
  }
}

function iniciarDashboard() {
  var activos = 0;
  var kgMes = 0;
  var mes = fechaHoy().substr(0, 7);
  for (var i = 0; i < usuarios.length; i++) {
    if (usuarios[i].activo) {
      activos++;
    }
  }
  for (var j = 0; j < entregas.length; j++) {
    if (entregas[j].fecha.substr(0, 7) === mes) {
      kgMes += entregas[j].kg;
    }
  }
  document.getElementById("usuariosActivos").innerHTML = activos;
  document.getElementById("kgMes").innerHTML = kgMes.toFixed(1);
  document.getElementById("centros").innerHTML = CENTROS_TOTAL;

  var html = "";
  var limiteInferior = Math.max(0, entregas.length - 5);
  for (var k = entregas.length - 1; k >= limiteInferior; k--) {
    html += "<li><span>" + limpiarTexto(entregas[k].material) + ", " + entregas[k].kg + " kg (" +
      limpiarTexto(entregas[k].zona) + ")</span><span>" + fechaCorta(entregas[k].fecha) + "</span></li>";
  }
  document.getElementById("recientes").innerHTML = html || "<li class='text-muted'>No hay actividad reciente.</li>";
}

function iniciarUsuarios() {
  var html = "";
  for (var i = 0; i < usuarios.length; i++) {
    var opciones = "";
    for (var r = 0; r < ROLES.length; r++) {
      opciones += '<option value="' + ROLES[r] + '"' + (usuarios[i].rol === ROLES[r] ? " selected" : "") + ">" +
        nombreRol(ROLES[r]) + "</option>";
    }
    html += '<div class="col-md-6"><article class="card"><div class="card-body">' +
      '<h3 class="card-title h5">' + limpiarTexto(usuarios[i].nombre) + "</h3>" +
      '<p class="text-muted small mb-2">' + limpiarTexto(usuarios[i].correo) + "</p>" +
      '<label class="form-label" for="rol-' + i + '">Rol</label>' +
      '<select id="rol-' + i + '" class="form-select mb-3">' + opciones + "</select>" +
      '<div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="act-' + i + '"' +
      (usuarios[i].activo ? " checked" : "") + '><label class="form-check-label" for="act-' + i + '">Cuenta activa</label></div>' +
      "</div></article></div>";
  }
  document.getElementById("listaUsuarios").innerHTML = html;

  for (let u = 0; u < usuarios.length; u++) {
    document.getElementById("rol-" + u).addEventListener("change", function () {
      usuarios[u].rol = document.getElementById("rol-" + u).value;
      mostrarAlerta("mensaje", "success", limpiarTexto(usuarios[u].nombre) + " ahora tiene el rol de " + nombreRol(usuarios[u].rol) + ".");
    });
    document.getElementById("act-" + u).addEventListener("change", function () {
      usuarios[u].activo = document.getElementById("act-" + u).checked;
      mostrarAlerta("mensaje", "success", "La cuenta de " + limpiarTexto(usuarios[u].nombre) +
        (usuarios[u].activo ? " fue activada." : " fue desactivada."));
    });
  }
}

function pintarMateriales() {
  var ul = document.getElementById("listaMateriales");
  ul.innerHTML = "";
  for (let i = 0; i < materiales.length; i++) {
    var li = document.createElement("li");
    li.innerHTML = "<span>" + limpiarTexto(materiales[i].nombre) + ' <span class="pts">' + materiales[i].puntos + " pts por kg</span></span>" +
      '<button type="button" id="delMat-' + i + '" class="btn btn-outline-danger btn-sm">Eliminar</button>';
    ul.appendChild(li);
    document.getElementById("delMat-" + i).addEventListener("click", function () {
      var nombre = materiales[i].nombre;
      materiales.splice(i, 1);
      pintarMateriales();
      mostrarAlerta("mensaje", "success", "Se eliminó " + limpiarTexto(nombre) + " del catálogo.");
    });
  }
}

function agregarMaterialDesdeFormulario() {
  var nombre = document.getElementById("nombreMat").value;
  var puntos = document.getElementById("puntosMat").value;
  var errores = [
    validarTexto(nombre, "el nombre", 3),
    validarNumero(puntos, "puntos por kg", 1, 1000)
  ];
  for (var i = 0; i < materiales.length; i++) {
    if (materiales[i].nombre.toLowerCase() === nombre.trim().toLowerCase()) {
      errores.push("Ese material ya existe en el catálogo.");
    }
  }
  if (!mostrarErrores("mensaje", errores)) {
    return;
  }

  var nombreLimpio = limpiarTexto(nombre.trim());
  var puntosNum = parseInt(puntos, 10);
  materiales.push({ nombre: nombreLimpio, puntos: puntosNum });
  pintarMateriales();
  mostrarAlerta("mensaje", "success", "Material agregado: " + nombreLimpio + ", " + puntosNum + " puntos por kg.");
  document.getElementById("nombreMat").value = "";
  document.getElementById("puntosMat").value = "";
}

function iniciarMateriales() {
  pintarMateriales();
  var form = document.querySelector("#contenido form");
  if (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      agregarMaterialDesdeFormulario();
    });
  } else {
    var btn = document.getElementById("btnAgregarMat");
    if (btn) {
      btn.addEventListener("click", agregarMaterialDesdeFormulario);
    }
  }
}

function pintarComercios() {
  var ul = document.getElementById("listaComercios");
  ul.innerHTML = "";
  for (var i = 0; i < comercios.length; i++) {
    var li = document.createElement("li");
    li.innerHTML = "<span>" + limpiarTexto(comercios[i]) + "</span>";
    ul.appendChild(li);
  }
  llenarSelectAdmin("comercioRec", comercios, igualAdmin, "Selecciona un comercio");
}

function pintarRecompensas() {
  var html = "";
  for (var i = 0; i < recompensas.length; i++) {
    html += '<div class="col-sm-6 col-lg-4"><article class="card h-100"><div class="card-body d-flex flex-column">' +
      '<h3 class="card-title h5">' + limpiarTexto(recompensas[i].nombre) + "</h3>" +
      '<p class="card-text text-muted mb-1">' + limpiarTexto(recompensas[i].comercio) + "</p>" +
      '<p class="mb-3"><span class="pts">' + recompensas[i].costo + " puntos</span></p>" +
      '<button type="button" id="delRec-' + i + '" class="btn btn-outline-danger btn-sm mt-auto">Eliminar</button></div></article></div>';
  }
  document.getElementById("rejillaRec").innerHTML = html;
  for (let j = 0; j < recompensas.length; j++) {
    document.getElementById("delRec-" + j).addEventListener("click", function () {
      var nombre = recompensas[j].nombre;
      recompensas.splice(j, 1);
      pintarRecompensas();
      mostrarAlerta("mensaje", "success", "Se eliminó la recompensa " + limpiarTexto(nombre) + ".");
    });
  }
}

function agregarComercioDesdeFormulario() {
  var nombre = document.getElementById("nombreComercio").value;
  var errores = [validarTexto(nombre, "el nombre del comercio", 3)];
  for (var i = 0; i < comercios.length; i++) {
    if (comercios[i].toLowerCase() === nombre.trim().toLowerCase()) {
      errores.push("Ese comercio ya está registrado.");
    }
  }
  if (!mostrarErrores("mensaje", errores)) {
    return;
  }
  var nombreLimpio = limpiarTexto(nombre.trim());
  comercios.push(nombreLimpio);
  pintarComercios();
  mostrarAlerta("mensaje", "success", "Comercio agregado: " + nombreLimpio + ".");
  document.getElementById("nombreComercio").value = "";
}

function agregarRecompensaDesdeFormulario() {
  var nombre = document.getElementById("nombreRec").value;
  var comercio = document.getElementById("comercioRec").value;
  var costo = document.getElementById("costoRec").value;
  var errores = [
    validarTexto(nombre, "el nombre de la recompensa", 3),
    validarSeleccion(comercio, "un comercio aliado"),
    validarNumero(costo, "el costo en puntos", 1, 10000)
  ];
  if (!mostrarErrores("mensaje", errores)) {
    return;
  }
  var nombreLimpio = limpiarTexto(nombre.trim());
  recompensas.push({ nombre: nombreLimpio, comercio: comercio, costo: parseInt(costo, 10) });
  pintarRecompensas();
  mostrarAlerta("mensaje", "success", "Recompensa agregada: " + nombreLimpio + ".");
  document.getElementById("nombreRec").value = "";
  document.getElementById("costoRec").value = "";
  document.getElementById("comercioRec").value = "";
}

function iniciarRecompensas() {
  pintarComercios();
  pintarRecompensas();

  var formularios = document.querySelectorAll("#contenido form");
  if (formularios[0]) {
    formularios[0].addEventListener("submit", function (ev) {
      ev.preventDefault();
      agregarComercioDesdeFormulario();
    });
  } else {
    var btnComercio = document.getElementById("btnAgregarComercio");
    if (btnComercio) {
      btnComercio.addEventListener("click", agregarComercioDesdeFormulario);
    }
  }

  if (formularios[1]) {
    formularios[1].addEventListener("submit", function (ev) {
      ev.preventDefault();
      agregarRecompensaDesdeFormulario();
    });
  } else {
    var btnRec = document.getElementById("btnAgregarRec");
    if (btnRec) {
      btnRec.addEventListener("click", agregarRecompensaDesdeFormulario);
    }
  }
}

function pasaFiltro(e, desde, hasta, zona, material) {
  return (desde === "" || e.fecha >= desde) &&
    (hasta === "" || e.fecha <= hasta) &&
    (zona === "" || e.zona === zona) &&
    (material === "" || e.material === material);
}

function generarReporteDesdeFormulario() {
  var desde = document.getElementById("desde").value;
  var hasta = document.getElementById("hasta").value;
  var zona = document.getElementById("zona").value;
  var material = document.getElementById("material").value;
  var nombres = [];
  for (var m = 0; m < materiales.length; m++) {
    nombres.push(materiales[m].nombre);
  }

  var errores = [];
  if (desde !== "" && hasta !== "" && desde > hasta) {
    errores.push("La fecha inicial no puede ser mayor que la final.");
  }
  if (!mostrarErrores("mensaje", errores)) {
    return;
  }

  var total = 0;
  var cantidad = 0;
  for (var i = 0; i < entregas.length; i++) {
    if (pasaFiltro(entregas[i], desde, hasta, zona, material)) {
      cantidad++;
      total += entregas[i].kg;
    }
  }
  if (cantidad === 0) {
    document.getElementById("resultado").innerHTML = '<div class="alert alert-secondary">No hay entregas con esos filtros.</div>';
    return;
  }

  var detalle = "";
  for (var j = 0; j < nombres.length; j++) {
    var suma = 0;
    for (var k = 0; k < entregas.length; k++) {
      if (entregas[k].material === nombres[j] && pasaFiltro(entregas[k], desde, hasta, zona, material)) {
        suma += entregas[k].kg;
      }
    }
    if (suma > 0) {
      detalle += "<li><span>" + limpiarTexto(nombres[j]) + '</span><span class="pts">' + suma.toFixed(1) + " kg</span></li>";
    }
  }
  document.getElementById("resultado").innerHTML =
    '<div class="alert alert-success">Entregas: <strong>' + cantidad + "</strong>. Material total: <strong>" + total.toFixed(1) + " kg</strong>.</div>" +
    '<div class="card card-body"><h2 class="h5">Kilogramos por material</h2><ul class="lista-simple">' + detalle + "</ul></div>";
}

function iniciarReportes() {
  llenarSelectAdmin("zona", ZONAS, igualAdmin, "Todas las zonas");
  var nombres = [];
  for (var m = 0; m < materiales.length; m++) {
    nombres.push(materiales[m].nombre);
  }
  llenarSelectAdmin("material", nombres, igualAdmin, "Todos los materiales");

  var form = document.querySelector("#contenido form");
  if (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      generarReporteDesdeFormulario();
    });
  } else {
    var btnGenerar = document.getElementById("btnGenerar");
    if (btnGenerar) {
      btnGenerar.addEventListener("click", generarReporteDesdeFormulario);
    }
  }
}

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

document.addEventListener("DOMContentLoaded", function () {
  fetch("../api/sesion.php", { credentials: "same-origin" })
    .then(function (resp) {
      return resp.json();
    })
    .then(function (data) {
      var rol = data && data.ok && data.usuario && data.usuario.rol ? data.usuario.rol : "";
      if (rol !== "administrador") {
        location.replace("login.html");
        return;
      }
      establecerRolActual(rol);
      iniciarModuloAdmin();
    })
    .catch(function () {
      location.replace("login.html");
    });
});
