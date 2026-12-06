<?php
// api/recuperar.php - Recuperación de contraseña con código de 15 minutos (mysqli).
require_once __DIR__ . "/../config/db.php";
require_once __DIR__ . "/../includes/util.php";

define("MOSTRAR_CODIGO", true);

solo_metodo("POST");

$accion = dato_post("accion");
$correo = dato_post("correo");

if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) {
    responder_json(array("ok" => false, "error" => "Escribe un correo con formato válido."), 422);
}

$stmt = $conn->prepare("SELECT id FROM usuarios WHERE correo = ? AND activo = 1");
$stmt->bind_param("s", $correo);
$stmt->execute();
$filaUsuario = $stmt->get_result()->fetch_assoc();
$stmt->close();
$usuarioId = $filaUsuario ? (int)$filaUsuario["id"] : 0;

if ($accion === "solicitar") {
    $respuesta = array(
        "ok" => true,
        "mensaje" => "Si el correo está registrado, enviaremos un código de verificación válido por 15 minutos."
    );
    if ($usuarioId > 0) {
        $codigo = (string)mt_rand(100000, 999999);
        $usado = 1;
        $stmtUpd = $conn->prepare("UPDATE recuperacion_clave SET usado = ? WHERE usuario_id = ?");
        $stmtUpd->bind_param("ii", $usado, $usuarioId);
        $stmtUpd->execute();
        $stmtUpd->close();

        $codigoHash = password_hash($codigo, PASSWORD_DEFAULT);
        $stmtIns = $conn->prepare(
            "INSERT INTO recuperacion_clave (usuario_id, codigo_hash, expira_en)
             VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))"
        );
        $stmtIns->bind_param("is", $usuarioId, $codigoHash);
        $stmtIns->execute();
        $stmtIns->close();

        if (MOSTRAR_CODIGO) {
            $respuesta["codigo_demo"] = $codigo;
        }
    }
    responder_json($respuesta);
}

if ($accion === "restablecer") {
    $codigo = dato_post("codigo");
    $clave = isset($_POST["clave"]) ? (string)$_POST["clave"] : "";
    $clave2 = isset($_POST["clave2"]) ? (string)$_POST["clave2"] : "";
    $errores = array();

    $fila = null;
    if ($usuarioId > 0) {
        $stmt = $conn->prepare(
            "SELECT id, codigo_hash FROM recuperacion_clave
             WHERE usuario_id = ? AND usado = 0 AND expira_en > NOW()
             ORDER BY id DESC LIMIT 1"
        );
        $stmt->bind_param("i", $usuarioId);
        $stmt->execute();
        $fila = $stmt->get_result()->fetch_assoc();
        $stmt->close();
    }

    if ($codigo === "") {
        $errores[] = "Escribe el código de verificación.";
    } elseif (!$fila || !password_verify($codigo, $fila["codigo_hash"])) {
        $errores[] = "El código es incorrecto o ya venció.";
    }

    $errClave = validar_clave($clave, $clave2);
    if ($errClave !== "") {
        $errores[] = $errClave;
    }

    if (count($errores) > 0) {
        responder_json(array("ok" => false, "errores" => $errores), 422);
    }

    $conn->begin_transaction();
    try {
        $nuevoHash = password_hash($clave, PASSWORD_DEFAULT);
        $stmt1 = $conn->prepare("UPDATE usuarios SET clave_hash = ? WHERE id = ?");
        $stmt1->bind_param("si", $nuevoHash, $usuarioId);
        $stmt1->execute();
        $stmt1->close();

        $codId = (int)$fila["id"];
        $usado = 1;
        $stmt2 = $conn->prepare("UPDATE recuperacion_clave SET usado = ? WHERE id = ?");
        $stmt2->bind_param("ii", $usado, $codId);
        $stmt2->execute();
        $stmt2->close();

        $conn->commit();
    } catch (Exception $e) {
        $conn->rollback();
        responder_json(array("ok" => false, "error" => "No se pudo actualizar la contraseña."), 500);
    }

    responder_json(array("ok" => true, "mensaje" => "Contraseña actualizada."));
}

responder_json(array("ok" => false, "error" => "Acción no válida."), 400);
