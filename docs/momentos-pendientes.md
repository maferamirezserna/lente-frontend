# Los 3 momentos: qué falta definir

Rama `feature/momentos` (frontend y backend). Esto **no** está cargado como definitivo: el
contenido base deja estas claves en «PENDIENTE» y el docente las completa en **Momentos →
Editor**. Al guardar una clave, las respuestas que ya existían se recalifican solas (menos las
que el docente corrigió a mano).

## Decisiones pendientes (para Julián)

1. **19 claves PENDIENTES** (2 en el Momento 1, 17 en el Momento 2). Esas respuestas se guardan
   pero no se califican hasta que se completen.
2. **Fragmento B** (Momento 2): el documento admite dos lecturas (A o C). Confirmar cuál.
3. **Tiempo mínimo del Momento 2**: el documento no lo dice. Quedó en 10 min por parte, como el
   Momento 1, y se cambia en el editor (vacío = sin tiempo mínimo).
4. **Momento 1, Parte 1** no tiene pregunta: quedó como lectura (se cumple el tiempo y sigue).
5. **Pregunta de cierre del Momento 2**: quedó como abierta con IA. ¿O es abierta corta, sin IA?
6. **Partes del Momento 2**: quedó en 3 partes; el documento se podría leer como 5.
7. **Orden de la cola de IA**: la evaluación de las abiertas espera detrás de las ideas
   principales del Momento 3 (`revisar_idea`). Si en clase se nota lenta, se le sube la prioridad.

## Clave sugerida (confirmar antes de cargarla)

| Ejercicio | Sugerida |
|---|---|
| Fragmento A | A |
| Fragmento B | A o C (ver punto 2) |
| Tono 1 · 2 · 3 | A · B · C |
| ¿Qué transforma? | B |
| Relacionar expresiones | 1-B, 2-A, 3-C, 4-D |
| Relacionar conceptos | 1-C, 2-D, 3-A, 4-B, 5-E, 6-F |
| Titulares (selección múltiple) | 1, 3 y 5 |
| Situaciones | 1-A, 2-B, 3-A, 4-B |
| Titulares 1 · 2 · 3 | A · A · B |
| Ordenar (Momento 2) | 2, 1, 4, 3 |
| Ordenar (Momento 1, ×2) | sin sugerencia: los define Julián |

## Para Mateo (al revisar los PR)

- Aplicar `db/migraciones/006_momentos.sql` en la base de la VM antes de desplegar el frontend.
- El frontend funciona con un backend sin la migración (muestra solo el Momento 3), pero las
  pestañas de Momentos darán error hasta que se aplique.
