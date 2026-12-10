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

// SESIÓN VIGENTE (módulos de reciclaje y centros)
// Devuelve el usuario en sesión con su rol y estado ACTUALES en la base de datos
// (si el administrador cambió el rol o desactivó la cuenta, se nota de inmediato).
// Devuelve null si no hay sesión o la cuenta ya no está activa.
function usuarioVigente($conn)
{
    $sesion = usuario_actual();
    if ($sesion === null) {
        return null;
    }
    $filas = consultar($conn, "SELECT u.id, u.nombre, u.correo, u.activo, r.nombre AS rol
                               FROM usuarios u INNER JOIN roles r ON r.id = u.rol_id
                               WHERE u.id = ?", "i", array($sesion["id"]));
    if (count($filas) === 0 || (int)$filas[0]["activo"] !== 1) {
        cerrar_sesion_usuario();
        return null;
    }
    return array(
        "id"     => (int)$filas[0]["id"],
        "nombre" => $filas[0]["nombre"],
        "correo" => $filas[0]["correo"],
        "rol"    => $filas[0]["rol"]
    );
}

// Corta la petición si no hay sesión; sirve para cualquier rol
function validarSesion($conn)
{
    $usuario = usuarioVigente($conn);
    if ($usuario === null) {
        responder(false, "Tu sesión expiró. Inicia sesión de nuevo.", array("sesion" => false));
    }
    return $usuario;
}

// Igual que validarSesion, pero además exige que el rol esté en la lista
function validarRoles($conn, $roles)
{
    $usuario = validarSesion($conn);
    if (!in_array($usuario["rol"], $roles, true)) {
        throw new Exception("No tienes permiso para realizar esta acción.");
    }
    return $usuario;
}
