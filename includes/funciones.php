<?php
// Funciones reutilizables para los endpoints

require_once __DIR__ . "/sesion.php";

// excepciones
set_error_handler(function ($nivel, $mensaje, $archivo, $linea) {
    throw new ErrorException($mensaje, 0, $nivel, $archivo, $linea);
});


function responder($ok, $mensaje, $extra = array())
{
    echo json_encode(array_merge(array("ok" => $ok, "mensaje" => $mensaje), $extra), JSON_UNESCAPED_UNICODE);
    exit;
}

// CONSULTAS PREPARADAS

// SELECT
function consultar($conn, $sql, $tipos = "", $params = array())
{
    $stmt = $conn->prepare($sql);
    if ($tipos !== "") {
        $stmt->bind_param($tipos, ...$params);
    }
    $stmt->execute();
    $filas = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();
    return $filas;
}

// INSERT / UPDATE
function ejecutar($conn, $sql, $tipos = "", $params = array())
{
    $stmt = $conn->prepare($sql);
    if ($tipos !== "") {
        $stmt->bind_param($tipos, ...$params);
    }
    $stmt->execute();
    $filas = $stmt->affected_rows;
    $stmt->close();
    return $filas;
}

// ROLES
// Corta la petición si no hay sesión o si el rol no coincide
function validarRol($rol)
{
    $usuario = usuario_actual();
    if ($usuario === null) {
        responder(false, "Tu sesión expiró. Inicia sesión de nuevo.", array("sesion" => false));
    }
    if ($usuario["rol"] !== $rol) {
        throw new Exception("No tienes permiso para realizar esta acción.");
    }
    return $usuario;
}