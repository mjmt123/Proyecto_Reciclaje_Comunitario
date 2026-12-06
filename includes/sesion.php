<?php
// includes/sesion.php - Manejo de sesión PHP para usuarios y roles.

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

function iniciar_sesion_usuario($usuario) {
    session_regenerate_id(true);
    $_SESSION["usuario_id"] = (int) $usuario["id"];
    $_SESSION["usuario_nombre"] = $usuario["nombre"];
    $_SESSION["usuario_correo"] = $usuario["correo"];
    $_SESSION["usuario_rol_id"] = (int) $usuario["rol_id"];
    $_SESSION["usuario_rol"] = isset($usuario["rol"]) ? $usuario["rol"] : "";
}

function usuario_actual() {
    if (!isset($_SESSION["usuario_id"])) {
        return null;
    }
    return array(
        "id" => (int) $_SESSION["usuario_id"],
        "nombre" => $_SESSION["usuario_nombre"],
        "correo" => $_SESSION["usuario_correo"],
        "rol_id" => (int) $_SESSION["usuario_rol_id"],
        "rol" => isset($_SESSION["usuario_rol"]) ? $_SESSION["usuario_rol"] : ""
    );
}

function cerrar_sesion_usuario() {
    $_SESSION = array();
    if (ini_get("session.use_cookies")) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            "",
            time() - 42000,
            $params["path"],
            $params["domain"],
            $params["secure"],
            $params["httponly"]
        );
    }
    session_destroy();
}