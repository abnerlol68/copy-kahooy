let ws;
let playerName = '';
let currentAnswer = null;
let timerInterval = null;
let timeRemaining = 0;

const screens = {
  join: document.getElementById('join-screen'),
  waiting: document.getElementById('waiting-screen'),
  question: document.getElementById('question-screen'),
  answerResult: document.getElementById('answer-result-screen'),
  results: document.getElementById('results-screen')
};

function showScreen(screenName) {
  Object.values(screens).forEach(screen => screen.classList.add('hidden'));
  screens[screenName].classList.remove('hidden');
}

function startTimer(seconds) {
  if (timerInterval) {
    clearInterval(timerInterval);
  }

  timeRemaining = seconds;
  const timerElement = document.getElementById('timer');
  timerElement.textContent = timeRemaining;
  timerElement.classList.remove('text-red-500');
  timerElement.classList.add('text-blue-600');

  timerInterval = setInterval(() => {
    timeRemaining--;
    timerElement.textContent = timeRemaining;

    if (timeRemaining <= 5) {
      timerElement.classList.remove('text-blue-600');
      timerElement.classList.add('text-red-500');
    }

    if (timeRemaining <= 0) {
      clearInterval(timerInterval);
      timerElement.textContent = '0';
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function connectWebSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${protocol}//${window.location.host}`);

  ws.onopen = () => {
    console.log('Conectado al servidor');
  };

  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    handleMessage(message);
  };

  ws.onerror = (error) => {
    console.error('Error de WebSocket:', error);
  };

  ws.onclose = () => {
    console.log('Desconectado del servidor');
    showError('Desconectado del servidor');
  };
}

function handleMessage(message) {
  const { type, data } = message;

  switch (type) {
    case 'joined':
      showScreen('waiting');
      break;

    case 'error':
      showError(data.message);
      break;

    case 'game_started':
      currentAnswer = null;
      break;

    case 'question':
      displayQuestion(data);
      showScreen('question');
      currentAnswer = null;
      break;

    case 'answer_result':
      displayAnswerResult(data);
      showScreen('answerResult');
      break;

    case 'question_results':
      // Esperar antes de mostrar siguiente pregunta
      break;

    case 'game_ended':
      displayFinalResults(data.results);
      showScreen('results');
      break;
  }
}

function showError(message) {
  const errorEl = document.getElementById('error-message');
  errorEl.textContent = message;
  errorEl.classList.remove('hidden');

  setTimeout(() => {
    errorEl.classList.add('hidden');
  }, 5000);
}

function displayQuestion(data) {
  document.getElementById('question-counter').textContent =
    `Pregunta ${data.questionNumber} de ${data.totalQuestions}`;
  document.getElementById('current-question').textContent = data.question;

  const optionTexts = document.querySelectorAll('.option-text');
  const answerBtns = document.querySelectorAll('.answer-btn');

  optionTexts.forEach((el, index) => {
    el.textContent = data.options[index];
  });

  // Habilitar botones
  answerBtns.forEach(btn => {
    btn.disabled = false;
    btn.classList.remove('opacity-50', 'cursor-not-allowed', 'ring-4', 'ring-white');
  });

  // Iniciar el contador de tiempo
  if (data.timeLimit) {
    startTimer(data.timeLimit);
  }
}

function displayAnswerResult(data) {
  const { isCorrect, points, correctAnswer } = data;

  const resultIcon = document.getElementById('result-icon');
  const resultText = document.getElementById('result-text');
  const pointsEarned = document.getElementById('points-earned');
  const correctAnswerText = document.getElementById('correct-answer-text');

  if (isCorrect) {
    resultIcon.textContent = '✓';
    resultIcon.className = 'text-8xl mb-4 text-green-500';
    resultText.textContent = '¡Correcto!';
    resultText.className = 'text-3xl font-bold mb-4 text-green-600';
    pointsEarned.textContent = `+${points} puntos`;
    pointsEarned.classList.remove('hidden');
    correctAnswerText.classList.add('hidden');
  } else {
    resultIcon.textContent = '✗';
    resultIcon.className = 'text-8xl mb-4 text-red-500';
    resultText.textContent = 'Incorrecto';
    resultText.className = 'text-3xl font-bold mb-4 text-red-600';
    pointsEarned.classList.add('hidden');
    correctAnswerText.textContent = `Respuesta correcta: Opción ${correctAnswer + 1}`;
    correctAnswerText.classList.remove('hidden');
  }
}

function displayFinalResults(results) {
  const resultsContainer = document.getElementById('final-results');
  const playerIndex = results.findIndex(r => r.name === playerName);

  resultsContainer.innerHTML = results.map((player, index) => {
    const medals = ['🥇', '🥈', '🥉'];
    const medal = medals[index] || '';
    const isCurrentPlayer = player.name === playerName;
    const bgColor = isCurrentPlayer ? 'from-yellow-200 to-yellow-300' : 'from-purple-100 to-blue-100';

    return `
      <div class="flex items-center justify-between bg-gradient-to-r ${bgColor} p-4 rounded-lg ${isCurrentPlayer ? 'ring-4 ring-yellow-400' : ''}">
        <div class="flex items-center gap-4">
          <span class="text-3xl">${medal}</span>
          <span class="text-xl font-bold">${index + 1}. ${player.name} ${isCurrentPlayer ? '(Tú)' : ''}</span>
        </div>
        <span class="text-2xl font-bold text-purple-600">${player.score} pts</span>
      </div>
    `;
  }).join('');

  if (playerIndex === 0) {
    resultsContainer.insertAdjacentHTML('afterbegin', `
      <div class="text-center mb-4">
        <div class="text-6xl mb-2">🎉</div>
        <div class="text-3xl font-bold text-yellow-600">¡Ganador!</div>
      </div>
    `);
  }
}

// Event Listeners
document.getElementById('join-btn').addEventListener('click', () => {
  const pin = document.getElementById('pin-input').value.trim();
  const name = document.getElementById('name-input').value.trim();

  if (!pin || !name) {
    showError('Por favor, ingresa el PIN y tu nombre');
    return;
  }

  playerName = name;
  document.getElementById('player-name-display').textContent = name;

  connectWebSocket();

  ws.addEventListener('open', () => {
    ws.send(JSON.stringify({
      type: 'join_game',
      data: { pin, playerName: name }
    }));
  });
});

// Manejar respuestas
document.querySelectorAll('.answer-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (currentAnswer !== null) return; // Ya respondió

    const answer = parseInt(btn.dataset.answer);
    currentAnswer = answer;

    // Deshabilitar todos los botones
    document.querySelectorAll('.answer-btn').forEach(b => {
      b.disabled = true;
      b.classList.add('opacity-50', 'cursor-not-allowed');
    });

    // Resaltar respuesta seleccionada
    btn.classList.add('ring-4', 'ring-white');

    ws.send(JSON.stringify({
      type: 'answer',
      data: { answer }
    }));
  });
});
