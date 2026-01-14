let ws;
let questions = [];
let currentQuestionIndex = 0;
let timerInterval = null;
let timeRemaining = 0;

const screens = {
  create: document.getElementById('create-screen'),
  lobby: document.getElementById('lobby-screen'),
  question: document.getElementById('question-screen'),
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
  timerElement.classList.add('text-purple-600');

  timerInterval = setInterval(() => {
    timeRemaining--;
    timerElement.textContent = timeRemaining;

    if (timeRemaining <= 5) {
      timerElement.classList.remove('text-purple-600');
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

// Cargar preguntas al iniciar
async function loadQuestions() {
  try {
    const response = await fetch('/api/questions');
    questions = await response.json();
    displayQuestionsPreview();
  } catch (error) {
    console.error('Error cargando preguntas:', error);
  }
}

function displayQuestionsPreview() {
  const container = document.getElementById('questions-preview');
  if (!container) return;

  container.innerHTML = `
    <div class="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
      <h3 class="font-bold text-blue-800 mb-2">Preguntas Cargadas</h3>
      <p class="text-gray-700">Total de preguntas: <strong>${questions.length}</strong></p>
      <ul class="mt-2 space-y-1 text-sm text-gray-600">
        ${questions.map((q, i) => `<li>${i + 1}. ${q.question}</li>`).join('')}
      </ul>
    </div>
  `;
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
  };
}

function handleMessage(message) {
  const { type, data } = message;

  switch (type) {
    case 'game_created':
      document.getElementById('game-pin').textContent = data.pin;
      showScreen('lobby');
      break;

    case 'player_joined':
      updatePlayersList(data.players);
      break;

    case 'player_left':
      updatePlayersList(data.players);
      break;

    case 'game_started':
      break;

    case 'question':
      displayQuestion(data);
      showScreen('question');
      break;

    case 'answer_received':
      document.getElementById('answers-count').textContent =
        `Respuestas: ${data.totalAnswers} / ${data.totalPlayers}`;
      break;

    case 'question_results':
      setTimeout(() => {
        if (currentQuestionIndex < questions.length - 1) {
          // Hay más preguntas
        } else {
          // Era la última pregunta, los resultados finales llegarán
        }
      }, 100);
      break;

    case 'game_ended':
      displayFinalResults(data.results);
      showScreen('results');
      break;
  }
}

function updatePlayersList(players) {
  const playersList = document.getElementById('players-list');

  if (players.length === 0) {
    playersList.innerHTML = '<div class="text-gray-400 col-span-full">Esperando jugadores...</div>';
  } else {
    playersList.innerHTML = players.map(player => `
      <div class="bg-blue-100 text-blue-800 font-bold py-3 px-4 rounded-lg">
        ${player.name}
      </div>
    `).join('');
  }
}

function displayQuestion(data) {
  document.getElementById('question-counter').textContent =
    `Pregunta ${data.questionNumber} de ${data.totalQuestions}`;
  document.getElementById('current-question').textContent = data.question;

  const optionElements = document.querySelectorAll('#question-screen [data-option]');
  optionElements.forEach((el, index) => {
    el.textContent = data.options[index];

    // Resaltar respuesta correcta para el host
    if (data.correctAnswer !== undefined && index === data.correctAnswer) {
      el.classList.add('ring-4', 'ring-white');
    } else {
      el.classList.remove('ring-4', 'ring-white');
    }
  });

  document.getElementById('answers-count').textContent = 'Respuestas: 0 / 0';

  // Iniciar el contador de tiempo
  if (data.timeLimit) {
    startTimer(data.timeLimit);
  }
}

function displayFinalResults(results) {
  const resultsContainer = document.getElementById('final-results');

  resultsContainer.innerHTML = results.map((player, index) => {
    const medals = ['🥇', '🥈', '🥉'];
    const medal = medals[index] || '';

    return `
      <div class="flex items-center justify-between bg-gradient-to-r from-purple-100 to-blue-100 p-4 rounded-lg">
        <div class="flex items-center gap-4">
          <span class="text-3xl">${medal}</span>
          <span class="text-xl font-bold">${index + 1}. ${player.name}</span>
        </div>
        <span class="text-2xl font-bold text-purple-600">${player.score} pts</span>
      </div>
    `;
  }).join('');
}

// Event Listeners
document.getElementById('create-game-btn').addEventListener('click', () => {
  if (questions.length === 0) {
    alert('No hay preguntas cargadas. Verifica el archivo questions.json');
    return;
  }

  connectWebSocket();

  ws.addEventListener('open', () => {
    ws.send(JSON.stringify({
      type: 'create_game',
      data: {}
    }));
  });
});

document.getElementById('start-game-btn').addEventListener('click', () => {
  ws.send(JSON.stringify({ type: 'start_game', data: {} }));
});

document.getElementById('next-question-btn').addEventListener('click', () => {
  currentQuestionIndex++;
  ws.send(JSON.stringify({ type: 'next_question', data: {} }));
});

function renderQuestions() {
  const container = document.getElementById('questions-container');
  container.innerHTML = questions.map((q, qIndex) => `
    <div class="border-2 border-purple-200 rounded-lg p-4">
      <div class="flex justify-between items-center mb-2">
        <h3 class="font-bold">Pregunta ${qIndex + 1}</h3>
        ${qIndex > 0 ? `<button onclick="removeQuestion(${qIndex})" class="text-red-500 hover:text-red-700 font-bold">✕</button>` : ''}
      </div>
      <input type="text" placeholder="Escribe tu pregunta"
        class="w-full border-2 border-gray-300 rounded-lg p-2 mb-2"
        data-question-index="${qIndex}" data-field="question" value="${q.question}">

      <div class="grid grid-cols-2 gap-2">
        ${q.options.map((opt, optIndex) => `
          <input type="text" placeholder="Opción ${optIndex + 1}"
            class="border-2 border-gray-300 rounded-lg p-2"
            data-question-index="${qIndex}" data-field="option" data-option-index="${optIndex}"
            value="${opt}">
        `).join('')}
      </div>

      <select class="w-full mt-2 border-2 border-gray-300 rounded-lg p-2"
        data-question-index="${qIndex}" data-field="correct">
        <option value="0" ${q.correctAnswer === 0 ? 'selected' : ''}>Respuesta correcta: Opción 1</option>
        <option value="1" ${q.correctAnswer === 1 ? 'selected' : ''}>Respuesta correcta: Opción 2</option>
        <option value="2" ${q.correctAnswer === 2 ? 'selected' : ''}>Respuesta correcta: Opción 3</option>
        <option value="3" ${q.correctAnswer === 3 ? 'selected' : ''}>Respuesta correcta: Opción 4</option>
      </select>
    </div>
  `).join('');
}

function removeQuestion(index) {
  questions.splice(index, 1);
  renderQuestions();
}

function collectQuestions() {
  const questionInputs = document.querySelectorAll('[data-field="question"]');
  const optionInputs = document.querySelectorAll('[data-field="option"]');
  const correctInputs = document.querySelectorAll('[data-field="correct"]');

  questions = Array.from(questionInputs).map((input, qIndex) => {
    const options = Array.from(optionInputs)
      .filter(opt => parseInt(opt.dataset.questionIndex) === qIndex)
      .map(opt => opt.value);

    return {
      question: input.value,
      options,
      correctAnswer: parseInt(correctInputs[qIndex].value)
    };
  }).filter(q => q.question.trim() !== '');
}

// Inicialización
loadQuestions();
