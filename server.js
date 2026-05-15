// VINCI Facilities - Quiz interactif (style Kahoot)
// Serveur Node.js + Express + Socket.IO

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Route dédiée pour la page joueur (mobile) — déclarée AVANT static
app.get('/play', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'player.html'));
});

// Sert les fichiers statiques (HTML, CSS, JS) du dossier public
app.use(express.static(path.join(__dirname, 'public')));

// Charge les questions depuis questions.json
function loadQuestions() {
  const raw = fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf-8');
  return JSON.parse(raw);
}

// État en mémoire : une seule salle à la fois pour rester simple
// (suffisant pour un usage type animation interne)
let room = null;

function makePin() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function newRoom() {
  const quiz = loadQuestions();
  return {
    pin: makePin(),
    quiz,
    players: {}, // socketId -> { name, score }
    state: 'lobby', // lobby | question | reveal | end
    currentIndex: -1,
    answers: {},   // socketId -> answerIndex (pour la question en cours)
    questionStart: 0,
    timer: null,
  };
}

function publicPlayers() {
  if (!room) return [];
  return Object.values(room.players).map(p => ({ name: p.name, score: p.score }));
}

function leaderboard() {
  return publicPlayers().sort((a, b) => b.score - a.score);
}

function broadcastPlayers() {
  io.to('host').emit('players:update', publicPlayers());
}

function sendQuestionToPlayers() {
  const q = room.quiz.questions[room.currentIndex];
  // On envoie aux joueurs uniquement la question et les libellés des réponses
  // (pas la bonne réponse !)
  io.to('players').emit('question:show', {
    index: room.currentIndex,
    total: room.quiz.questions.length,
    question: q.question,
    answers: q.answers,
    timePerQuestion: room.quiz.timePerQuestion,
  });
}

function startQuestion() {
  room.state = 'question';
  room.answers = {};
  room.questionStart = Date.now();

  const q = room.quiz.questions[room.currentIndex];
  io.to('host').emit('question:host', {
    index: room.currentIndex,
    total: room.quiz.questions.length,
    question: q.question,
    answers: q.answers,
    timePerQuestion: room.quiz.timePerQuestion,
  });
  sendQuestionToPlayers();

  // Fin automatique après timePerQuestion secondes
  if (room.timer) clearTimeout(room.timer);
  room.timer = setTimeout(endQuestion, room.quiz.timePerQuestion * 1000);
}

function endQuestion() {
  if (!room || room.state !== 'question') return;
  if (room.timer) { clearTimeout(room.timer); room.timer = null; }

  const q = room.quiz.questions[room.currentIndex];
  const correct = q.correct;

  // Calcul des scores (plus rapide = plus de points)
  const tMax = room.quiz.timePerQuestion * 1000;
  for (const [sid, ansIdx] of Object.entries(room.answers)) {
    if (ansIdx === correct) {
      const elapsed = Math.min(tMax, (room.answers[sid + '__t'] || tMax) - room.questionStart);
      const points = Math.round(500 + 500 * (1 - elapsed / tMax));
      if (room.players[sid]) room.players[sid].score += points;
    }
  }

  room.state = 'reveal';

  // Distribution des réponses choisies (pour stats à l'écran)
  const counts = [0, 0, 0];
  for (const v of Object.values(room.answers)) {
    if (typeof v === 'number' && v >= 0 && v < counts.length) counts[v]++;
  }

  io.to('host').emit('question:reveal', {
    correct,
    counts,
    leaderboard: leaderboard(),
  });
  io.to('players').emit('question:result', {
    correct,
  });
  // Envoie à chaque joueur son résultat perso
  for (const sid of Object.keys(room.players)) {
    const chosen = room.answers[sid];
    const isCorrect = chosen === correct;
    io.to(sid).emit('me:result', {
      chosen,
      correct,
      isCorrect,
      score: room.players[sid].score,
    });
  }
  broadcastPlayers();
}

function nextOrEnd() {
  if (!room) return;
  if (room.currentIndex + 1 >= room.quiz.questions.length) {
    room.state = 'end';
    io.to('host').emit('quiz:end', { leaderboard: leaderboard() });
    io.to('players').emit('quiz:end', { leaderboard: leaderboard() });
  } else {
    room.currentIndex++;
    startQuestion();
  }
}

io.on('connection', (socket) => {

  // ===== HÔTE =====
  socket.on('host:create', () => {
    // On (re)crée une room fraîche
    if (room && room.timer) clearTimeout(room.timer);
    room = newRoom();
    socket.join('host');
    socket.emit('host:created', {
      pin: room.pin,
      title: room.quiz.title,
      totalQuestions: room.quiz.questions.length,
      timePerQuestion: room.quiz.timePerQuestion,
    });
    broadcastPlayers();
  });

  socket.on('host:start', () => {
    if (!room) return;
    room.currentIndex = -1;
    nextOrEnd();
  });

  socket.on('host:next', () => {
    if (!room) return;
    nextOrEnd();
  });

  socket.on('host:endQuestion', () => {
    endQuestion();
  });

  // ===== JOUEUR =====
  socket.on('player:join', ({ pin, name }, cb) => {
    if (!room) return cb && cb({ ok: false, error: "Aucune partie en cours." });
    if (String(pin) !== String(room.pin)) return cb && cb({ ok: false, error: "Code PIN invalide." });
    if (!name || !name.trim()) return cb && cb({ ok: false, error: "Pseudo requis." });
    const cleanName = name.trim().slice(0, 20);
    // Empêche les doublons stricts
    const used = Object.values(room.players).map(p => p.name.toLowerCase());
    if (used.includes(cleanName.toLowerCase())) {
      return cb && cb({ ok: false, error: "Ce pseudo est déjà pris." });
    }
    room.players[socket.id] = { name: cleanName, score: 0 };
    socket.join('players');
    broadcastPlayers();
    cb && cb({ ok: true, pin: room.pin, name: cleanName });
    // Si une question est en cours, on lui pousse l'état actuel
    if (room.state === 'question') {
      const q = room.quiz.questions[room.currentIndex];
      socket.emit('question:show', {
        index: room.currentIndex,
        total: room.quiz.questions.length,
        question: q.question,
        answers: q.answers,
        timePerQuestion: room.quiz.timePerQuestion,
      });
    }
  });

  socket.on('player:answer', ({ answerIndex }) => {
    if (!room || room.state !== 'question') return;
    if (!room.players[socket.id]) return;
    if (room.answers[socket.id] !== undefined) return; // déjà répondu
    room.answers[socket.id] = answerIndex;
    room.answers[socket.id + '__t'] = Date.now();
    socket.emit('me:answered', { answerIndex });

    // Si tout le monde a répondu, on termine la question
    const playerIds = Object.keys(room.players);
    const answered = playerIds.filter(id => room.answers[id] !== undefined);
    if (answered.length === playerIds.length && playerIds.length > 0) {
      endQuestion();
    }
  });

  socket.on('disconnect', () => {
    if (room && room.players[socket.id]) {
      delete room.players[socket.id];
      broadcastPlayers();
    }
  });
});

server.listen(PORT, () => {
  console.log(`✅ Quiz VINCI lancé sur http://localhost:${PORT}`);
  console.log(`   - Écran hôte (PC/projecteur) :  http://localhost:${PORT}/`);
  console.log(`   - Page joueur (mobile)      :  http://localhost:${PORT}/play`);
});
