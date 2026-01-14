const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = 3000;

// Cargar preguntas desde JSON
let availableQuestions = [];
try {
  const questionsData = fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf8');
  availableQuestions = JSON.parse(questionsData);
  console.log(`Cargadas ${availableQuestions.length} preguntas desde questions.json`);
} catch (error) {
  console.warn('No se pudo cargar questions.json, usando preguntas por defecto');
  availableQuestions = [
    {
      question: "¿Cuál es la capital de Francia?",
      options: ["Londres", "París", "Roma", "Madrid"],
      correctAnswer: 1
    }
  ];
}

// Almacenamiento en memoria
const games = new Map();
const players = new Map();

// Servidor HTTP
const server = http.createServer((req, res) => {
  // Endpoint para obtener preguntas disponibles
  if (req.url === '/api/questions') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(availableQuestions));
    return;
  }

  let filePath = req.url === '/' ? '/public/index.html' : req.url;

  if (filePath.startsWith('/public/')) {
    filePath = filePath.substring(7);
  }

  const extname = path.extname(filePath);
  const contentTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json'
  };

  const contentType = contentTypes[extname] || 'text/html';
  const fullPath = path.join(__dirname, 'public', filePath);

  fs.readFile(fullPath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404);
        res.end('404 - Archivo no encontrado');
      } else {
        res.writeHead(500);
        res.end('Error del servidor: ' + error.code);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

// WebSocket nativo
server.on('upgrade', (req, socket, head) => {
  const key = req.headers['sec-websocket-key'];
  const acceptKey = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  const headers = [
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${acceptKey}`,
    '',
    ''
  ];

  socket.write(headers.join('\r\n'));

  const ws = {
    socket,
    id: crypto.randomUUID(),
    send: (data) => {
      const message = JSON.stringify(data);
      const messageBuffer = Buffer.from(message, 'utf8');
      const messageLength = messageBuffer.length;

      let frame;
      let payloadOffset;

      if (messageLength <= 125) {
        // Payload pequeño
        frame = Buffer.alloc(2 + messageLength);
        frame[0] = 0x81; // FIN bit + text frame
        frame[1] = messageLength;
        payloadOffset = 2;
      } else if (messageLength <= 65535) {
        // Payload mediano
        frame = Buffer.alloc(4 + messageLength);
        frame[0] = 0x81;
        frame[1] = 126;
        frame.writeUInt16BE(messageLength, 2);
        payloadOffset = 4;
      } else {
        // Payload grande
        frame = Buffer.alloc(10 + messageLength);
        frame[0] = 0x81;
        frame[1] = 127;
        frame.writeUInt32BE(0, 2); // 4 bytes superiores (para mensajes muy grandes)
        frame.writeUInt32BE(messageLength, 6); // 4 bytes inferiores
        payloadOffset = 10;
      }

      messageBuffer.copy(frame, payloadOffset);

      try {
        socket.write(frame);
      } catch (e) {
        console.error('Error sending frame:', e.message);
      }
    }
  };

  socket.on('data', (buffer) => {
    try {
      const message = parseWebSocketFrame(buffer);
      if (message) {
        handleMessage(ws, message);
      }
    } catch (error) {
      console.error('Error procesando mensaje:', error);
    }
  });

  socket.on('end', () => {
    handleDisconnect(ws);
  });

  socket.on('error', (error) => {
    console.error('Socket error:', error);
    handleDisconnect(ws);
  });
});

function parseWebSocketFrame(buffer) {
  if (buffer.length < 2) return null;

  const firstByte = buffer[0];
  const secondByte = buffer[1];

  // Verificar si es un frame de cierre
  const opcode = firstByte & 0x0F;
  if (opcode === 0x08) {
    // Frame de cierre
    return null;
  }

  // Verificar si el payload está enmascarado
  const isMasked = (secondByte & 0x80) !== 0;
  let payloadLength = secondByte & 0x7F;
  let offset = 2;

  // Calcular la longitud real del payload
  if (payloadLength === 126) {
    if (buffer.length < 4) return null;
    payloadLength = buffer.readUInt16BE(2);
    offset = 4;
  } else if (payloadLength === 127) {
    if (buffer.length < 10) return null;
    // Para mensajes muy grandes, usamos solo los últimos 4 bytes
    payloadLength = buffer.readUInt32BE(6);
    offset = 10;
  }

  // Verificar que tengamos suficientes datos
  const totalLength = offset + (isMasked ? 4 : 0) + payloadLength;
  if (buffer.length < totalLength) return null;

  let payload;

  if (isMasked) {
    const maskKey = buffer.slice(offset, offset + 4);
    const encodedPayload = buffer.slice(offset + 4, offset + 4 + payloadLength);

    payload = Buffer.alloc(encodedPayload.length);
    for (let i = 0; i < encodedPayload.length; i++) {
      payload[i] = encodedPayload[i] ^ maskKey[i % 4];
    }
  } else {
    payload = buffer.slice(offset, offset + payloadLength);
  }

  try {
    return JSON.parse(payload.toString('utf8'));
  } catch (e) {
    console.error('Error parsing JSON:', e.message);
    return null;
  }
}

function handleMessage(ws, message) {
  const { type, data } = message;

  switch (type) {
    case 'create_game':
      createGame(ws, data);
      break;
    case 'join_game':
      joinGame(ws, data);
      break;
    case 'start_game':
      startGame(ws, data);
      break;
    case 'answer':
      handleAnswer(ws, data);
      break;
    case 'next_question':
      nextQuestion(ws, data);
      break;
    default:
      console.log('Tipo de mensaje desconocido:', type);
  }
}

function createGame(ws, data) {
  const gamePin = Math.floor(100000 + Math.random() * 900000).toString();

  // Usar preguntas del JSON en lugar de las enviadas por el cliente
  const game = {
    pin: gamePin,
    host: ws.id,
    questions: [...availableQuestions], // Clonar las preguntas disponibles
    players: [],
    currentQuestion: -1,
    answers: {},
    scores: {},
    started: false
  };

  games.set(gamePin, game);
  players.set(ws.id, { ws, gamePin, isHost: true });

  ws.send({
    type: 'game_created',
    data: {
      pin: gamePin,
      questionsCount: availableQuestions.length
    }
  });
}

function joinGame(ws, data) {
  const { pin, playerName } = data;
  const game = games.get(pin);

  if (!game) {
    ws.send({ type: 'error', data: { message: 'Juego no encontrado' } });
    return;
  }

  if (game.started) {
    ws.send({ type: 'error', data: { message: 'El juego ya comenzó' } });
    return;
  }

  const player = {
    id: ws.id,
    name: playerName,
    score: 0
  };

  game.players.push(player);
  game.scores[ws.id] = 0;
  players.set(ws.id, { ws, gamePin: pin, isHost: false, name: playerName });

  ws.send({ type: 'joined', data: { playerName } });

  // Notificar al host
  const hostPlayer = players.get(game.host);
  if (hostPlayer) {
    hostPlayer.ws.send({
      type: 'player_joined',
      data: { players: game.players }
    });
  }
}

function startGame(ws, data) {
  const playerData = players.get(ws.id);
  if (!playerData || !playerData.isHost) return;

  const game = games.get(playerData.gamePin);
  if (!game) return;

  game.started = true;
  game.currentQuestion = 0;

  broadcastToGame(game, {
    type: 'game_started',
    data: {}
  });

  // Enviar primera pregunta
  setTimeout(() => {
    sendQuestion(game);
  }, 2000);
}

function sendQuestion(game) {
  if (game.currentQuestion >= game.questions.length) {
    endGame(game);
    return;
  }

  const question = game.questions[game.currentQuestion];
  game.answers = {};
  game.questionStartTime = Date.now();
  const timeLimit = 20; // 20 segundos por pregunta

  // Enviar pregunta a jugadores
  game.players.forEach(player => {
    const playerData = players.get(player.id);
    if (playerData) {
      playerData.ws.send({
        type: 'question',
        data: {
          question: question.question,
          options: question.options,
          questionNumber: game.currentQuestion + 1,
          totalQuestions: game.questions.length,
          timeLimit: timeLimit
        }
      });
    }
  });

  // Enviar a host (incluye respuesta correcta)
  const hostPlayer = players.get(game.host);
  if (hostPlayer) {
    hostPlayer.ws.send({
      type: 'question',
      data: {
        question: question.question,
        options: question.options,
        correctAnswer: question.correctAnswer,
        questionNumber: game.currentQuestion + 1,
        totalQuestions: game.questions.length,
        timeLimit: timeLimit
      }
    });
  }
}

function handleAnswer(ws, data) {
  const playerData = players.get(ws.id);
  if (!playerData || playerData.isHost) return;

  const game = games.get(playerData.gamePin);
  if (!game) return;

  const { answer } = data;
  const question = game.questions[game.currentQuestion];

  // Verificar que la pregunta existe y el juego está activo
  if (!question || game.currentQuestion < 0) return;

  if (game.answers[ws.id]) return; // Ya respondió

  const timeElapsed = Date.now() - game.questionStartTime;
  const maxTime = 30000; // 30 segundos
  const isCorrect = answer === question.correctAnswer;

  let points = 0;
  if (isCorrect) {
    const timeBonus = Math.max(0, 1000 - (timeElapsed / maxTime) * 500);
    points = Math.round(500 + timeBonus);
    game.scores[ws.id] = (game.scores[ws.id] || 0) + points;
  }

  game.answers[ws.id] = { answer, isCorrect, points };

  ws.send({
    type: 'answer_result',
    data: { isCorrect, points, correctAnswer: question.correctAnswer }
  });

  // Notificar al host
  const hostPlayer = players.get(game.host);
  if (hostPlayer) {
    hostPlayer.ws.send({
      type: 'answer_received',
      data: {
        totalAnswers: Object.keys(game.answers).length,
        totalPlayers: game.players.length
      }
    });
  }
}

function nextQuestion(ws, data) {
  const playerData = players.get(ws.id);
  if (!playerData || !playerData.isHost) return;

  const game = games.get(playerData.gamePin);
  if (!game) return;

  // Enviar resultados de la pregunta actual
  const results = game.players.map(player => ({
    name: player.name,
    score: game.scores[player.id] || 0,
    answeredCorrectly: game.answers[player.id]?.isCorrect || false
  })).sort((a, b) => b.score - a.score);

  broadcastToGame(game, {
    type: 'question_results',
    data: { results }
  });

  // Siguiente pregunta
  game.currentQuestion++;
  setTimeout(() => {
    sendQuestion(game);
  }, 5000);
}

function endGame(game) {
  const finalResults = game.players.map(player => ({
    name: player.name,
    score: game.scores[player.id] || 0
  })).sort((a, b) => b.score - a.score);

  broadcastToGame(game, {
    type: 'game_ended',
    data: { results: finalResults }
  });
}

function broadcastToGame(game, message) {
  game.players.forEach(player => {
    const playerData = players.get(player.id);
    if (playerData) {
      playerData.ws.send(message);
    }
  });

  const hostPlayer = players.get(game.host);
  if (hostPlayer) {
    hostPlayer.ws.send(message);
  }
}

function handleDisconnect(ws) {
  const playerData = players.get(ws.id);
  if (!playerData) return;

  const game = games.get(playerData.gamePin);
  if (game) {
    if (playerData.isHost) {
      // Si el host se desconecta, terminar el juego
      games.delete(playerData.gamePin);
      broadcastToGame(game, {
        type: 'game_ended',
        data: { message: 'El host se desconectó' }
      });
    } else {
      // Remover jugador
      game.players = game.players.filter(p => p.id !== ws.id);
      delete game.scores[ws.id];

      const hostPlayer = players.get(game.host);
      if (hostPlayer) {
        hostPlayer.ws.send({
          type: 'player_left',
          data: { players: game.players }
        });
      }
    }
  }

  players.delete(ws.id);
}

server.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
