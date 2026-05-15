// Logique de la page joueur (mobile)
(function () {
  const socket = io();

  const $ = (s) => document.querySelector(s);
  const views = {
    join:     $('#view-join'),
    wait:     $('#view-wait'),
    q:        $('#view-q'),
    feedback: $('#view-feedback'),
    end:      $('#view-end'),
  };
  function show(name) {
    Object.entries(views).forEach(([k, el]) => el.style.display = (k === name ? '' : 'none'));
  }

  // Pré-remplit le PIN s'il est passé en query string
  const params = new URLSearchParams(location.search);
  const pinParam = params.get('pin');
  if (pinParam) $('#pin').value = pinParam;

  let myName = '';
  let myScore = 0;
  let countdownTimer = null;

  $('#btn-join').addEventListener('click', () => {
    const pin = $('#pin').value.trim();
    const name = $('#name').value.trim();
    $('#join-error').textContent = '';
    if (!pin || !name) {
      $('#join-error').textContent = 'Merci de renseigner le PIN et votre pseudo.';
      return;
    }
    socket.emit('player:join', { pin, name }, (resp) => {
      if (!resp || !resp.ok) {
        $('#join-error').textContent = (resp && resp.error) || 'Impossible de rejoindre.';
        return;
      }
      myName = resp.name;
      $('#player-meta').textContent = myName;
      $('#wait-name').textContent = myName;
      show('wait');
    });
  });

  socket.on('question:show', (q) => {
    show('q');
    $('#p-index').textContent = q.index + 1;
    $('#p-total').textContent = q.total;
    $('#p-text').textContent = q.question;
    const wrap = $('#p-answers');
    wrap.innerHTML = '';
    const classes = ['a', 'b', 'c'];
    q.answers.forEach((txt, i) => {
      const btn = document.createElement('button');
      btn.className = 'ans-btn ' + classes[i];
      btn.textContent = txt;
      btn.addEventListener('click', () => {
        // Désactive tous les boutons
        Array.from(wrap.children).forEach(b => b.disabled = true);
        btn.style.outline = '4px solid #fff';
        socket.emit('player:answer', { answerIndex: i });
      });
      wrap.appendChild(btn);
    });

    // Compte à rebours
    let remaining = q.timePerQuestion;
    $('#p-timer').textContent = remaining + 's';
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = setInterval(() => {
      remaining--;
      $('#p-timer').textContent = Math.max(0, remaining) + 's';
      if (remaining <= 0) clearInterval(countdownTimer);
    }, 1000);
  });

  socket.on('me:answered', () => {
    // Feedback léger pendant que le timer continue
  });

  socket.on('me:result', (data) => {
    if (countdownTimer) clearInterval(countdownTimer);
    show('feedback');
    myScore = data.score;
    const banner = $('#feedback-banner');
    if (data.chosen === undefined || data.chosen === null) {
      banner.className = 'banner ko';
      banner.textContent = 'Pas de réponse ⏱';
    } else if (data.isCorrect) {
      banner.className = 'banner ok';
      banner.textContent = '✓ Bonne réponse !';
    } else {
      banner.className = 'banner ko';
      banner.textContent = '✗ Mauvaise réponse';
    }
    $('#feedback-score').textContent = data.score + ' pts';
    $('#p-score').textContent = data.score + ' pts';
  });

  socket.on('quiz:end', (data) => {
    if (countdownTimer) clearInterval(countdownTimer);
    show('end');
    const rank = data.leaderboard.findIndex(p => p.name === myName);
    $('#end-score').textContent = myScore + ' pts';
    if (rank >= 0) {
      const r = rank + 1;
      const total = data.leaderboard.length;
      $('#end-title').textContent = (r === 1) ? '🏆 Vous avez gagné !' : 'Quiz terminé';
      $('#end-rank').textContent = `Classement : ${r}${r === 1 ? 'er' : 'ème'} sur ${total}`;
    }
  });

  socket.on('disconnect', () => {
    // En cas de déconnexion, on garde la dernière vue affichée
  });

  show('join');
})();
