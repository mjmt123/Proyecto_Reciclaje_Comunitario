<?php
// Recibe las peticiones AJAX del módulo de centros de acopio (HU-10 a HU-12).
//
// Públicas (sin sesión):   catalogos, listar_centros, detalle_centro, listar_rutas
// Administrador:           crear_centro, eliminar_centro
// Admin o encargado*:      editar_centro   (*solo de los centros que tiene asignados)
// Encargado y admin:       mis_centros, entregas_centro, confirmar_entrega

// excepciones
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/../config/db.php";
require_once __DIR__ . "/../includes/funciones.php";

header("Content-Type: application/json; charset=utf-8");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    responder(false, "Método no permitido.");
}

// Materiales (activos) que acepta cada centro: devuelve array[centro_id] = [ {id, nombre}, ... ]
function materialesPorCentro($conn, $idsCentros)
{
    $resultado = array();
    if (count($idsCentros) === 0) {
        return $resultado;
    }
    $marcas = implode(",", array_fill(0, count($idsCentros), "?"));
    $filas = consultar($conn, "SELECT cm.centro_id, m.id, m.nombre
                               FROM centro_material cm INNER JOIN materiales m ON m.id = cm.material_id
                               WHERE m.activo = 1 AND cm.centro_id IN ($marcas)
                               ORDER BY m.id", str_repeat("i", count($idsCentros)), $idsCentros);
    foreach ($idsCentros as $id) {
        $resultado[$id] = array();
    }
    foreach ($filas as $f) {
        $resultado[(int)$f["centro_id"]][] = array("id" => (int)$f["id"], "nombre" => $f["nombre"]);
    }
    return $resultado;
}

// ¿Puede esta persona gestionar (editar, confirmar entregas) este centro?
// El administrador gestiona todos; el encargado, solo los que tiene asignados.
function puedeGestionarCentro($conn, $usuario, $centroId)
{
    if ($usuario === null) {
        return false;
    }
    if ($usuario["rol"] === "administrador") {
        return true;
    }
    if ($usuario["rol"] !== "encargado") {
        return false;
    }
    $fila = consultar($conn, "SELECT 1 AS ok FROM centro_encargado WHERE centro_id = ? AND usuario_id = ?",
        "ii", array($centroId, $usuario["id"]));
    return count($fila) > 0;
}

// Valida los datos del formulario de centro y devuelve los valores limpios
function leerDatosCentro($conn, $leerEncargados)
{
    $d = array(
        "nombre"    => trim($_POST["nombre"] ?? ""),
        "zona_id"   => (int)($_POST["zona_id"] ?? 0),
        "direccion" => trim($_POST["direccion"] ?? ""),
        "telefono"  => trim($_POST["telefono"] ?? ""),
        "horario"   => trim($_POST["horario"] ?? ""),
        "materiales" => array(),
        "encargados" => array()
    );

    $len = function ($t) { return mb_strlen($t, "UTF-8"); };
    if ($len($d["nombre"]) < 3 || $len($d["nombre"]) > 80) {
        throw new Exception("El nombre debe tener entre 3 y 80 caracteres.");
    }
    $zona = consultar($conn, "SELECT id FROM zonas WHERE id = ?", "i", array($d["zona_id"]));
    if (count($zona) === 0) {
        throw new Exception("Selecciona una zona válida.");
    }
    if ($len($d["direccion"]) < 5 || $len($d["direccion"]) > 150) {
        throw new Exception("La dirección debe tener entre 5 y 150 caracteres.");
    }
    if (!preg_match("/^[0-9+\- ]{8,15}$/", $d["telefono"])) {
        throw new Exception("El teléfono debe tener entre 8 y 15 números.");
    }
    if ($len($d["horario"]) < 3 || $len($d["horario"]) > 80) {
        throw new Exception("El horario debe tener entre 3 y 80 caracteres.");
    }

    // Materiales: lista de ids, todos deben existir y estar activos
    $materiales = isset($_POST["materiales"]) && is_array($_POST["materiales"]) ? $_POST["materiales"] : array();
    foreach ($materiales as $m) {
        $d["materiales"][(int)$m] = (int)$m;
    }
    $d["materiales"] = array_values($d["materiales"]);
    if (count($d["materiales"]) === 0) {
        throw new Exception("Marca al menos un material aceptado.");
    }
    foreach ($d["materiales"] as $mid) {
        $ok = consultar($conn, "SELECT id FROM materiales WHERE id = ? AND activo = 1", "i", array($mid));
        if (count($ok) === 0) {
            throw new Exception("Alguno de los materiales elegidos no es válido.");
        }
    }

    // Encargados (opcional, solo los define el administrador): usuarios activos con rol encargado
    $encargados = $leerEncargados && isset($_POST["encargados"]) && is_array($_POST["encargados"]) ? $_POST["encargados"] : array();
    foreach ($encargados as $e) {
        $d["encargados"][(int)$e] = (int)$e;
    }
    $d["encargados"] = array_values($d["encargados"]);
    foreach ($d["encargados"] as $eid) {
        $ok = consultar($conn, "SELECT u.id FROM usuarios u INNER JOIN roles r ON r.id = u.rol_id
                                WHERE u.id = ? AND u.activo = 1 AND r.nombre = 'encargado'", "i", array($eid));
        if (count($ok) === 0) {
            throw new Exception("Alguna de las personas elegidas como encargadas no es válida.");
        }
    }
    return $d;
}

// Reemplaza los materiales aceptados de un centro
function guardarMaterialesCentro($conn, $centroId, $materiales)
{
    ejecutar($conn, "DELETE FROM centro_material WHERE centro_id = ?", "i", array($centroId));
    foreach ($materiales as $mid) {
        ejecutar($conn, "INSERT INTO centro_material (centro_id, material_id) VALUES (?, ?)", "ii", array($centroId, $mid));
    }
}

// Reemplaza las personas encargadas de un centro
function guardarEncargadosCentro($conn, $centroId, $encargados)
{
    ejecutar($conn, "DELETE FROM centro_encargado WHERE centro_id = ?", "i", array($centroId));
    foreach ($encargados as $uid) {
        ejecutar($conn, "INSERT INTO centro_encargado (centro_id, usuario_id) VALUES (?, ?)", "ii", array($centroId, $uid));
    }
}

$accion = $_POST["accion"] ?? "";

try {
    switch ($accion) {

        // Zonas y materiales para los filtros y formularios (públicas)
        case "catalogos":
            $zonas = consultar($conn, "SELECT id, nombre FROM zonas ORDER BY id");
            $materiales = consultar($conn, "SELECT id, nombre FROM materiales WHERE activo = 1 ORDER BY id");
            $extra = array();

            // La lista de personas encargadas solo se entrega al administrador
            $u = usuarioVigente($conn);
            if ($u !== null && $u["rol"] === "administrador") {
                $extra["encargados"] = consultar($conn, "SELECT u.id, u.nombre FROM usuarios u
                                                         INNER JOIN roles r ON r.id = u.rol_id
                                                         WHERE u.activo = 1 AND r.nombre = 'encargado' ORDER BY u.nombre");
            }
            $extra["rol"] = $u === null ? "" : $u["rol"];
            responder(true, "", array_merge(array("zonas" => $zonas, "materiales" => $materiales), $extra));
            break;

        // DIRECTORIO (HU-10)
        case "listar_centros":
            $q       = trim($_POST["q"] ?? "");
            $zonaId  = (int)($_POST["zona_id"] ?? 0);
            $matId   = (int)($_POST["material_id"] ?? 0);

            $sql = "SELECT c.id, c.nombre, c.direccion, c.telefono, c.horario, z.nombre AS zona
                    FROM centros_acopio c INNER JOIN zonas z ON z.id = c.zona_id
                    WHERE c.activo = 1";
            $tipos = "";
            $params = array();
            if ($q !== "") {
                $like = "%" . addcslashes($q, "%_\\") . "%";
                $sql .= " AND (c.nombre LIKE ? OR c.direccion LIKE ?)";
                $tipos .= "ss";
                $params[] = $like;
                $params[] = $like;
            }
            if ($zonaId > 0) {
                $sql .= " AND c.zona_id = ?";
                $tipos .= "i";
                $params[] = $zonaId;
            }
            if ($matId > 0) {
                $sql .= " AND EXISTS (SELECT 1 FROM centro_material cm WHERE cm.centro_id = c.id AND cm.material_id = ?)";
                $tipos .= "i";
                $params[] = $matId;
            }
            $sql .= " ORDER BY c.nombre";

            $centros = consultar($conn, $sql, $tipos, $params);
            $ids = array();
            foreach ($centros as $c) {
                $ids[] = (int)$c["id"];
            }
            $mats = materialesPorCentro($conn, $ids);
            foreach ($centros as $i => $c) {
                $centros[$i]["materiales"] = $mats[(int)$c["id"]];
            }
            responder(true, "", array("centros" => $centros));
            break;

        case "detalle_centro":
            $id = (int)($_POST["id"] ?? 0);
            $filas = consultar($conn, "SELECT c.id, c.nombre, c.direccion, c.telefono, c.horario,
                                              z.id AS zona_id, z.nombre AS zona
                                       FROM centros_acopio c INNER JOIN zonas z ON z.id = c.zona_id
                                       WHERE c.id = ? AND c.activo = 1", "i", array($id));
            if (count($filas) === 0) {
                throw new Exception("No encontramos ese centro de acopio.");
            }
            $centro = $filas[0];
            $mats = materialesPorCentro($conn, array($id));
            $centro["materiales"] = $mats[$id];

            $u = usuarioVigente($conn);
            $permisos = array(
                "editar"   => puedeGestionarCentro($conn, $u, $id),
                "eliminar" => $u !== null && $u["rol"] === "administrador"
            );
            // Solo el administrador ve (y puede cambiar) quiénes son encargados del centro
            if ($permisos["eliminar"]) {
                $enc = consultar($conn, "SELECT usuario_id FROM centro_encargado WHERE centro_id = ?", "i", array($id));
                $centro["encargados"] = array_map(function ($f) { return (int)$f["usuario_id"]; }, $enc);
            }
            responder(true, "", array("centro" => $centro, "permisos" => $permisos));
            break;

        // CRUD DE CENTROS (HU-11)
        case "crear_centro":
            validarRoles($conn, array("administrador"));
            $d = leerDatosCentro($conn, true);

            $repetido = consultar($conn, "SELECT id FROM centros_acopio WHERE nombre = ? AND zona_id = ? AND activo = 1",
                "si", array($d["nombre"], $d["zona_id"]));
            if (count($repetido) > 0) {
                throw new Exception("Ya existe un centro con ese nombre en esa zona.");
            }

            // El centro, sus materiales y sus encargados se guardan juntos o no se guarda nada
            $conn->begin_transaction();
            try {
                ejecutar($conn, "INSERT INTO centros_acopio (nombre, zona_id, direccion, telefono, horario, activo)
                                 VALUES (?, ?, ?, ?, ?, 1)",
                    "sisss", array($d["nombre"], $d["zona_id"], $d["direccion"], $d["telefono"], $d["horario"]));
                $nuevoId = (int)$conn->insert_id;
                guardarMaterialesCentro($conn, $nuevoId, $d["materiales"]);
                guardarEncargadosCentro($conn, $nuevoId, $d["encargados"]);
                $conn->commit();
            } catch (Throwable $e) {
                $conn->rollback();
                throw $e;
            }
            responder(true, "El centro \"" . $d["nombre"] . "\" fue registrado.", array("id" => $nuevoId));
            break;

        case "editar_centro":
            $u = validarRoles($conn, array("administrador", "encargado"));
            $id = (int)($_POST["id"] ?? 0);

            $actual = consultar($conn, "SELECT id FROM centros_acopio WHERE id = ? AND activo = 1", "i", array($id));
            if (count($actual) === 0) {
                throw new Exception("No encontramos ese centro de acopio.");
            }
            if (!puedeGestionarCentro($conn, $u, $id)) {
                throw new Exception("No tienes permiso para editar este centro.");
            }
            $d = leerDatosCentro($conn, $u["rol"] === "administrador");

            $repetido = consultar($conn, "SELECT id FROM centros_acopio WHERE nombre = ? AND zona_id = ? AND activo = 1 AND id <> ?",
                "sii", array($d["nombre"], $d["zona_id"], $id));
            if (count($repetido) > 0) {
                throw new Exception("Ya existe un centro con ese nombre en esa zona.");
            }

            $conn->begin_transaction();
            try {
                ejecutar($conn, "UPDATE centros_acopio SET nombre = ?, zona_id = ?, direccion = ?, telefono = ?, horario = ?
                                 WHERE id = ?",
                    "sisssi", array($d["nombre"], $d["zona_id"], $d["direccion"], $d["telefono"], $d["horario"], $id));
                guardarMaterialesCentro($conn, $id, $d["materiales"]);
                // Quién administra el centro solo lo cambia el administrador
                if ($u["rol"] === "administrador") {
                    guardarEncargadosCentro($conn, $id, $d["encargados"]);
                }
                $conn->commit();
            } catch (Throwable $e) {
                $conn->rollback();
                throw $e;
            }
            responder(true, "Los cambios del centro se guardaron.");
            break;

        // Se marca como inactivo (no se borra) para conservar el historial de entregas
        case "eliminar_centro":
            validarRoles($conn, array("administrador"));
            $id = (int)($_POST["id"] ?? 0);

            $centro = consultar($conn, "SELECT nombre FROM centros_acopio WHERE id = ? AND activo = 1", "i", array($id));
            if (count($centro) === 0) {
                throw new Exception("No encontramos ese centro de acopio.");
            }
            $pend = consultar($conn, "SELECT COUNT(*) AS total FROM entregas WHERE centro_id = ? AND estado = 'Pendiente'",
                "i", array($id));
            if ((int)$pend[0]["total"] > 0) {
                $n = (int)$pend[0]["total"];
                throw new Exception("El centro tiene " . $n . ($n === 1 ? " entrega por confirmar" : " entregas por confirmar") .
                    ". Confírmalas antes de desactivarlo para no dejar puntos sin asignar.");
            }
            ejecutar($conn, "UPDATE centros_acopio SET activo = 0 WHERE id = ?", "i", array($id));
            responder(true, "El centro \"" . $centro[0]["nombre"] . "\" fue desactivado.");
            break;

        // PANEL DEL ENCARGADO (HU-12)
        case "mis_centros":
            $u = validarRoles($conn, array("encargado", "administrador"));
            $sql = "SELECT c.id, c.nombre,
                           (SELECT COUNT(*) FROM entregas e WHERE e.centro_id = c.id AND e.estado = 'Pendiente') AS pendientes
                    FROM centros_acopio c WHERE c.activo = 1";
            if ($u["rol"] === "administrador") {
                $centros = consultar($conn, $sql . " ORDER BY c.nombre");
            } else {
                $centros = consultar($conn, $sql . " AND c.id IN (SELECT centro_id FROM centro_encargado WHERE usuario_id = ?)
                                                    ORDER BY c.nombre", "i", array($u["id"]));
            }
            responder(true, "", array("centros" => $centros));
            break;

        case "entregas_centro":
            $u = validarRoles($conn, array("encargado", "administrador"));
            $centroId = (int)($_POST["centro_id"] ?? 0);
            $estado   = trim($_POST["estado"] ?? "");
            if (!puedeGestionarCentro($conn, $u, $centroId)) {
                throw new Exception("No tienes permiso para ver las entregas de este centro.");
            }

            $sql = "SELECT e.id, e.fecha_entrega AS fecha, e.peso_kg AS kg, e.estado, e.puntos, e.notas,
                           u.nombre AS persona, m.nombre AS material,
                           ROUND(e.peso_kg * m.puntos_por_kg) AS puntos_estimados
                    FROM entregas e
                    INNER JOIN usuarios u ON u.id = e.usuario_id
                    INNER JOIN materiales m ON m.id = e.material_id
                    WHERE e.centro_id = ?";
            $tipos = "i";
            $params = array($centroId);
            if ($estado === "Pendiente" || $estado === "Confirmada") {
                $sql .= " AND e.estado = ?";
                $tipos .= "s";
                $params[] = $estado;
            }
            // Primero las pendientes, luego lo más reciente
            $sql .= " ORDER BY (e.estado = 'Pendiente') DESC, e.fecha_entrega DESC, e.id DESC";

            $entregas = consultar($conn, $sql, $tipos, $params);
            $pendientes = 0;
            foreach ($entregas as $i => $e) {
                $entregas[$i]["kg"] = (float)$e["kg"];
                $entregas[$i]["puntos"] = (int)$e["puntos"];
                $entregas[$i]["puntos_estimados"] = (int)$e["puntos_estimados"];
                if ($e["estado"] === "Pendiente") {
                    $pendientes++;
                }
            }
            responder(true, "", array("entregas" => $entregas, "pendientes" => $pendientes));
            break;

        // Confirma la entrega y asigna los puntos: peso x puntos por kg del material.
        // Es un único UPDATE condicionado a que siga "Pendiente": si dos encargados
        // pulsan el botón a la vez, solo uno acredita los puntos.
        case "confirmar_entrega":
            $u = validarRoles($conn, array("encargado", "administrador"));
            $id = (int)($_POST["id"] ?? 0);

            $filas = consultar($conn, "SELECT e.id, e.centro_id, e.estado, us.nombre AS persona
                                       FROM entregas e INNER JOIN usuarios us ON us.id = e.usuario_id
                                       WHERE e.id = ?", "i", array($id));
            if (count($filas) === 0) {
                throw new Exception("Esa entrega no existe.");
            }
            if (!puedeGestionarCentro($conn, $u, (int)$filas[0]["centro_id"])) {
                throw new Exception("No tienes permiso para confirmar entregas de este centro.");
            }

            $cambiadas = ejecutar($conn, "UPDATE entregas e INNER JOIN materiales m ON m.id = e.material_id
                                          SET e.estado = 'Confirmada',
                                              e.puntos = ROUND(e.peso_kg * m.puntos_por_kg),
                                              e.confirmada_por = ?,
                                              e.confirmada_en = NOW()
                                          WHERE e.id = ? AND e.estado = 'Pendiente'", "ii", array($u["id"], $id));
            if ($cambiadas === 0) {
                throw new Exception("Esa entrega ya había sido confirmada.");
            }
            $dato = consultar($conn, "SELECT puntos FROM entregas WHERE id = ?", "i", array($id));
            responder(true, "Entrega de " . $filas[0]["persona"] . " confirmada. Se asignaron " . $dato[0]["puntos"] . " puntos.",
                array("puntos" => (int)$dato[0]["puntos"]));
            break;

        // RUTAS DE RECOLECCIÓN (públicas)
        case "listar_rutas":
            $zonaId = (int)($_POST["zona_id"] ?? 0);
            $sql = "SELECT r.id, r.nombre, r.dia, TIME_FORMAT(r.hora, '%H:%i') AS hora, z.nombre AS zona
                    FROM rutas r INNER JOIN zonas z ON z.id = r.zona_id";
            $tipos = "";
            $params = array();
            if ($zonaId > 0) {
                $sql .= " WHERE r.zona_id = ?";
                $tipos = "i";
                $params[] = $zonaId;
            }
            $sql .= " ORDER BY FIELD(r.dia, 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'), r.hora";
            $rutas = consultar($conn, $sql, $tipos, $params);

            $mats = consultar($conn, "SELECT rm.ruta_id, m.nombre FROM ruta_material rm
                                      INNER JOIN materiales m ON m.id = rm.material_id
                                      WHERE m.activo = 1 ORDER BY m.id");
            foreach ($rutas as $i => $r) {
                $rutas[$i]["materiales"] = array();
                foreach ($mats as $m) {
                    if ((int)$m["ruta_id"] === (int)$r["id"]) {
                        $rutas[$i]["materiales"][] = $m["nombre"];
                    }
                }
            }
            responder(true, "", array("rutas" => $rutas));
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
