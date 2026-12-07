# Proyecto_Reciclaje_Comunitario
# Aplicación web para la gestión de residuos y reciclaje comunitario

Proyecto del curso SC-502, Escuela de Ingeniería en Sistemas de Computación, Universidad Fidélitas.

Aplicación web que permite a los usuarios registrar sus entregas de material reciclable, acumular puntos y canjearlos por recompensas en comercios locales afiliados. También ofrece herramientas a los centros de acopio y a los administradores. Se desarrolló aplicando la metodología Design Thinking.

## Tecnologías

- Front End: HTML5, CSS3, JavaScript, jQuery y Bootstrap 5.
- Back End: PHP (mysql, consultas preparadas, sesiones).
- Base de datos: MySQL / MariaDB.
- Entorno de ejecución: XAMPP (Apache + MySQL).

## Estructura del proyecto

- `index.html`: página de inicio
- `pages/`: una página HTML por pantalla
- `css/`: estilos (global y por módulo)
- `js/`: scripts del Front End (jQuery y AJAX hacia la API)
- `api/`: endpoints PHP que devuelven JSON
- `includes/`: funciones compartidas (sesión, validaciones y `funciones.php` con `consultar`, `ejecutar`, `responder` y `validarRol`)
- `config/db.php`: conexión a MySQL
- `database/script.sql`: creación de las tablas y datos de prueba
- `assets/img/`: imágenes y logos

## Cómo ejecutar el proyecto con XAMPP

1. Instalar [XAMPP](https://www.apachefriends.org/) y abrir el **XAMPP Control Panel**.
2. Iniciar los módulos **Apache** y **MySQL** (botón *Start* en ambos).
3. Clonar el repositorio: `git clone https://github.com/mjmt123/Proyecto_Reciclaje_Comunitario.git`
4. Colocar el proyecto dentro de `C:\xampp\htdocs\`, de modo que quede en `C:\xampp\htdocs\Proyecto_Reciclaje_Comunitario`.
   - Si el repositorio está en otra carpeta, se puede enlazar sin copiar con el CMD:
     `mklink /J C:\xampp\htdocs\Proyecto_Reciclaje_Comunitario C:\Proyecto_Reciclaje_Comunitario`
5. Abrir **phpMyAdmin** en `http://localhost/phpmyadmin`.
6. Ir a la pestaña **Importar**, elegir el archivo `database/script.sql` y presionar **Importar**. Esto crea la base de datos `reciclaje_comunitario` con sus tablas y datos de prueba.
7. Revisar `config/db.php`. Por defecto XAMPP usa usuario `root` sin contraseña, que es lo que trae el archivo. Si la instalación tiene otra contraseña, cambiarla ahí.
8. Abrir en el navegador: `http://localhost/Proyecto_Reciclaje_Comunitario/index.html`

> Las páginas deben abrirse siempre desde `http://localhost/...`. Si se abren con doble clic (`file://`), el PHP no se ejecuta y no cargan los datos.

## Usuarios de prueba

La contraseña de todos es `Reciclaje123`.

| Correo | Rol | Entra a |
|---|---|---|
| ana.mora@ejemplo.com | Administrador | Panel de administración |
| luis.vargas@ejemplo.com | Encargado de centro | Panel del encargado |
| marta.rojas@ejemplo.com | Usuario | Mis puntos |

## Módulo de administración (solo rol administrador)

Pantallas en `pages/admin-*.html`. Todas las peticiones AJAX llegan a `api/admin_procesar.php`, que recibe el campo `accion`.

| Pantalla | Qué hace | Acciones en `admin_procesar.php` |
|---|---|---|
| `admin-dashboard.html` | Usuarios activos, kg del mes, centros y actividad reciente | `dashboard` |
| `admin-usuarios.html` | Cambiar el rol y activar o desactivar cuentas | `listar_usuarios`, `cambiar_rol`, `cambiar_estado` |
| `admin-materiales.html` | Catálogo de materiales y puntos por kg | `listar_materiales`, `agregar_material`, `eliminar_material` |
| `admin-recompensas.html` | Comercios aliados y recompensas | `listar_comercios`, `agregar_comercio`, `listar_recompensas`, `agregar_recompensa`, `eliminar_recompensa` |
| `admin-reportes.html` | Reportes por fecha, zona y material | `listar_zonas`, `reporte` |

Cada acción valida en el servidor, con `validarRol("administrador")`, que exista una sesión y que el rol sea administrador. Un material o una recompensa eliminados se marcan como inactivos (no se borran) para conservar el historial de entregas y canjes.

## Integrantes

| Integrante | Aporte |
|---|---|
| Ashly Segura Quiros | Base de datos, configuración y gestión de usuarios |
| María de Jesús Morales Toruño | Módulo de administración y análisis |
| Diego Ramirez Martinez | Reciclaje y puntos, centros de acopio |

## Forma de trabajo

- Una rama por módulo, por ejemplo `feature/api-admin`.
- No se sube directo a `main`: se abre un Pull Request y otra persona del equipo lo revisa.
- Commits pequeños, con mensajes claros.
