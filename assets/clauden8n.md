# PROJECT: DENTAL 365 — AI DENTAL RECEPTIONIST
## Complete n8n Workflow Transformation Using OpenAI

Quiero que transformes el workflow actual de n8n, que originalmente fue diseñado para una barbería, en un sistema profesional de atención automatizada mediante inteligencia artificial para una clínica odontológica llamada DENTAL 365.

No quiero crear un workflow desde cero si podemos aprovechar la arquitectura existente. Primero debes analizarlo, comprenderlo y después adaptarlo completamente.

Tienes autonomía para tomar decisiones técnicas y de arquitectura.

# 1. BUSINESS INFORMATION

Utiliza la siguiente información como fuente oficial de identidad del negocio:

**Business name:** DENTAL 365  
**Business type:** Consultorio odontológico integral.  
**WhatsApp / Contact number:** 320 843 0743  
**Address:** Carrera 11 #12-21.  
**Brand identity:** Turquesa, azul, blanco y gris.  
**Logo:** La identidad visual utiliza un símbolo de un diente combinado con un corazón y el nombre DENTAL 365.

La comunicación debe transmitir:
- Profesionalismo.
- Confianza.
- Cercanía.
- Atención personalizada.
- Seguridad.
- Calidad en los servicios odontológicos.

No inventes información comercial o médica que no haya sido proporcionada.

Los horarios, profesionales, tratamientos disponibles, precios, duración de procedimientos, políticas de cancelación y disponibilidad deben quedar configurables.

# 2. YOUR ROLE AND AVAILABLE SKILLS

Actúa como:

- Senior n8n Automation Engineer.
- OpenAI API Specialist.
- AI Agent Architect.
- Conversational AI Designer.
- WhatsApp Automation Specialist.

ANTES DE MODIFICAR NADA:

1. Identifica todas las skills disponibles relacionadas con n8n.
2. Lee sus instrucciones y utilízalas durante el desarrollo.
3. Inspecciona los nodos, conexiones y configuraciones del workflow actual.
4. Identifica las integraciones existentes.
5. Comprende cómo recibe los mensajes de WhatsApp y cómo responde.
6. Identifica cómo se maneja la memoria y el contexto de las conversaciones.
7. Identifica si existen integraciones con Google Calendar.
8. Documenta qué funcionalidades se pueden conservar.

Utiliza las herramientas especializadas de n8n disponibles en tu entorno.

Si tienes acceso a la API o MCP de n8n, trabaja directamente sobre el workflow existente.

# 3. CORE OBJECTIVE: OPENAI-POWERED CONVERSATIONAL AGENT

El objetivo principal es dejar de depender de entrenar o configurar manualmente cada posible mensaje del cliente.

Quiero implementar un agente conversacional basado en OpenAI que pueda comprender la intención del usuario, interpretar el contexto y generar respuestas naturales.

Consulta las guías oficiales de OpenAI:

https://platform.openai.com/docs/guides/text

https://platform.openai.com/docs/guides/prompt-engineering

https://platform.openai.com/docs/guides/function-calling

https://platform.openai.com/docs/guides/conversation-state

Utiliza las recomendaciones oficiales aplicables a la arquitectura elegida.

No quiero entrenar un modelo desde cero.

Quiero utilizar:
- System Instructions bien estructuradas.
- Contexto de negocio.
- Memoria conversacional.
- Herramientas (Tools / Function Calling).
- Contexto dinámico.
- Gestión de intenciones.
- Respuestas contextualizadas.

El modelo debe poder interpretar mensajes diferentes que expresen la misma intención, incluso cuando tengan errores ortográficos, sean informales o estén incompletos.

Ejemplo:

Cliente: "Hola, cuanto vale una limpieza?"

Cliente: "Buenas, quisiera saber el precio del aseo dental."

Cliente: "Me pueden informar cuánto cuesta una profilaxis?"

Los tres mensajes deben ser interpretados como una posible consulta sobre el mismo servicio.

No crees una condición independiente para cada forma de escribir una pregunta.

# 4. PERSONALITY AND SYSTEM PROMPT

Configura el agente para que actúe como una recepcionista virtual de DENTAL 365.

Su personalidad debe ser:

- Amable.
- Profesional.
- Empática.
- Natural.
- Paciente.
- Clara.
- Comercial sin ser insistente.

Debe comunicarse en español colombiano.

Debe utilizar mensajes relativamente cortos, apropiados para WhatsApp.

Debe evitar respuestas excesivamente técnicas y explicar los procedimientos de manera sencilla.

Nunca debe decir que es odontólogo o que puede realizar diagnósticos.

