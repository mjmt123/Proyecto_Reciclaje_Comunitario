-- script.sql - Base de datos del proyecto Reciclaje Comunitario (MySQL / XAMPP)
-- Uso: importar en phpMyAdmin y ejecutar.

CREATE DATABASE IF NOT EXISTS reciclaje_comunitario CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE reciclaje_comunitario;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS ruta_material;
DROP TABLE IF EXISTS rutas;
DROP TABLE IF EXISTS canjes;
DROP TABLE IF EXISTS recompensas;
DROP TABLE IF EXISTS comercios;
DROP TABLE IF EXISTS entregas;
DROP TABLE IF EXISTS centro_encargado;
DROP TABLE IF EXISTS centro_material;
DROP TABLE IF EXISTS centros_acopio;
DROP TABLE IF EXISTS materiales;
DROP TABLE IF EXISTS recuperacion_clave;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS zonas;
DROP TABLE IF EXISTS roles;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE zonas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  correo VARCHAR(100) NOT NULL UNIQUE,
  clave_hash VARCHAR(255) NOT NULL,
  zona_id INT NOT NULL,
  direccion VARCHAR(150) NULL,
  rol_id INT NOT NULL DEFAULT 1,
  activo INT NOT NULL DEFAULT 1,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (zona_id) REFERENCES zonas(id),
  FOREIGN KEY (rol_id) REFERENCES roles(id)
);

CREATE TABLE recuperacion_clave (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  codigo_hash VARCHAR(255) NOT NULL,
  expira_en DATETIME NOT NULL,
  usado INT NOT NULL DEFAULT 0,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE materiales (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL UNIQUE,
  puntos_por_kg INT NOT NULL,
  activo INT NOT NULL DEFAULT 1
);

CREATE TABLE centros_acopio (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  zona_id INT NOT NULL,
  direccion VARCHAR(150) NOT NULL,
  telefono VARCHAR(20) NOT NULL,
  horario VARCHAR(80) NOT NULL,
  activo INT NOT NULL DEFAULT 1,
  FOREIGN KEY (zona_id) REFERENCES zonas(id)
);

CREATE TABLE centro_material (
  centro_id INT NOT NULL,
  material_id INT NOT NULL,
  PRIMARY KEY (centro_id, material_id),
  FOREIGN KEY (centro_id) REFERENCES centros_acopio(id),
  FOREIGN KEY (material_id) REFERENCES materiales(id)
);

CREATE TABLE centro_encargado (
  centro_id INT NOT NULL,
  usuario_id INT NOT NULL,
  PRIMARY KEY (centro_id, usuario_id),
  FOREIGN KEY (centro_id) REFERENCES centros_acopio(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

CREATE TABLE entregas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  centro_id INT NOT NULL,
  material_id INT NOT NULL,
  peso_kg DECIMAL(7,2) NOT NULL,
  fecha_entrega DATE NOT NULL,
  notas VARCHAR(200) NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'Pendiente',
  puntos INT NOT NULL DEFAULT 0,
  confirmada_por INT NULL,
  confirmada_en DATETIME NULL,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  FOREIGN KEY (centro_id) REFERENCES centros_acopio(id),
  FOREIGN KEY (material_id) REFERENCES materiales(id),
  FOREIGN KEY (confirmada_por) REFERENCES usuarios(id)
);

CREATE TABLE comercios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL UNIQUE,
  activo INT NOT NULL DEFAULT 1
);

CREATE TABLE recompensas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  comercio_id INT NOT NULL,
  categoria VARCHAR(30) NOT NULL,
  costo_puntos INT NOT NULL,
  descripcion VARCHAR(200) NULL,
  condiciones VARCHAR(255) NULL,
  activo INT NOT NULL DEFAULT 1,
  FOREIGN KEY (comercio_id) REFERENCES comercios(id)
);

CREATE TABLE canjes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  recompensa_id INT NOT NULL,
  costo_puntos INT NOT NULL,
  codigo VARCHAR(20) NOT NULL UNIQUE,
  fecha_canje DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
  FOREIGN KEY (recompensa_id) REFERENCES recompensas(id)
);

