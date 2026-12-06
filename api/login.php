<?php
// api/login.php - Inicio de sesión con mysqli.
require_once __DIR__ . "/../config/db.php";
require_once __DIR__ . "/../includes/util.php";
require_once __DIR__ . "/../includes/sesion.php";

solo_metodo("POST");

$correo = dato_post("correo");
$clave = isset($_POST["clave"]) ? (string)$_POST["clave"] : "";

if ($correo === "" || $clave === "") {
    responder_json(array("ok" => false, "error" => "Escribe tu correo y tu contraseña."), 422);
}

$stmt = $conn->prepare(
    "SELECT u.id, u.nombre, u.correo, u.clave_hash, u.activo, u.rol_id, r.nombre AS rol
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.correo = ?"
);
$stmt->bind_param("s", $correo);
$stmt->execute();
$u = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$u || !password_verify($clave, $u["clave_hash"])) {
    responder_json(array("ok" => false, "error" => "Correo o contraseña incorrectos."), 401);
}

if (!(int)$u["activo"]) {
    responder_json(array("ok" => false, "error" => "Tu cuenta está desactivada. Contacta al administrador."), 403);
}

iniciar_sesion_usuario($u);

$destinos = array(
    "usuario" => "mis-puntos.html",
    "encargado" => "panel-encargado.html",
    "administrador" => "admin-dashboard.html"
);
$destino = isset($destinos[$u["rol"]]) ? $destinos[$u["rol"]] : "mis-puntos.html";

responder_json(array(
    "ok" => true,
    "mensaje" => "Bienvenido, " . $u["nombre"] . ".",
    "usuario" => array("nombre" => $u["nombre"], "rol" => $u["rol"]),
    "destino" => $destino
));