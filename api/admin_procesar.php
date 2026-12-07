<?php
// Recibe TODAS las peticiones AJAX del módulo de administración.
// Solo acepta el rol admin

// excepciones 
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/../config/db.php";
require_once __DIR__ . "/../includes/funciones.php";

header("Content-Type: application/json; charset=utf-8");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    responder(false, "Método no permitido.");
}

$accion = $_POST["accion"] ?? "";

try {
    switch ($accion) {

        // DASHBOARD (HU-18)
        case "dashboard":
            validarRol("administrador");

            $activos = consultar($conn, "SELECT COUNT(*) AS total FROM usuarios WHERE activo = 1");
            $kgMes = consultar($conn, "SELECT COALESCE(SUM(peso_kg), 0) AS kg FROM entregas
                                       WHERE estado = 'Confirmada'
                                         AND fecha_entrega >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
                                         AND fecha_entrega <= CURDATE()");
            $centros = consultar($conn, "SELECT COUNT(*) AS total FROM centros_acopio WHERE activo = 1");
            $recientes = consultar($conn, "SELECT e.fecha_entrega AS fecha, e.peso_kg AS kg, e.estado,
                                                  m.nombre AS material, z.nombre AS zona
                                           FROM entregas e
                                           INNER JOIN materiales m ON m.id = e.material_id
                                           INNER JOIN centros_acopio c ON c.id = e.centro_id
                                           INNER JOIN zonas z ON z.id = c.zona_id
                                           ORDER BY e.fecha_entrega DESC, e.id DESC LIMIT 5");

            responder(true, "", array(
                "usuarios_activos" => (int)$activos[0]["total"],
                "kg_mes"           => (float)$kgMes[0]["kg"],
                "centros"          => (int)$centros[0]["total"],
                "recientes"        => $recientes
            ));
            break;

        // USUARIOS Y ROLES (HU-13)
        case "listar_usuarios":
            $admin = validarRol("administrador");
            $usuarios = consultar($conn, "SELECT u.id, u.nombre, u.correo, u.activo, r.nombre AS rol
                                          FROM usuarios u INNER JOIN roles r ON r.id = u.rol_id
                                          ORDER BY u.id");
            responder(true, "", array("usuarios" => $usuarios, "yo" => $admin["id"]));
            break;

        case "cambiar_rol":
            $admin = validarRol("administrador");
            $id  = (int)($_POST["id"] ?? 0);
            $rol = trim($_POST["rol"] ?? "");

            if ($id === $admin["id"]) {
                throw new Exception("No puedes cambiar tu propio rol ni desactivar tu propia cuenta.");
            }
            $usuario = consultar($conn, "SELECT nombre FROM usuarios WHERE id = ?", "i", array($id));
            if (count($usuario) === 0) {
                throw new Exception("El usuario no existe.");
            }
            $filaRol = consultar($conn, "SELECT id FROM roles WHERE nombre = ?", "s", array($rol));
            if (count($filaRol) === 0) {
                throw new Exception("El rol elegido no es válido.");
            }

            ejecutar($conn, "UPDATE usuarios SET rol_id = ? WHERE id = ?", "ii", array($filaRol[0]["id"], $id));
            responder(true, $usuario[0]["nombre"] . " ahora tiene el rol de " . $rol . ".");
            break;

        case "cambiar_estado":
            $admin = validarRol("administrador");
            $id     = (int)($_POST["id"] ?? 0);
            $activo = ((int)($_POST["activo"] ?? 0) === 1) ? 1 : 0;

            if ($id === $admin["id"]) {
                throw new Exception("No puedes cambiar tu propio rol ni desactivar tu propia cuenta.");
            }
            $usuario = consultar($conn, "SELECT nombre FROM usuarios WHERE id = ?", "i", array($id));
            if (count($usuario) === 0) {
                throw new Exception("El usuario no existe.");
            }

            ejecutar($conn, "UPDATE usuarios SET activo = ? WHERE id = ?", "ii", array($activo, $id));
            responder(true, "La cuenta de " . $usuario[0]["nombre"] . ($activo ? " fue activada." : " fue desactivada."));
            break;

        // MATERIALES (HU-14)
        case "listar_materiales":
            validarRol("administrador");
            $materiales = consultar($conn, "SELECT id, nombre, puntos_por_kg AS puntos
                                            FROM materiales WHERE activo = 1 ORDER BY id");
            responder(true, "", array("materiales" => $materiales));
            break;

        case "agregar_material":
            validarRol("administrador");
            $nombre = trim($_POST["nombre"] ?? "");
            $puntos = (int)($_POST["puntos"] ?? 0);

            if (mb_strlen($nombre, "UTF-8") < 3 || mb_strlen($nombre, "UTF-8") > 40) {
                throw new Exception("El nombre debe tener entre 3 y 40 caracteres.");
            }
            if ($puntos < 1 || $puntos > 1000) {
                throw new Exception("Los puntos por kg deben estar entre 1 y 1000.");
            }

            $existente = consultar($conn, "SELECT id, activo FROM materiales WHERE nombre = ?", "s", array($nombre));
            if (count($existente) > 0 && (int)$existente[0]["activo"] === 1) {
                throw new Exception("Ese material ya existe en el catálogo.");
            }

            if (count($existente) > 0) {
                // Estaba eliminado: se reactiva con los nuevos puntos
                ejecutar($conn, "UPDATE materiales SET activo = 1, puntos_por_kg = ? WHERE id = ?",
                         "ii", array($puntos, $existente[0]["id"]));
            } else {
                ejecutar($conn, "INSERT INTO materiales (nombre, puntos_por_kg, activo) VALUES (?, ?, 1)",
                         "si", array($nombre, $puntos));
            }
            responder(true, "Material agregado: " . $nombre . ", " . $puntos . " puntos por kg.");
            break;

        case "eliminar_material":
            validarRol("administrador");
            $id = (int)($_POST["id"] ?? 0);

            $material = consultar($conn, "SELECT nombre FROM materiales WHERE id = ? AND activo = 1", "i", array($id));
            if (count($material) === 0) {
                throw new Exception("El material no existe.");
            }
            // No se borra: las entregas ya registradas lo referencian. Solo se marca como inactivo.
            ejecutar($conn, "UPDATE materiales SET activo = 0 WHERE id = ?", "i", array($id));
            responder(true, "Se eliminó " . $material[0]["nombre"] . " del catálogo.");
            break;

        // COMERCIOS Y RECOMPENSAS (HU-15)
        case "listar_comercios":
            validarRol("administrador");
            $comercios = consultar($conn, "SELECT id, nombre FROM comercios WHERE activo = 1 ORDER BY id");
            responder(true, "", array("comercios" => $comercios));
            break;

        case "agregar_comercio":
            validarRol("administrador");
            $nombre = trim($_POST["nombre"] ?? "");

            if (mb_strlen($nombre, "UTF-8") < 3 || mb_strlen($nombre, "UTF-8") > 50) {
                throw new Exception("El nombre del comercio debe tener entre 3 y 50 caracteres.");
            }
            $existente = consultar($conn, "SELECT id, activo FROM comercios WHERE nombre = ?", "s", array($nombre));
            if (count($existente) > 0 && (int)$existente[0]["activo"] === 1) {
                throw new Exception("Ese comercio ya está registrado.");
            }

            if (count($existente) > 0) {
                ejecutar($conn, "UPDATE comercios SET activo = 1 WHERE id = ?", "i", array($existente[0]["id"]));
            } else {
                ejecutar($conn, "INSERT INTO comercios (nombre, activo) VALUES (?, 1)", "s", array($nombre));
            }
            responder(true, "Comercio agregado: " . $nombre . ".");
            break;

        case "listar_recompensas":
            validarRol("administrador");
            $recompensas = consultar($conn, "SELECT r.id, r.nombre, r.categoria, r.costo_puntos AS costo, c.nombre AS comercio
                                             FROM recompensas r INNER JOIN comercios c ON c.id = r.comercio_id
                                             WHERE r.activo = 1 ORDER BY r.costo_puntos, r.id");
            responder(true, "", array("recompensas" => $recompensas));
            break;

        case "agregar_recompensa":
            validarRol("administrador");
            $nombre     = trim($_POST["nombre"] ?? "");
            $comercioId = (int)($_POST["comercio_id"] ?? 0);
            $categoria  = trim($_POST["categoria"] ?? "");
            $costo      = (int)($_POST["costo"] ?? 0);

            if (mb_strlen($nombre, "UTF-8") < 3 || mb_strlen($nombre, "UTF-8") > 50) {
                throw new Exception("El nombre de la recompensa debe tener entre 3 y 50 caracteres.");
            }
            if (count(consultar($conn, "SELECT id FROM comercios WHERE id = ? AND activo = 1", "i", array($comercioId))) === 0) {
                throw new Exception("Elige un comercio aliado válido.");
            }
            if (!in_array($categoria, array("comida", "papeleria", "hogar"), true)) {
                throw new Exception("Elige una categoría válida.");
            }
            if ($costo < 1 || $costo > 10000) {
                throw new Exception("El costo debe estar entre 1 y 10000 puntos.");
            }

            ejecutar($conn, "INSERT INTO recompensas (nombre, comercio_id, categoria, costo_puntos, activo)
                             VALUES (?, ?, ?, ?, 1)", "sisi", array($nombre, $comercioId, $categoria, $costo));
            responder(true, "Recompensa agregada: " . $nombre . ".");
            break;

        case "eliminar_recompensa":
            validarRol("administrador");
            $id = (int)($_POST["id"] ?? 0);

            $recompensa = consultar($conn, "SELECT nombre FROM recompensas WHERE id = ? AND activo = 1", "i", array($id));
            if (count($recompensa) === 0) {
                throw new Exception("La recompensa no existe.");
            }
            // No se borra: los canjes ya hechos la referencian. Solo se marca como inactiva.
            ejecutar($conn, "UPDATE recompensas SET activo = 0 WHERE id = ?", "i", array($id));
            responder(true, "Se eliminó la recompensa " . $recompensa[0]["nombre"] . ".");
            break;

        // REPORTES CON FILTROS (HU-16)
        case "listar_zonas":
            validarRol("administrador");
            $zonas = consultar($conn, "SELECT id, nombre FROM zonas ORDER BY id");
            responder(true, "", array("zonas" => $zonas));
            break;

        case "reporte":
            validarRol("administrador");
            $desde      = trim($_POST["desde"] ?? "");
            $hasta      = trim($_POST["hasta"] ?? "");
            $zonaId     = (int)($_POST["zona_id"] ?? 0);
            $materialId = (int)($_POST["material_id"] ?? 0);

            foreach (array($desde, $hasta) as $fecha) {
                if ($fecha !== "") {
                    $d = DateTime::createFromFormat("Y-m-d", $fecha);
                    if (!$d || $d->format("Y-m-d") !== $fecha) {
                        throw new Exception("Una de las fechas no es válida.");
                    }
                }
            }
            if ($desde !== "" && $hasta !== "" && $desde > $hasta) {
                throw new Exception("La fecha inicial no puede ser mayor que la final.");
            }

            // Solo entregas confirmadas; la zona es la del centro de acopio
            $condiciones = array("e.estado = 'Confirmada'");
            $tipos = "";
            $params = array();
            if ($desde !== "")     { $condiciones[] = "e.fecha_entrega >= ?"; $tipos .= "s"; $params[] = $desde; }
            if ($hasta !== "")     { $condiciones[] = "e.fecha_entrega <= ?"; $tipos .= "s"; $params[] = $hasta; }
            if ($zonaId > 0)       { $condiciones[] = "c.zona_id = ?";        $tipos .= "i"; $params[] = $zonaId; }
            if ($materialId > 0)   { $condiciones[] = "e.material_id = ?";    $tipos .= "i"; $params[] = $materialId; }
            $where = implode(" AND ", $condiciones);

            $origen = "FROM entregas e
                          INNER JOIN materiales m ON m.id = e.material_id
                          INNER JOIN centros_acopio c ON c.id = e.centro_id
                          INNER JOIN zonas z ON z.id = c.zona_id
                          WHERE " . $where;

            $porMaterial = consultar($conn, "SELECT m.nombre AS nombre, COUNT(*) AS entregas, SUM(e.peso_kg) AS kg, SUM(e.puntos) AS puntos "
                                            . $origen . " GROUP BY m.nombre ORDER BY kg DESC", $tipos, $params);
            $porZona = consultar($conn, "SELECT z.nombre AS nombre, COUNT(*) AS entregas, SUM(e.peso_kg) AS kg, SUM(e.puntos) AS puntos "
                                        . $origen . " GROUP BY z.nombre ORDER BY kg DESC", $tipos, $params);

            $cantidad = 0;
            $totalKg = 0;
            $totalPuntos = 0;
            foreach ($porMaterial as $m) {
                $cantidad    += (int)$m["entregas"];
                $totalKg     += (float)$m["kg"];
                $totalPuntos += (int)$m["puntos"];
            }

            responder(true, "", array(
                "cantidad"     => $cantidad,
                "total_kg"     => $totalKg,
                "total_puntos" => $totalPuntos,
                "por_material" => $porMaterial,
                "por_zona"     => $porZona
            ));
            break;

        default:
            throw new Exception("Acción no reconocida.");
    }

} catch (mysqli_sql_exception $e) {
    if ($e->getCode() === 1062) {
        responder(false, "Ese registro ya existe.");
    }
    responder(false, "Error en la base de datos. Intenta de nuevo.");
} catch (Exception $e) {
    responder(false, $e->getMessage());
}