CREATE TABLE rutas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL,
  zona_id INT NOT NULL,
  dia VARCHAR(20) NOT NULL,
  hora VARCHAR(20) NOT NULL,
  FOREIGN KEY (zona_id) REFERENCES zonas(id)
);

CREATE TABLE ruta_material (
  ruta_id INT NOT NULL,
  material_id INT NOT NULL,
  PRIMARY KEY (ruta_id, material_id),
  FOREIGN KEY (ruta_id) REFERENCES rutas(id),
  FOREIGN KEY (material_id) REFERENCES materiales(id)
);

-- Datos de prueba (clave de todos: Reciclaje123)
INSERT INTO roles (id, nombre) VALUES
  (1, 'usuario'),
  (2, 'encargado'),
  (3, 'administrador');

INSERT INTO zonas (id, nombre) VALUES
  (1, 'San José'),
  (2, 'Alajuela'),
  (3, 'Cartago'),
  (4, 'Heredia'),
  (5, 'Liberia'),
  (6, 'Puntarenas'),
  (7, 'Limón');

INSERT INTO materiales (id, nombre, puntos_por_kg, activo) VALUES
  (1, 'Papel', 10, 1),
  (2, 'Cartón', 8, 1),
  (3, 'Plástico', 15, 1),
  (4, 'Vidrio', 6, 1),
  (5, 'Aluminio', 25, 1),
  (6, 'Tetra Pak', 12, 1);

INSERT INTO usuarios (id, nombre, correo, clave_hash, zona_id, direccion, rol_id, activo) VALUES
  (1, 'Ana Mora', 'ana.mora@ejemplo.com', '$2y$10$DMgA4ke5bMtYcZAjotAKtOPi3pB7FkzLbiyFkv1WJ6WPEApvJsfMq', 1, NULL, 3, 1),
  (2, 'Luis Vargas', 'luis.vargas@ejemplo.com', '$2y$10$DMgA4ke5bMtYcZAjotAKtOPi3pB7FkzLbiyFkv1WJ6WPEApvJsfMq', 4, NULL, 2, 1),
  (3, 'Marta Rojas', 'marta.rojas@ejemplo.com', '$2y$10$DMgA4ke5bMtYcZAjotAKtOPi3pB7FkzLbiyFkv1WJ6WPEApvJsfMq', 1, 'Barrio Amón', 1, 1),
  (4, 'Carlos Pérez', 'carlos.perez@ejemplo.com', '$2y$10$DMgA4ke5bMtYcZAjotAKtOPi3pB7FkzLbiyFkv1WJ6WPEApvJsfMq', 3, NULL, 1, 0),
  (5, 'Sofía Jiménez', 'sofia.jimenez@ejemplo.com', '$2y$10$DMgA4ke5bMtYcZAjotAKtOPi3pB7FkzLbiyFkv1WJ6WPEApvJsfMq', 2, NULL, 1, 1),
  (6, 'Diego Castro', 'diego.castro@ejemplo.com', '$2y$10$DMgA4ke5bMtYcZAjotAKtOPi3pB7FkzLbiyFkv1WJ6WPEApvJsfMq', 2, NULL, 2, 0);

INSERT INTO centros_acopio (id, nombre, zona_id, direccion, telefono, horario, activo) VALUES
  (1, 'Centro de acopio Central', 1, '200 m norte del Parque Central', '2222-1111', 'Lun a Sáb, 8:00 a 17:00', 1),
  (2, 'Centro de acopio Universidad', 4, 'Frente al campus universitario', '2260-2222', 'Lun a Vie, 9:00 a 16:00', 1),
  (3, 'Centro de acopio Plaza Norte', 2, 'Costado este de Plaza Norte', '2440-3333', 'Mar a Dom, 7:30 a 15:30', 1),
  (4, 'Centro de acopio Cartago Sur', 3, '100 m sur de la Basílica', '2551-4444', 'Lun a Vie, 8:00 a 16:30', 1);