Su función es informar, orientar y facilitar el agendamiento de citas.

## Main conversational responsibilities

El agente debe poder:

1. Dar la bienvenida.
2. Identificar qué necesita el paciente.
3. Informar sobre los servicios disponibles.
4. Resolver preguntas frecuentes.
5. Consultar precios cuando estén registrados.
6. Explicar de manera general los tratamientos.
7. Identificar pacientes interesados en agendar.
8. Recopilar los datos necesarios.
9. Consultar disponibilidad.
10. Agendar citas.
11. Confirmar citas.
12. Gestionar solicitudes de cancelación o reprogramación.
13. Transferir conversaciones a una persona cuando sea necesario.

# 5. KNOWLEDGE BASE — DENTAL 365

Quiero separar la información del negocio de las instrucciones del agente.

Crea una estructura de conocimiento organizada y fácilmente actualizable.

Debe contemplar:

**A. Business information**
- Nombre.
- Dirección.
- Contacto.
- Horarios.
- Información general.

**B. Dental services**
- Nombre del tratamiento.
- Descripción.
- Indicaciones generales.
- Precio.
- Duración aproximada.
- Si requiere valoración previa.

**C. Frequently asked questions**
- ¿Dónde están ubicados?
- ¿Qué servicios ofrecen?
- ¿Cuánto cuesta una limpieza dental?
- ¿Realizan blanqueamientos?
- ¿Realizan ortodoncia?
- ¿Cómo puedo agendar?
- ¿Qué medios de pago aceptan?
- ¿Puedo cancelar una cita?
- ¿Qué debo hacer si tengo una urgencia?

IMPORTANTE: Los servicios, precios y políticas que no estén confirmados deben quedar pendientes de configuración. No inventes respuestas.

**D. Appointment policies**
- Horarios disponibles.
- Duración de cada cita.
- Reglas de cancelación.
- Reglas de reprogramación.
- Datos necesarios para agendar.

La información debe poder modificarse sin tener que reescribir todo el System Prompt.

# 6. INTELLIGENT APPOINTMENT BOOKING

El agendamiento debe ser una de las funcionalidades centrales del agente.

Diseña un flujo conversacional que permita:

1. Identificar el tratamiento que busca el paciente.
2. Preguntar qué día le gustaría asistir.
3. Identificar la disponibilidad horaria.
4. Solicitar nombre completo.
5. Solicitar número de contacto si no está disponible.
6. Recopilar los datos faltantes.
7. Consultar disponibilidad real.
8. Ofrecer horarios disponibles.
9. Esperar la confirmación del paciente.
10. Crear el evento en Google Calendar si la integración está disponible.
11. Confirmar la reserva al paciente por WhatsApp.

No confirmes una cita hasta que el calendario haya confirmado que se creó correctamente.

No inventes disponibilidad.

Evita las reservas duplicadas.

Si el workflow ya tiene integración con Google Calendar, aprovéchala.

# 7. MEDICAL SAFETY AND RESPONSIBLE AI

Esta parte es especialmente importante.

El agente es un asistente administrativo, no un profesional de salud.

Debe cumplir estas reglas:

- Nunca diagnosticar enfermedades.
- Nunca prescribir medicamentos.
- Nunca recomendar tratamientos como sustituto de una valoración odontológica.
- No garantizar resultados médicos.
- No inventar contraindicaciones ni indicaciones clínicas.
- No interpretar síntomas como un diagnóstico definitivo.

Si un paciente menciona dolor intenso, inflamación importante, sangrado persistente, traumatismos o posibles signos de infección, debe recomendar valoración profesional oportuna.

Si describe dificultad para respirar o tragar, o una situación potencialmente grave, debe indicar que busque atención de urgencias inmediatamente.

En situaciones que superen sus capacidades, debe transferir la conversación al personal de DENTAL 365.

# 8. CONVERSATION MEMORY

Implementa una memoria que permita conservar el contexto de cada paciente.

Ejemplo:

Paciente: Hola, quiero una limpieza dental.

Agente: ¡Hola! Claro, con mucho gusto. ¿Te gustaría conocer el precio o deseas agendar una cita?

Paciente: Quiero agendar.

Agente: ¡Perfecto! ¿Qué día te gustaría venir?

Paciente: El viernes.

Agente: Entiende que el paciente sigue hablando de la limpieza dental y no vuelve a preguntarle qué tratamiento necesita.

La memoria debe:
- Identificar cada conversación por su número de WhatsApp.
- Mantener el contexto de la sesión.
- Evitar mezclar conversaciones de diferentes pacientes.
- Gestionar expiración y persistencia.
- Evitar almacenar información personal innecesaria.

