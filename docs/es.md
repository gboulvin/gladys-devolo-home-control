# devolo Home Control

Controle su central devolo Home Control (Z-Wave) desde Gladys: luces, enchufes, termostatos, sensores y persianas.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **devolo Home Control** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene:

- **Dirección de la central**: dirección IP o nombre de la central en su red.
- **Correo** y **contraseña de mydevolo**: su cuenta mydevolo. Se usa una vez, por Internet, para obtener la clave de acceso local de la central. La lectura y los comandos quedan después en su red local.
- **Identificador de la central**: solo si su cuenta tiene varias centrales.
- **Intervalo de lectura**: con qué frecuencia se lee la central (10 a 300 segundos, 30 por defecto). No hay tiempo real.
- **Umbral de batería baja**: nivel en el que se activa el disparador «batería baja».

Guarde y use **Probar la conexión**.

> El protocolo con la central se escribió a partir de la biblioteca comunitaria que usa Home Assistant y aún no se ha comprobado en una central real. Informe de cualquier problema.

## Uso

Inicie una búsqueda en Gladys: se crea un dispositivo Gladys por cada dispositivo devolo, con las funciones que informa:

| Dispositivo devolo             | Funciones de Gladys                            |
| ------------------------------ | ---------------------------------------------- |
| Enchufe, interruptor           | encendido/apagado, potencia (W), energía (kWh) |
| Regulador, luz                 | encendido/apagado, brillo                      |
| Termostato                     | temperatura objetivo, temperatura, batería     |
| Persiana                       | posición                                       |
| Detector de movimiento         | movimiento, luminosidad, batería               |
| Contacto de puerta/ventana     | apertura, batería                              |
| Sensor de temperatura, humedad | temperatura, humedad                           |

## Escenas y paneles

Disparadores: **Movimiento detectado**, **Puerta o ventana cambiada** (abierta o cerrada), **Batería baja**, **Central inalcanzable** y **Central de nuevo accesible**. Se activan cuando cambia el estado, no en cada lectura.

Acciones: **Actualizar los dispositivos devolo** (devuelve el número de dispositivos) y **Ajustar un termostato devolo** (dispositivo y temperatura en grados; el valor queda dentro del rango del termostato).

Widget **Central devolo**: conexión, número de dispositivos, última actualización y botón de actualizar.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-devolo-home-control/issues).
