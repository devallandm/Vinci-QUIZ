// Logique de l'écran hôte (PC / projecteur)
(function () {
  const socket = io();

  const $ = (sel) => document.querySelector(sel);
  const views = {
    lobby:   $('#view-lobby'),
    question:$('#view-question'),
    reveal:  $('#view-reveal'),
    end:     $('#view-end'),
  };
  function show(name) {
    Object.entries(views).forEach(([k, el]) => el.style.display = (k === name ? '' : 'none'));
  }

  // ===== Lobby =====
  const btnCreate = $('#btn-create');
  const btnStart  = $('#btn-start');
  const btnNew    = $('#btn-new');
  const btnNext   = $('#btn-next');
  const btnEndQ   = $('#btn-end-q');

  let players = [];
  let totalQuestions = 0;
  let timePerQuestion = 30;
  let countdownTimer = null;

  btnCreate.addEventListener('click', () => {
    socket.emit('host:create');
  });
  btnStart.addEventListener('click', () => {
    socket.emit('host:start');
  });
  btnNew.addEventListener('click', () => {
    socket.emit('host:create');
    show('lobby');
  });
  btnNext.addEventListener('click', () => {
    socket.emit('host:next');
  });
  btnEndQ.addEventListener('click', () => {
    socket.emit('host:endQuestion');
  });

  socket.on('host:created', (data) => {
    $('#lobby-content').style.display = '';
    $('#quiz-title').textContent = data.title || 'Quiz VINCI Facilities';
    $('#pin').textContent = data.pin.split('').join(' ');
    totalQuestions = data.totalQuestions;
    timePerQuestion = data.timePerQuestion;
    btnCreate.style.display = 'none';
    btnStart.disabled = false;

    // URL de connexion mobile
    const url = `${location.origin}/play?pin=${data.pin}`;
    $('#join-url').textContent = url;

    // Génération du QR code
    const qrEl = document.getElementById('qr');
    qrEl.innerHTML = '';
    new QRCode(qrEl, {
      text: url,
      width: 220,
      height: 220,
      colorDark: '#14315c',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M,
    });
  });

  socket.on('players:update', (list) => {
    players = list;
    $('#player-count').textContent = list.length;
    const wrap = $('#players-list');
    wrap.innerHTML = '';
    list.forEach(p => {
      const chip = document.createElement('div');
      chip.className = 'chip';
      chip.textContent = p.name;
      wrap.appendChild(chip);
    });
    $('#players-count') && ($('#players-count').textContent = list.length);
  });

  // ===== Question =====
  socket.on('question:host', (q) => {
    show('question');
    $('#q-index').textContent = q.index + 1;
    $('#q-total').textContent = q.total;
    $('#q-text').textContent = q.question;
    const grid = $('#answers-grid');
    grid.innerHTML = '';
    const letters = ['A', 'B', 'C'];
    const classes = ['a', 'b', 'c'];
    q.answers.forEach((txt, i) => {
      const tile = document.createElement('div');
      tile.className = 'answer-tile ' + classes[i];
      tile.innerHTML = `<span class="letter">${letters[i]}</span><div>${txt}</div>`;
      grid.appendChild(tile);
    });
    $('#answered-count').textContent = 0;
    $('#players-count').textContent = players.length;

    // Démarre le compte à rebours
    let remaining = q.timePerQuestion;
    $('#timer').textContent = remaining + 's';
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = setInterval(() => {
      remaining--;
      $('#timer').textContent = Math.max(0, remaining) + 's';
      if (remaining <= 0) clearInterval(countdownTimer);
    }, 1000);
  });

  // Mise à jour du compteur de joueurs ayant répondu (on s'appuie sur players:update pour la base)
  // Le serveur peut aussi nous le pousser via reveal — ici on garde simple.

  socket.on('question:reveal', (data) => {
    if (countdownTimer) clearInterval(countdownTimer);
    show('reveal');
    $('#r-index').textContent = $('#q-index').textContent;
    $('#r-total').textContent = $('#q-total').textContent;
    $('#r-text').textContent = $('#q-text').textContent;

    const grid = $('#reveal-grid');
    grid.innerHTML = '';
    const letters = ['A', 'B', 'C'];
    const classes = ['a', 'b', 'c'];
    const originalTiles = $('#answers-grid').children;
    Array.from(originalTiles).forEach((origin, i) => {
      const tile = document.createElement('div');
      tile.className = 'answer-tile ' + classes[i];
      if (i !== data.correct) tile.classList.add('dim');
      if (i === data.correct) tile.classList.add('correct');
      const text = origin.querySelector('div')?.textContent || '';
      tile.innerHTML = `
        <span class="letter">${letters[i]}</span>
        <div>${text}</div>
        <span class="count">${data.counts[i]}</span>
      `;
      grid.appendChild(tile);
    });

    renderLeaderboard($('#leaderboard-mid'), data.leaderboard);
  });

  socket.on('quiz:end', (data) => {
    if (countdownTimer) clearInterval(countdownTimer);
    show('end');
    renderLeaderboard($('#leaderboard-final'), data.leaderboard);
  });

  function renderLeaderboard(target, list) {
    target.innerHTML = '';
    list.slice(0, 20).forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'lb-row';
      row.innerHTML = `<div class="rank">#${idx + 1}</div><div class="name">${escape(p.name)}</div><div class="score">${p.score} pts</div>`;
      target.appendChild(row);
    });
    if (list.length === 0) {
      target.innerHTML = '<div style="color:var(--vinci-muted)">Aucun score à afficher.</div>';
    }
  }

  function escape(s) {
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // État initial
  show('lobby');
})();
