# Quiniela Pro

La app está cifrada en `app.bin` y se abre con la clave del equipo. No escribas la clave en este repositorio.

Las estadísticas de `data/` se actualizan solas tres veces al día.

## Entrar desde el iPhone
Abre el enlace de GitHub Pages en Safari, toca **Compartir** y elige **Agregar a inicio**.

## De dónde salen los datos
| Datos | Fuente | Actualización |
|---|---|---|
| Fútbol: goles, córners, tiros, faltas, tarjetas, atajadas | open-matchday | Automática |
| NFL: resultados, yardas, tercer down, zona roja, sacks, pérdidas, lesiones | nflverse | Automática |
| NBA: resultados, ritmo, triples, rebotes, pérdidas, robos, bloqueos | sportsdataverse (ESPN) | Automática |
| Alineaciones, bajas, clima NFL y marcador | ESPN | Automática, con la app abierta |
| Cuotas Xperto | `data/betano.json` | Manual |
| Proyección de jugadores | ESPN, nflverse, sportsdataverse | Automática |
| Cuotas de mercado (para el pronóstico) | ESPN | Automática |
| xG y árbitro | Sin fuente | Pendiente |

No hay claves en el código. Si una fuente falla, se conservan sus datos anteriores y la app lo avisa en **Datos**.

Las alineaciones y marcadores se leen en cada teléfono cada 15 minutos, y cada 2 cuando hay un partido cerca. ESPN no documenta ese servicio y puede cambiarlo.

## Cuotas de Xperto
La app no entra a Xperto. En **Datos → Cartilla de Xperto** se pega el texto copiado de una liga o de un partido, o se importa CSV/JSON. Columnas del CSV: `partido;fecha_hora;mercado;seleccion;dividendo_oficial;tipo_jugada`. Se guardan en cada teléfono; con **Copiar para el equipo** los demás pegan lo mismo. `data/betano.json` es solo la última lectura incluida en la app.

## Actualización automática
`update-feed.yml` corre `actualizar.mjs` cada 6 horas (`data/stats.json`) y `build_feed.mjs` cada 30 minutos (`data/feed.json`): cuotas de mercado cada 2 horas y bajas, alineación y clima en las 2 horas previas. El formato está en `data/feed.schema.json`.

Secretos opcionales de GitHub: `SPORTS_API_KEY`, de API-Football (árbitro) y `PICKS_URL` (texto o JSON de canales propios, entra como BORRADOR). Sin ellos todo lo demás funciona.

## Nombres de equipos
`data/aliases.json` traduce nombres por liga. Los que se emparejan a mano en la app quedan solo en ese teléfono.

## Modo fácil y avanzado
La app abre en modo fácil. En **Datos → Modo de uso** se cambia a avanzado, que agrega Portafolio, Bet Builder, Quinielas, solidez, edge y sistemas.
