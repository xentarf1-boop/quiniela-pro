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

## Cuotas de Xperto (antes Betano)
En `data/betano.json`, cada partido usa la clave `liga|local|visita`. `t` es la hora del partido en minutos UTC y `k` son las cuotas: `W0` gana local, `W1` empate, `W2` gana visita, `H0:-3.5` hándicap local, `O48.5` más de, `U48.5` menos de. Al editarlo, cambia también `at` (hora UTC de la lectura).