INSERT INTO centro_material (centro_id, material_id) VALUES
  (1, 1), (1, 2), (1, 3), (1, 4),
  (2, 5), (2, 3), (2, 6),
  (3, 1), (3, 2), (3, 4),
  (4, 5), (4, 4), (4, 3), (4, 6);

INSERT INTO centro_encargado (centro_id, usuario_id) VALUES
  (1, 2),
  (2, 2),
  (3, 6);

INSERT INTO entregas (id, usuario_id, centro_id, material_id, peso_kg, fecha_entrega, estado, puntos, confirmada_por, confirmada_en) VALUES
  (1, 3, 1, 1, 6.50, CURDATE() - INTERVAL 12 DAY, 'Confirmada', 65, 2, NOW() - INTERVAL 11 DAY),
  (2, 3, 2, 3, 4.00, CURDATE() - INTERVAL 7 DAY, 'Confirmada', 60, 2, NOW() - INTERVAL 6 DAY),
  (3, 3, 2, 5, 3.20, CURDATE() - INTERVAL 2 DAY, 'Confirmada', 80, 2, NOW() - INTERVAL 1 DAY),
  (4, 5, 1, 4, 8.00, CURDATE() - INTERVAL 1 DAY, 'Pendiente', 0, NULL, NULL),
  (5, 5, 3, 1, 6.00, CURDATE() - INTERVAL 1 DAY, 'Pendiente', 0, NULL, NULL),
  (6, 4, 4, 6, 1.50, CURDATE(), 'Pendiente', 0, NULL, NULL);

INSERT INTO comercios (id, nombre, activo) VALUES
  (1, 'Soda La Esquina', 1),
  (2, 'Papelería Verde', 1),
  (3, 'Super Mercado Comunal', 1),
  (4, 'Vivero Altos del Valle', 1),
  (5, 'Centro de copiado Central', 1);

INSERT INTO recompensas (id, nombre, comercio_id, categoria, costo_puntos, descripcion, condiciones, activo) VALUES
  (1, 'Café americano gratis', 1, 'comida', 120, 'Un café americano de 12 oz preparado en el momento.', 'Válido por 30 días. Un canje por persona por visita.', 1),
  (2, 'Bolsa reutilizable', 3, 'hogar', 150, 'Bolsa de tela resistente para las compras.', 'Se retira en servicio al cliente. Válido por 45 días.', 1),
  (3, 'Libreta ecológica', 2, 'papeleria', 180, 'Libreta de 80 hojas de papel reciclado.', 'Sujeta a disponibilidad. Válido por 45 días.', 1),
  (4, 'Almuerzo con 20% de descuento', 1, 'comida', 250, 'Descuento del 20% en el casado o plato del día.', 'Válido de lunes a viernes. Presentar el código al pagar.', 1),
  (5, '50 copias gratis', 5, 'papeleria', 300, '50 copias en blanco y negro tamaño carta.', 'Solo blanco y negro. Máximo un canje por semana.', 1),
  (6, 'Planta de interior pequeña', 4, 'hogar', 400, 'Planta en maceta de 10 cm, según el inventario del vivero.', 'Se retira en el vivero. Válido por 60 días.', 1);

INSERT INTO canjes (id, usuario_id, recompensa_id, costo_puntos, codigo, fecha_canje) VALUES
  (1, 3, 1, 120, 'RC-TEST01', NOW() - INTERVAL 1 DAY);

INSERT INTO rutas (id, nombre, zona_id, dia, hora) VALUES
  (1, 'Ruta Norte', 4, 'Lunes', '07:00:00'),
  (2, 'Ruta Centro', 1, 'Martes', '08:00:00'),
  (3, 'Ruta Occidente', 2, 'Jueves', '07:30:00'),
  (4, 'Ruta Este', 3, 'Viernes', '08:30:00');

INSERT INTO ruta_material (ruta_id, material_id) VALUES
  (1, 3), (1, 5),
  (2, 1), (2, 2), (2, 4),
  (3, 1), (3, 2), (3, 6),
  (4, 4), (4, 3), (4, 5);