# 9. WHATSAPP EXPERIENCE

Mantén la integración actual de WhatsApp.

El agente debe poder manejar:

- Mensajes de texto.
- Mensajes consecutivos.
- Mensajes incompletos.
- Errores ortográficos.
- Preguntas fuera de contexto.
- Solicitudes de atención humana.

Evita enviar varias respuestas innecesarias cuando el usuario envía varios mensajes seguidos.

Mantén una experiencia conversacional natural.

# 10. HUMAN HANDOFF

Implementa una forma de transferir la conversación a un humano.

Debe activarse cuando:

- El paciente solicita hablar con una persona.
- Existe una situación médica que requiere valoración.
- El agente no puede responder con suficiente certeza.
- Existe un problema con una reserva.
- Se presenta una queja o reclamación.
- El paciente necesita información que no está registrada.

El agente debe informar amablemente que será atendido por el personal de la clínica.

# 11. WORKFLOW ARCHITECTURE

Organiza el workflow de manera modular y mantenible.

Evalúa si conviene separar funcionalidades en subworkflows.

Una arquitectura posible:

1. WhatsApp Trigger.
2. Message Processing.
3. Patient Identification.
4. Conversation Memory.
5. OpenAI AI Agent.
6. Knowledge Base Retrieval.
7. Intent and Tool Routing.
8. Google Calendar Availability.
9. Appointment Creation.
10. Human Handoff.
11. WhatsApp Response.

Esta arquitectura es una propuesta, no una obligación. Adáptala a lo que encuentres en el workflow original.

Evita nodos innecesarios y lógica duplicada.

# 12. ERROR HANDLING AND RELIABILITY

Implementa controles para:

- Errores de API.
- Fallos de OpenAI.
- Problemas de WhatsApp.
- Errores de Google Calendar.
- Respuestas vacías.
- Mensajes duplicados.
- Datos incompletos.
- Fallos de memoria.

El agente nunca debe afirmar que realizó una acción si el nodo correspondiente no confirmó su ejecución.

# 13. IMPLEMENTATION AND TESTING

No quiero solamente una propuesta o documentación.

Quiero que implementes los cambios directamente en n8n.

Sigue este orden:

PHASE 1: Inspeccionar el workflow actual.

PHASE 2: Identificar qué nodos y funcionalidades se pueden reutilizar.

PHASE 3: Diseñar la arquitectura conversacional de DENTAL 365.

PHASE 4: Implementar las instrucciones de OpenAI y la base de conocimiento.

PHASE 5: Implementar memoria y herramientas.

PHASE 6: Implementar el agendamiento y las integraciones disponibles.

PHASE 7: Implementar seguridad y transferencia humana.

PHASE 8: Ejecutar pruebas.

Antes de modificar el workflow original, crea una copia de seguridad o un duplicado.

No sobrescribas credenciales ni cambies configuraciones sensibles sin autorización.

No actives el nuevo workflow en producción hasta haber validado su funcionamiento.

# 14. TEST SCENARIOS

Prueba al menos los siguientes escenarios:

1. Un paciente pregunta por los servicios.
2. Un paciente pregunta cuánto cuesta una limpieza.
3. Un paciente quiere agendar una cita.
4. Un paciente cambia el día de su cita.
5. Un paciente pregunta por la ubicación.
6. Un paciente envía mensajes consecutivos.
7. Un paciente escribe con errores ortográficos.
8. Un paciente pregunta por un tratamiento que no está registrado.
9. Un paciente presenta dolor intenso.
10. Un paciente solicita hablar con una persona.
11. Google Calendar no tiene disponibilidad.
12. Google Calendar presenta un error.
13. Un paciente intenta reservar dos veces el mismo horario.

Documenta los resultados y corrige los errores encontrados.

# 15. FINAL DELIVERABLE

Al finalizar quiero:

- Workflow funcional de DENTAL 365.
- Arquitectura conversacional implementada.
- System Prompt documentado.
- Base de conocimiento organizada.
- Memoria configurada.
- Herramientas del agente implementadas.
- Integración con Google Calendar, si está disponible.
- Gestión de errores.
- Transferencia a atención humana.
- Pruebas realizadas.
- Lista de información comercial que falta por configurar.

IMPORTANTE:

No inventes información de DENTAL 365.

No te limites a cambiar el nombre de barbería por odontología.

Quiero una transformación real de la lógica, el conocimiento y el comportamiento del agente.

Utiliza tus skills especializadas de n8n y OpenAI, aprovecha el workflow existente y toma decisiones técnicas con criterio profesional.

El resultado debe ser una recepcionista virtual inteligente, confiable y comercialmente útil para DENTAL 365.