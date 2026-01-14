# Kahoot Clone

Una copia simple de Kahoot construida con Node.js puro, WebSockets nativos y TailwindCSS.

## Características

- Servidor Node.js con WebSockets nativos (sin librerías externas)
- Interfaz de host para crear y administrar juegos
- Interfaz de jugador para unirse y participar
- Sistema de puntuación en tiempo real
- Interfaz responsive con TailwindCSS
- Múltiples jugadores en tiempo real

## Requisitos

- Node.js (versión 14 o superior)
- Navegador web moderno

## Instalación

1. Clona o descarga este repositorio
2. No se requieren dependencias adicionales (Node.js puro)

## Uso

1. Inicia el servidor:

```bash
npm start
```

o

```bash
node server.js
```

2. Abre tu navegador en `http://localhost:3000`

3. Para crear un juego:
   - Haz clic en "Crear Juego"
   - Las preguntas se cargan automáticamente desde `questions.json`
   - Haz clic en "Crear Juego" para generar el PIN
   - Comparte el PIN con los jugadores

4. Para unirse como jugador:
   - Haz clic en "Unirse a Juego"
   - Ingresa el PIN del juego
   - Ingresa tu nombre
   - Espera a que el host inicie el juego

## Configuración de Preguntas

Las preguntas del juego se cargan desde el archivo `questions.json` en la raíz del proyecto.

### Formato del archivo questions.json:

```json
[
  {
    "question": "¿Cuál es la capital de Francia?",
    "options": ["Londres", "París", "Roma", "Madrid"],
    "correctAnswer": 1
  },
  {
    "question": "¿Cuántos continentes hay?",
    "options": ["5", "6", "7", "8"],
    "correctAnswer": 2
  }
]
```

### Campos:
- `question`: El texto de la pregunta
- `options`: Array con 4 opciones de respuesta
- `correctAnswer`: Índice de la respuesta correcta (0-3)

**Nota:** Si el archivo `questions.json` no existe o está mal formado, el servidor usará preguntas por defecto.

## Estructura del Proyecto

```
copy-kahoot/
├── server.js           # Servidor Node.js con WebSockets nativos
├── package.json        # Configuración del proyecto
├── questions.json      # Preguntas del juego (formato JSON)
├── README.md          # Este archivo
└── public/            # Archivos del cliente
    ├── index.html     # Página principal
    ├── host.html      # Interfaz del host
    ├── host.js        # Lógica del cliente para host
    ├── player.html    # Interfaz del jugador
    └── player.js      # Lógica del cliente para jugador
```

## Funcionalidades

### Para el Host:
- Cargar preguntas automáticamente desde archivo JSON
- Ver vista previa de todas las preguntas cargadas
- Ver jugadores conectados en tiempo real
- Iniciar el juego cuando todos estén listos
- Ver cuántos jugadores han respondido cada pregunta
- Controlar el flujo del juego (siguiente pregunta)
- Ver resultados finales con ranking

### Para los Jugadores:
- Unirse con un PIN de 6 dígitos
- Responder preguntas en tiempo real
- Ver si su respuesta fue correcta o incorrecta
- Ver puntos ganados por respuesta correcta
- Ver ranking final al terminar el juego

## Sistema de Puntuación

- Respuestas correctas: 500 puntos base + bonus por velocidad (hasta 500 puntos adicionales)
- Respuestas incorrectas: 0 puntos
- El bonus de velocidad disminuye conforme pasa el tiempo (20 segundos máximo)

## Tecnologías Utilizadas

- **Backend**: Node.js (módulos nativos: http, fs, path, crypto)
- **WebSockets**: Implementación nativa sin librerías
- **Frontend**: HTML5, JavaScript vanilla
- **Estilos**: TailwindCSS (CDN)

## Notas

- El servidor almacena los juegos en memoria, por lo que se pierden al reiniciar
- Los WebSockets están implementados de forma nativa sin usar librerías como ws o socket.io
- No se requiere instalación de dependencias npm adicionales

## Mejoras Futuras

- Persistencia de datos con base de datos
- Temporizador visual para cada pregunta
- Modo de equipo
- Imágenes en las preguntas
- Sonidos y animaciones
- Estadísticas detalladas por pregunta

## Licencia

ISC
