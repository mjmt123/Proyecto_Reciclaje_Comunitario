<?php
// api/perfil.php - Consultar (GET) y actualizar (POST) perfil con mysqli.
require_once __DIR__ . "/../config/db.php";
require_once __DIR__ . "/../includes/util.php";
require_once __DIR__ . "/../includes/sesion.php";

function requiere_login() {
    $u = usuario_actual();
    if (!$u) {
        responder_error("Debes iniciar sesión para continuar.", 401);
    }
    return $u;
}

$u = requiere_login();

if ($_SERVER["REQUEST_METHOD"] === "GET") {
    $stmt = $conn->prepare("SELECT nombre, correo, zona_id, direccion FROM usuarios WHERE id = ?");
    $stmt->bind_param("i", $u["id"]);
    $stmt->execute();
    $perfil = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if ($perfil) {
        $perfil["zona_id"] = (int)$perfil["zona_id"];
    }
    responder_json(array("ok" => true, "perfil" => $perfil));
}

solo_metodo("POST");

$nombre = dato_post("nombre");
$zonaId = (int)(isset($_POST["zona_id"]) ? $_POST["zona_id"] : 0);
$direccion = dato_post("direccion");
$actual = isset($_POST["clave_actual"]) ? (string)$_POST["clave_actual"] : "";
$nueva = isset($_POST["clave_nueva"]) ? (string)$_POST["clave_nueva"] : "";
$nueva2 = isset($_POST["clave_nueva2"]) ? (string)$_POST["clave_nueva2"] : "";

$errores = array();

$errNombre = validar_nombre($nombre);
if ($errNombre !== "") {
    $errores[] = $errNombre;
}
if (!zona_existe($conn, $zonaId)) {
    $errores[] = "Elige tu zona.";
}
if (strlen($direccion) > 150) {
    $errores[] = "La dirección es demasiado larga (máximo 150 caracteres).";
}

$cambiaClave = ($actual !== "" || $nueva !== "" || $nueva2 !== "");
$nuevoHash = null;

if ($cambiaClave) {
    $stmt = $conn->prepare("SELECT clave_hash FROM usuarios WHERE id = ?");
    $stmt->bind_param("i", $u["id"]);
    $stmt->execute();
    $fila = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    $hashActual = $fila ? $fila["clave_hash"] : "";
    if (!password_verify($actual, $hashActual)) {
        $errores[] = "La contraseña actual no es correcta.";
    } else {
        $errClave = validar_clave($nueva, $nueva2);
        if ($errClave !== "") {
            $errores[] = $errClave;
        } elseif ($nueva === $actual) {
            $errores[] = "La nueva contraseña debe ser distinta a la actual.";
        } else {
            $nuevoHash = password_hash($nueva, PASSWORD_DEFAULT);
        }
    }
}

if (count($errores) > 0) {
    responder_json(array("ok" => false, "errores" => $errores), 422);
}

$dirValor = ($direccion === "") ? null : $direccion;

if ($cambiaClave && $nuevoHash !== null) {
    $stmt = $conn->prepare("UPDATE usuarios SET nombre = ?, zona_id = ?, direccion = ?, clave_hash = ? WHERE id = ?");
    $stmt->bind_param("sissi", $nombre, $zonaId, $dirValor, $nuevoHash, $u["id"]);
} else {
    $stmt = $conn->prepare("UPDATE usuarios SET nombre = ?, zona_id = ?, direccion = ? WHERE id = ?");
    $stmt->bind_param("sisi", $nombre, $zonaId, $dirValor, $u["id"]);
}

$ok = $stmt->execute();
$stmt->close();

if (!$ok) {
    responder_json(array("ok" => false, "error" => "No se pudieron guardar los cambios."), 500);
}

$_SESSION["usuario_nombre"] = $nombre;
responder_json(array("ok" => true, "mensaje" => "Tus datos se actualizaron correctamente.", "nombre" => $nombre));