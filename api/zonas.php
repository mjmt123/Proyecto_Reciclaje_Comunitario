<?php
// api/zonas.php - Devuelve el catálogo de zonas en JSON.

require_once __DIR__ . "/../config/db.php";
require_once __DIR__ . "/../includes/util.php";

solo_metodo("GET");

$sql = "SELECT id, nombre FROM zonas ORDER BY id ASC";
$resultado = $conn->query($sql);

if (!$resultado) {
    responder_error("Error al consultar las zonas.", 500);
}

$zonas = array();
while ($fila = $resultado->fetch_assoc()) {
    $zonas[] = array(
        "id" => (int) $fila["id"],
        "nombre" => $fila["nombre"]
    );
}

responder_ok("", array("zonas" => $zonas));