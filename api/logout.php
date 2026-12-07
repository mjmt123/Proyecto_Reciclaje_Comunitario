<?php
// api/logout.php - Cierra la sesión actual.
require_once __DIR__ . "/../includes/util.php";
require_once __DIR__ . "/../includes/sesion.php";

cerrar_sesion_usuario();
responder_json(array("ok" => true, "mensaje" => "Sesión cerrada."));