<?php
// includes/util.php - Funciones de validación y respuestas JSON.

function responder_json($datos, $codigo = 200) {
    http_response_code($codigo);
    header("Content-Type: application/json; charset=utf-8");
    echo json_encode($datos);
    exit;
}

function responder_ok($mensaje = "", $extra = array()) {
    $respuesta = array("ok" => true, "mensaje" => $mensaje);
    foreach ($extra as $clave => $valor) {
        $respuesta[$clave] = $valor;
    }
    responder_json($respuesta, 200);
}

function responder_error($errores, $codigo = 400) {
    if (!is_array($errores)) {
        $errores = array($errores);
    }
    $primer_error = count($errores) > 0 ? $errores[0] : "Error en la solicitud.";
    responder_json(array(
        "ok" => false,
        "error" => $primer_error,
        "errores" => $errores
    ), $codigo);
}

function solo_metodo($metodo) {
    if (strtoupper($_SERVER["REQUEST_METHOD"]) !== strtoupper($metodo)) {
        responder_error("Método no permitido.", 405);
    }
}

function solo_post() {
    solo_metodo("POST");
}

function texto_post($campo) {
    if (!isset($_POST[$campo])) {
        return "";
    }
    return trim((string) $_POST[$campo]);
}

function dato_post($campo) {
    return texto_post($campo);
}

function entero_post($campo, $defecto = 0) {
    if (!isset($_POST[$campo]) || $_POST[$campo] === "") {
        return $defecto;
    }
    return (int) $_POST[$campo];
}

function correo_valido($correo) {
    return (bool) filter_var($correo, FILTER_VALIDATE_EMAIL);
}

function clave_valida($clave) {
    if (strlen($clave) < 8) {
        return false;
    }
    return preg_match("/[A-Za-z]/", $clave) && preg_match("/[0-9]/", $clave);
}

function validar_nombre($nombre) {
    $nombre = trim((string) $nombre);
    if ($nombre === "") {
        return "Escribe tu nombre completo.";
    }
    if (mb_strlen($nombre, "UTF-8") < 3 || mb_strlen($nombre, "UTF-8") > 80) {
        return "El nombre debe tener entre 3 y 80 caracteres.";
    }
    return "";
}

function validar_clave($clave, $clave2) {
    if ($clave === "" || $clave2 === "") {
        return "Escribe y confirma tu contraseña.";
    }
    if (!clave_valida($clave)) {
        return "La contraseña debe tener al menos 8 caracteres, incluyendo letras y números.";
    }
    if ($clave !== $clave2) {
        return "Las contraseñas no coinciden.";
    }
    return "";
}

function zona_existe($conn, $zonaId) {
    $zonaId = (int) $zonaId;
    if ($zonaId <= 0) {
        return false;
    }
    $stmt = $conn->prepare("SELECT id FROM zonas WHERE id = ? LIMIT 1");
    if (!$stmt) {
        return false;
    }
    $stmt->bind_param("i", $zonaId);
    $stmt->execute();
    $res = $stmt->get_result();
    $existe = ($res && $res->num_rows > 0);
    $stmt->close();
    return $existe;
}