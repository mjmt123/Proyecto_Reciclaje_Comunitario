<?php
// config/db.php - Conexión a MySQL con mysqli para XAMPP.

$host = "localhost";
$usuario = "root";
$contrasena = "";
$bd = "reciclaje_comunitario";

$conn = new mysqli($host, $usuario, $contrasena, $bd);

if ($conn->connect_error) {
    http_response_code(500);
    header("Content-Type: application/json; charset=utf-8");
    echo json_encode(array("ok" => false, "error" => "No se pudo conectar con la base de datos."));
    exit;
}

$conn->set_charset("utf8mb4");