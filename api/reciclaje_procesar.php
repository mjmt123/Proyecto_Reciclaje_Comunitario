<?php
// Recibe las peticiones AJAX del módulo de reciclaje y puntos (HU-06 a HU-09).
// Cualquier usuario con sesión iniciada puede usarlo; cada persona solo ve sus propios datos.
//
// Acciones: datos_entrega, registrar_entrega, historial, resumen_puntos,
//           catalogo, detalle_recompensa, canjear

// excepciones
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

require_once __DIR__ . "/../config/db.php";
require_once __DIR__ . "/../includes/funciones.php";

date_default_timezone_set("America/Costa_Rica");
header("Content-Type: application/json; charset=utf-8");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    responder(false, "Método no permitido.");
}

// SALDO CALCULADO (HU-08)
// No hay una columna "saldo": siempre se calcula con lo que está registrado.
//   saldo = puntos de entregas CONFIRMADAS - puntos de canjes realizados
function calcularSaldo($conn, $usuarioId)
{
    $ganados = consultar($conn, "SELECT COALESCE(SUM(puntos), 0) AS total
                                 FROM entregas WHERE usuario_id = ? AND estado = 'Confirmada'", "i", array($usuarioId));
    $gastados = consultar($conn, "SELECT COALESCE(SUM(costo_puntos), 0) AS total
                                  FROM canjes WHERE usuario_id = ?", "i", array($usuarioId));
    $g = (int)$ganados[0]["total"];
    $c = (int)$gastados[0]["total"];
    return array("ganados" => $g, "gastados" => $c, "saldo" => $g - $c);
}

// Código del comercio, por ejemplo RC-7K2M9Q (sin letras que se confundan)
function generarCodigoCanje()
{
    $letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    $codigo = "";
    for ($i = 0; $i < 6; $i++) {
        $codigo .= $letras[random_int(0, strlen($letras) - 1)];
    }
    return "RC-" . $codigo;
}

$accion = $_POST["accion"] ?? "";

try {
    switch ($accion) {

        // Materiales y centros para el formulario de entrega
        case "datos_entrega":
            validarSesion($conn);

            $materiales = consultar($conn, "SELECT id, nombre, puntos_por_kg FROM materiales
                                            WHERE activo = 1 ORDER BY id");
            $centros = consultar($conn, "SELECT id, nombre FROM centros_acopio WHERE activo = 1 ORDER BY nombre");
            $acepta = consultar($conn, "SELECT centro_id, material_id FROM centro_material");

            // Cada centro lleva la lista de materiales que acepta (para filtrar el formulario)
            foreach ($centros as $i => $c) {
                $centros[$i]["materiales"] = array();
                foreach ($acepta as $a) {
                    if ((int)$a["centro_id"] === (int)$c["id"]) {
                        $centros[$i]["materiales"][] = (int)$a["material_id"];
                    }
                }
            }
            responder(true, "", array("materiales" => $materiales, "centros" => $centros));
            break;

        // REGISTRAR ENTREGA (HU-06)
        // Queda "Pendiente" con 0 puntos: los puntos se acreditan cuando el encargado la confirma.
        case "registrar_entrega":
            $u = validarSesion($conn);

            $materialId = (int)($_POST["material_id"] ?? 0);
            $centroId   = (int)($_POST["centro_id"] ?? 0);
            $pesoTexto  = str_replace(",", ".", trim($_POST["peso"] ?? ""));
            $fecha      = trim($_POST["fecha"] ?? "");
            $notas      = trim($_POST["notas"] ?? "");

            if (!is_numeric($pesoTexto) || (float)$pesoTexto < 0.1) {
                throw new Exception("Escribe un peso de al menos 0.1 kg.");
            }
            $peso = round((float)$pesoTexto, 2);
            if ($peso > 500) {
                throw new Exception("El peso máximo por entrega es 500 kg.");
            }

            $fechaObj = DateTime::createFromFormat("Y-m-d", $fecha);
            if (!$fechaObj || $fechaObj->format("Y-m-d") !== $fecha) {
                throw new Exception("Indica una fecha de entrega válida.");
            }
            if ($fecha > date("Y-m-d")) {
                throw new Exception("La fecha no puede ser futura.");
            }
            if (mb_strlen($notas, "UTF-8") > 200) {
                throw new Exception("Las notas pueden tener máximo 200 caracteres.");
            }

            $material = consultar($conn, "SELECT nombre, puntos_por_kg FROM materiales WHERE id = ? AND activo = 1",
                "i", array($materialId));
            if (count($material) === 0) {
                throw new Exception("El material elegido no está disponible.");
            }
            $centro = consultar($conn, "SELECT nombre FROM centros_acopio WHERE id = ? AND activo = 1",
                "i", array($centroId));
            if (count($centro) === 0) {
                throw new Exception("El centro de acopio elegido no está disponible.");
            }
            $acepta = consultar($conn, "SELECT 1 AS ok FROM centro_material WHERE centro_id = ? AND material_id = ?",
                "ii", array($centroId, $materialId));
            if (count($acepta) === 0) {
                throw new Exception($centro[0]["nombre"] . " no recibe " . $material[0]["nombre"] . ".");
            }

            ejecutar($conn, "INSERT INTO entregas (usuario_id, centro_id, material_id, peso_kg, fecha_entrega, notas, estado, puntos)
                             VALUES (?, ?, ?, ?, ?, ?, 'Pendiente', 0)",
                "iiidss", array($u["id"], $centroId, $materialId, $peso, $fecha, $notas === "" ? null : $notas));

            // Mismo cálculo que usa el encargado al confirmar (peso x puntos por kg)
            $est = consultar($conn, "SELECT ROUND(e.peso_kg * m.puntos_por_kg) AS puntos
                                     FROM entregas e INNER JOIN materiales m ON m.id = e.material_id
                                     WHERE e.id = ?", "i", array($conn->insert_id));
            $estimados = (int)$est[0]["puntos"];
            responder(true, "Entrega registrada. Cuando el encargado de " . $centro[0]["nombre"] .
                " la confirme, sumarás " . $estimados . " puntos.", array("puntos_estimados" => $estimados));
            break;

        // HISTORIAL (HU-07)
        case "historial":
            $u = validarSesion($conn);
            $materialId = (int)($_POST["material_id"] ?? 0);
            $estado     = trim($_POST["estado"] ?? "");

            $sql = "SELECT e.id, e.fecha_entrega AS fecha, e.peso_kg AS kg, e.estado, e.puntos, e.notas,
                           m.nombre AS material, c.nombre AS centro
                    FROM entregas e
                    INNER JOIN materiales m ON m.id = e.material_id
                    INNER JOIN centros_acopio c ON c.id = e.centro_id
                    WHERE e.usuario_id = ?";
            $tipos = "i";
            $params = array($u["id"]);
            if ($materialId > 0) {
                $sql .= " AND e.material_id = ?";
                $tipos .= "i";
                $params[] = $materialId;
            }
            if ($estado === "Pendiente" || $estado === "Confirmada") {
                $sql .= " AND e.estado = ?";
                $tipos .= "s";
                $params[] = $estado;
            }
            $sql .= " ORDER BY e.fecha_entrega DESC, e.id DESC";

            $entregas = consultar($conn, $sql, $tipos, $params);

            $kg = 0;
            $puntos = 0;
            $pendientes = 0;
            foreach ($entregas as $i => $e) {
                $entregas[$i]["kg"] = (float)$e["kg"];
                $entregas[$i]["puntos"] = (int)$e["puntos"];
                $kg += (float)$e["kg"];
                $puntos += (int)$e["puntos"];
                if ($e["estado"] === "Pendiente") {
                    $pendientes++;
                }
            }
            responder(true, "", array(
                "entregas" => $entregas,
                "resumen"  => array("cantidad" => count($entregas), "kg" => $kg, "puntos" => $puntos, "pendientes" => $pendientes)
            ));
            break;

        // SALDO Y MOVIMIENTOS (HU-08)
        case "resumen_puntos":
            $u = validarSesion($conn);
            $totales = calcularSaldo($conn, $u["id"]);

            $cuenta = consultar($conn, "SELECT COUNT(*) AS total,
                                               COALESCE(SUM(estado = 'Pendiente'), 0) AS pendientes
                                        FROM entregas WHERE usuario_id = ?", "i", array($u["id"]));

            $ultimas = consultar($conn, "SELECT e.fecha_entrega AS fecha, e.peso_kg AS kg, e.estado, e.puntos, m.nombre AS material
                                         FROM entregas e INNER JOIN materiales m ON m.id = e.material_id
                                         WHERE e.usuario_id = ?
                                         ORDER BY e.fecha_entrega DESC, e.id DESC LIMIT 5", "i", array($u["id"]));
            $canjes = consultar($conn, "SELECT k.fecha_canje AS fecha, k.costo_puntos AS costo, k.codigo,
                                               r.nombre, co.nombre AS comercio
                                        FROM canjes k
                                        INNER JOIN recompensas r ON r.id = k.recompensa_id
                                        INNER JOIN comercios co ON co.id = r.comercio_id
                                        WHERE k.usuario_id = ?
                                        ORDER BY k.fecha_canje DESC, k.id DESC", "i", array($u["id"]));

            // Próxima recompensa: la más barata que todavía no alcanza
            $proxima = consultar($conn, "SELECT r.id, r.nombre, r.costo_puntos AS costo
                                         FROM recompensas r INNER JOIN comercios co ON co.id = r.comercio_id
                                         WHERE r.activo = 1 AND co.activo = 1 AND r.costo_puntos > ?
                                         ORDER BY r.costo_puntos ASC LIMIT 1", "i", array($totales["saldo"]));

            responder(true, "", array(
                "saldo"       => $totales["saldo"],
                "ganados"     => $totales["ganados"],
                "gastados"    => $totales["gastados"],
                "entregas"    => (int)$cuenta[0]["total"],
                "pendientes"  => (int)$cuenta[0]["pendientes"],
                "ultimas"     => $ultimas,
                "canjes"      => $canjes,
                "proxima"     => count($proxima) > 0 ? $proxima[0] : null
            ));
            break;

        // CATÁLOGO DE RECOMPENSAS (HU-09)
        case "catalogo":
            $u = validarSesion($conn);
            $recompensas = consultar($conn, "SELECT r.id, r.nombre, r.categoria, r.costo_puntos AS costo, co.nombre AS comercio
                                             FROM recompensas r INNER JOIN comercios co ON co.id = r.comercio_id
                                             WHERE r.activo = 1 AND co.activo = 1
                                             ORDER BY r.costo_puntos, r.id");
            $totales = calcularSaldo($conn, $u["id"]);
            responder(true, "", array("recompensas" => $recompensas, "saldo" => $totales["saldo"]));
            break;

        case "detalle_recompensa":
            $u = validarSesion($conn);
            $id = (int)($_POST["id"] ?? 0);
            $filas = consultar($conn, "SELECT r.id, r.nombre, r.categoria, r.costo_puntos AS costo, r.descripcion,
                                              r.condiciones, co.nombre AS comercio
                                       FROM recompensas r INNER JOIN comercios co ON co.id = r.comercio_id
                                       WHERE r.id = ? AND r.activo = 1 AND co.activo = 1", "i", array($id));
            if (count($filas) === 0) {
                throw new Exception("Esa recompensa no existe o ya no está disponible.");
            }
            $r = $filas[0];
            // Las condiciones se guardan como un texto; se separan por oraciones para mostrarlas en lista
            $condiciones = trim((string)$r["condiciones"]);
            $r["condiciones"] = $condiciones === "" ? array() : preg_split("/(?<=\.)\s+/u", $condiciones);
            $totales = calcularSaldo($conn, $u["id"]);
            responder(true, "", array("recompensa" => $r, "saldo" => $totales["saldo"]));
            break;

        // CANJEAR UNA RECOMPENSA (transacción)
        // Pasos que deben ocurrir juntos o no ocurrir:
        //   1) bloquear la fila del usuario  2) comprobar la recompensa
        //   3) recalcular el saldo           4) registrar el canje
        // Si cualquier paso falla se hace ROLLBACK y no queda ningún canje a medias.
        // Como el saldo se calcula a partir de las tablas entregas y canjes, el canje
        // registrado ES el descuento de puntos: no puede existir uno sin el otro.
        case "canjear":
            $u = validarSesion($conn);
            $recompensaId = (int)($_POST["id"] ?? 0);

            $conn->begin_transaction();
            try {
                // Si la misma persona canjea dos veces a la vez, la segunda petición espera aquí
                // y recién entonces calcula su saldo, así no se gasta dos veces el mismo punto.
                consultar($conn, "SELECT id FROM usuarios WHERE id = ? FOR UPDATE", "i", array($u["id"]));

                $filas = consultar($conn, "SELECT r.id, r.nombre, r.costo_puntos, co.nombre AS comercio
                                           FROM recompensas r INNER JOIN comercios co ON co.id = r.comercio_id
                                           WHERE r.id = ? AND r.activo = 1 AND co.activo = 1", "i", array($recompensaId));
                if (count($filas) === 0) {
                    throw new Exception("Esa recompensa ya no está disponible.");
                }
                $r = $filas[0];
                $costo = (int)$r["costo_puntos"];

                $totales = calcularSaldo($conn, $u["id"]);
                if ($totales["saldo"] < $costo) {
                    throw new Exception("No tienes puntos suficientes. Te faltan " . ($costo - $totales["saldo"]) . " puntos.");
                }

                // El código es único; en el caso muy raro de repetirse se genera otro
                $codigo = "";
                for ($intento = 0; $intento < 5 && $codigo === ""; $intento++) {
                    $candidato = generarCodigoCanje();
                    try {
                        ejecutar($conn, "INSERT INTO canjes (usuario_id, recompensa_id, costo_puntos, codigo)
                                         VALUES (?, ?, ?, ?)", "iiis", array($u["id"], $recompensaId, $costo, $candidato));
                        $codigo = $candidato;
                    } catch (mysqli_sql_exception $e) {
                        if ($e->getCode() !== 1062) {
                            throw $e;
                        }
                    }
                }
                if ($codigo === "") {
                    throw new Exception("No se pudo generar el código del canje. Intenta de nuevo.");
                }

                $conn->commit();
            } catch (Throwable $e) {
                $conn->rollback();
                throw $e;
            }

            responder(true, "Canje realizado.", array(
                "codigo"   => $codigo,
                "nombre"   => $r["nombre"],
                "comercio" => $r["comercio"],
                "costo"    => $costo,
                "saldo"    => $totales["saldo"] - $costo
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
