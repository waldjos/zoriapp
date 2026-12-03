# ZoriApp: lecturas en la jornada de Luciani

- En la ruta normal de **Tacto**, abrir la pantalla ya no pide el padrón. Al pulsar **Buscar** se activa una sola consulta en vivo por la cédula completa, con un máximo de 12 documentos candidatos. Solo permanece activa la búsqueda actual. Se detiene al editar la cédula o salir.
- Los formatos probados incluyen cédula como texto, número sin ceros iniciales y texto con V/E y puntos. La consulta nunca elige ni abre una ficha automáticamente. Ante formatos históricos no reconocidos, verificar la ficha en el buscador general con acceso autorizado; no volver a registrar al paciente solo porque la búsqueda no lo encuentra.
- Una ficha nueva aparece si Firebase confirma su recepción. La cola de Recepción no comparte datos mientras siga sin conexión. Tacto no habilita la evaluación a partir de una respuesta de caché sin confirmar.
- Inicio no carga expedientes para mostrar el menú. **Cargar informes** pide una copia explícita; Excel/PDF, entregas e indicadores reutilizan la misma consulta. Esta acción todavía puede leer el padrón, porque conserva el histórico y el cálculo actual. Consultar informes fuera del momento de mayor afluencia.
- No cambia las reglas ni los datos. El modo de contingencia y las demás rutas (por ejemplo Mini jornada, Laboratorio, Pacientes y Estadísticas) no se optimizaron en este cambio.

## Antes de promover

1. Verificar un perfil Luciani real y de solo lectura en ambos dispositivos, sin crear fichas sanitarias ficticias. Confirmar que los formatos representativos del histórico se resuelven y que otro hospital no obtiene acceso.
2. Verificar la cuota real de Firestore y comprobar el estado, fecha y destino del respaldo autorizado. La prueba con emuladores no valida reglas productivas, cuota ni respaldo.
3. Durante la jornada usar Recepción y Evaluación de tacto, no mantener abiertas pantallas de listados generales innecesariamente. Si la red o Firestore fallan, usar el formato institucional con un folio compartido entre estaciones. No borrar los datos del dispositivo con registros pendientes.
