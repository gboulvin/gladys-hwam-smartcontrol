# HWAM SmartControl

Controle y vigile su estufa de leña HWAM desde Gladys, en local: la integración habla directamente con el módulo Wi-Fi SmartControl de la estufa, en su red doméstica. Sin cuenta ni nube.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **HWAM SmartControl** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Asigne una dirección IP fija al módulo SmartControl en su router, para que no cambie.
2. En la pestaña **Configuración**, introduzca la **Dirección de la estufa** (dirección IP o nombre de host) y, si lo desea, el intervalo de actualización (mínimo un minuto).
3. Guarde y haga clic en **Probar la conexión**: se muestran el nombre de la estufa y la versión de su firmware.
4. Abra la pestaña **Descubrimiento** y añada la estufa.

## Dispositivos

La estufa es un dispositivo de Gladys con estas funciones:

- temperatura de la estufa, temperatura de la habitación y nivel de oxígeno (solo lectura);
- nivel de combustión (0 a 5), que puede modificar;
- descenso nocturno, que puede activar y desactivar;
- fase de combustión (0 encendido, 1 combustión, 2 brasas, 3 en espera);
- alarma de seguridad, alarma de mantenimiento y «recarga necesaria» (0 o 1);
- tiempo hasta la próxima recarga, en minutos;
- un botón de **encendido**.

El identificador del dispositivo se basa en el nombre que anuncia el módulo, no en su dirección IP: puede cambiar la dirección más tarde sin perder el historial.

## Escenas y paneles

**Disparadores** (cuando...):

- **Alarma de seguridad**: ha aparecido una nueva alarma de seguridad (variable `alarms`);
- **Recarga necesaria**: la estufa pide leña (variable `stove_temperature`);
- **Fase de combustión cambiada**: filtro por la nueva fase (variables `phase` y `previous_phase`);
- **Estufa sin conexión**: la estufa deja de responder, una vez por corte.

**Acciones** (entonces...), cada una devuelve `success`:

- **Iniciar el encendido**;
- **Ajustar el nivel de combustión** (0 a 5);
- **Descenso nocturno**: activar o desactivar;
- **Poner la estufa en hora** con la hora actual.

**Widget**: el widget «Estufa» muestra las temperaturas, el nivel de combustión, la fase, las alarmas, la conexión y un botón de encendido.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-hwam-smartcontrol/issues).

Si no se encuentra la estufa, compruebe que Gladys y el módulo están en la misma red y que la dirección responde en un navegador (`http://<dirección>/get_stove_data`).
