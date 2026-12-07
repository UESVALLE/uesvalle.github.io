# Calidad de las encuestas de vivienda 7.11 (PAER)

Página aparte del tablero de seguimiento PAER, con **su propia clave**, para el área administrativa.
Muestra la auditoría de calidad de las encuestas F-AS-SB-22 (actividad 7.11): qué encuestas cuentan,
cuáles hay que verificar o corregir, y qué encuestador debe hacerlo.

- Página: `dashboards/calidad_711/index.html` → `https://uesvalle-tableros.vercel.app/dashboards/calidad_711/index.html`
- Funciones: `api/calidad711/login.js` (POST ingresa, DELETE cierra sesión) y `api/calidad711/data.js` (GET datos).
- Datos: el `calidad711*.json` más reciente de la carpeta `calidad711/` del Blob **privado** (se sube a mano por Manage Blobs, D-24).

## Variables de entorno (Vercel, Production y Preview)

| Variable | Obligatoria | Uso |
|---|---|---|
| `CAL711_PASSWORD` | Sí | Clave de esta página. Debe ser distinta de `PAER_PASSWORD`. |
| `CAL711_SESSION_SECRET` | No | Secreto para firmar la cookie. Si no existe se usa `PAER_SESSION_SECRET`. |

La clave nunca se escribe en el código ni en archivos. La firma de la sesión lleva el prefijo `cal711`:
una sesión del tablero PAER no abre esta página ni al revés. Cookie `cal711_sesion`, HttpOnly, 8 horas.

## Estados de cada encuesta

| Estado | Tipos de hallazgo | ¿Cuenta en el avance? | Qué hacer |
|---|---|---|---|
| No conforme | Visita sin contenido · Encuesta repetida (copia) | No | Revisitar o anular en SISA |
| Por verificar | Ubicación dudosa · Identidad cruzada | Sí, mientras se verifica | Verificar por llamada o visita |
| Con observación | Documento faltante · Datos que no cuadran · Sin GPS o GPS sin actualizar | Sí | Corregir en SISA |
| Conforme | — | Sí | Ninguna |

Riesgo por encuestador: **Alto** si 30 % o más de sus encuestas son no conformes o por verificar (mínimo 5) o tiene 10 o más no conformes;
**Medio** si 10 % o más, o 40 % o más con observación; **Bajo** el resto.

## Privacidad

El JSON trae por encuesta: coordenadas (decisión de Javier 07-dic, opción A), municipio, barrio, fecha, encuestador (funcionario),
estado, tipos de hallazgo y la fila del cuadro SISA. **No** trae nombre, documento, celular ni dirección de quien atiende.
Esos datos solo están en el Excel de auditoría en Drive (uso interno).

## Actualizar los datos (cada corte)

En `G:\Mi unidad\UESVALLE\05_PROYECTOS\02_PAER\07_PRODUCTOS\tablero_seguimiento\`:

```
python calidad_711_json_v1.py <F-AS-SB-22_AAAA-MM-DD.xlsx> <AUDITORIA_CALIDAD_711_AAAA-MM-DD.xlsx> <calidad711_AAAA-MM-DD_HHMM.json> "AAAA-MM-DD HHhMM" [json_del_corte_anterior]
```

El último argumento conserva el historial de cortes («Seguimiento por corte»). Luego subir el JSON al Blob en la carpeta `calidad711/`.
