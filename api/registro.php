<?php
// api/registro.php - Registro de usuarios (rol usuario = 1) con mysqli.
require_once __DIR__ . "/../config/db.php";
require_once __DIR__ . "/../includes/util.php";

solo_metodo("POST");

$nombre = dato_post("nombre");
$correo = dato_post("correo");
$zonaId = (int)(isset($_POST["zona_id"]) ? $_POST["zona_id"] : 0);
$direccion = dato_post("direccion");
$clave = isset($_POST["clave"]) ? (string)$_POST["clave"] : "";
$clave2 = isset($_POST["clave2"]) ? (string)$_POST["clave2"] : "";
$acepto = !empty($_POST["acepto"]);

$errores = array();

$errNombre = validar_nombre($nombre);
if ($errNombre !== "") {
    $errores[] = $errNombre;
}

if ($correo === "") {
    $errores[] = "Escribe tu correo electrónico.";
} elseif (!filter_var($correo, FILTER_VALIDATE_EMAIL) || strlen($correo) > 100) {
    $errores[] = "El correo no tiene un formato válido (ejemplo: nombre@correo.com).";
} else {
    $stmt = $conn->prepare("SELECT id FROM usuarios WHERE correo = ?");
    $stmt->bind_param("s", $correo);
    $stmt->execute();
    if ($stmt->get_result()->num_rows > 0) {
        $errores[] = "Ese correo ya tiene una cuenta. Inicia sesión.";
    }
    $stmt->close();
}

if (!zona_existe($conn, $zonaId)) {
    $errores[] = "Elige tu zona.";
}

if (strlen($direccion) > 150) {
    $errores[] = "La dirección es demasiado larga (máximo 150 caracteres).";
}

$errClave = validar_clave($clave, $clave2);
if ($errClave !== "") {
    $errores[] = $errClave;
}

if (!$acepto) {
    $errores[] = "Debes aceptar el uso de tus datos para continuar.";
}

if (count($errores) > 0) {
    responder_json(array("ok" => false, "errores" => $errores), 422);
}

$hash = password_hash($clave, PASSWORD_DEFAULT);
$dirValor = ($direccion === "") ? null : $direccion;

$stmt = $conn->prepare(
    "INSERT INTO usuarios (nombre, correo, clave_hash, zona_id, direccion, rol_id)
     VALUES (?, ?, ?, ?, ?, 1)"
);
$stmt->bind_param("sssis", $nombre, $correo, $hash, $zonaId, $dirValor);

if (!$stmt->execute()) {
    $esDuplicado = ($conn->errno === 1062);
    $stmt->close();
    if ($esDuplicado) {
        responder_json(array("ok" => false, "errores" => array("Ese correo ya tiene una cuenta. Inicia sesión.")), 422);
    }
    responder_json(array("ok" => false, "error" => "No se pudo crear la cuenta. Intenta de nuevo."), 500);
}

$stmt->close();
responder_json(array("ok" => true, "mensaje" => "Cuenta creada."), 201);
