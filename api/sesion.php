<?php
// api/sesion.php - Devuelve el usuario en sesión o null.
require_once __DIR__ . "/../includes/util.php";
require_once __DIR__ . "/../includes/sesion.php";

solo_metodo("GET");
responder_json(array("ok" => true, "usuario" => usuario_actual()));