/* FocusLab Zen Workspace - Core Application Logic */

// ==========================================
// 1. STATE & GLOBAL CONFIGURATION
// ==========================================
let is24HourFormat = true;
let isFullscreen = false;

// Study Methods Definition
const STUDY_METHODS = {
  'pomodoro': [
    { name: 'Trabajo (Ciclo 1)', durationMinutes: 25, type: 'focus' },
    { name: 'Descanso Corto', durationMinutes: 5, type: 'rest' },
    { name: 'Trabajo (Ciclo 2)', durationMinutes: 25, type: 'focus' },
    { name: 'Descanso Corto', durationMinutes: 5, type: 'rest' },
    { name: 'Trabajo (Ciclo 3)', durationMinutes: 25, type: 'focus' },
    { name: 'Descanso Corto', durationMinutes: 5, type: 'rest' },
    { name: 'Trabajo (Ciclo 4)', durationMinutes: 25, type: 'focus' },
    { name: 'Descanso Largo', durationMinutes: 20, type: 'rest' }
  ],
  '52-17': [
    { name: 'Enfoque Profundo', durationMinutes: 52, type: 'focus' },
    { name: 'Descanso Total', durationMinutes: 17, type: 'rest' }
  ],
  'feynman': [
    { name: 'Estudio y Comprensión', durationMinutes: 20, type: 'focus' },
    { name: 'Exposición Activa (Explicar)', durationMinutes: 10, type: 'focus' }
  ],
  'leitner': [
    { name: 'Revisión Activa Flashcards', durationMinutes: 15, type: 'focus' },
    { name: 'Pausa Activa', durationMinutes: 3, type: 'rest' }
  ],
  'cornell': [
    { name: 'Toma de Notas', durationMinutes: 30, type: 'focus' },
    { name: 'Preguntas y Palabras Clave', durationMinutes: 10, type: 'focus' },
    { name: 'Síntesis y Resumen', durationMinutes: 5, type: 'focus' }
  ]
};

// Active Timer State
let timerInterval = null;
let currentMethodKey = null;
let currentPhaseIndex = 0;
let secondsRemaining = 0;
let totalPhaseSeconds = 0;
let isTimerRunning = false;
let isTimerPaused = false;


// Task Manager State
let tasksList = [];
let activeTaskFilter = 'all';

// Audio Synthesizer State
let audioCtx = null;
let activeAmbientSource = null;
let activeAmbientGain = null;
let isAmbientPlaying = false;
let currentAmbientType = 'rain';
let ambientVolume = 0.5;

// ==========================================
// 2. INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  initColorPicker();
  loadNotes();
  loadTasks();

  // Keyboard Shortcuts
  window.addEventListener('keydown', handleGlobalShortcuts);

  // Close Popovers on Click Outside
  document.addEventListener('click', (e) => {
    const paletteWrapper = document.getElementById('palette-wrapper');
    const colorPickerContainer = document.getElementById('color-picker-container');
    const audioWrapper = document.getElementById('audio-wrapper');
    const audioWidget = document.getElementById('audio-widget');

    if (paletteWrapper && !paletteWrapper.contains(e.target)) {
      colorPickerContainer.classList.add('invisible', 'opacity-0', 'scale-95');
    }

    if (audioWrapper && !audioWrapper.contains(e.target)) {
      audioWidget.classList.add('hidden');
    }
  });

  // Setup Clock 12/24 Toggle
  const clockFormatBtn = document.getElementById('clock-format-toggle');
  if (clockFormatBtn) {
    clockFormatBtn.addEventListener('click', () => {
      is24HourFormat = !is24HourFormat;
      document.getElementById('clock-format-label').textContent = is24HourFormat ? '24H' : '12H';
      updateClock();
      showToast(`Formato de reloj: ${is24HourFormat ? '24 horas' : '12 horas'}`);
    });
  }

  // Setup Fullscreen Toggle
  const fsBtn = document.getElementById('fullscreen-toggle');
  if (fsBtn) {
    fsBtn.addEventListener('click', toggleFullscreen);
  }

  // Notes Auto-save Listener
  const notesArea = document.getElementById('notes-textarea');
  if (notesArea) {
    notesArea.addEventListener('input', () => {
      saveNotes(notesArea.value);
    });
  }
});

// ==========================================
// 3. DIGITAL CLOCK ENGINE
// ==========================================
function initClock() {
  updateClock();
  setInterval(updateClock, 1000);
}

function updateClock() {
  const now = new Date();
  let hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');

  if (!is24HourFormat) {
    hours = hours % 12 || 12;
  }
  const formattedHours = String(hours).padStart(2, '0');

  const clockEl = document.getElementById('digital-clock');
  if (clockEl) {
    clockEl.textContent = `${formattedHours}:${minutes}`;
  }

  // Update Date
  const dateEl = document.getElementById('digital-date');
  if (dateEl) {
    const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    const dateStr = now.toLocaleDateString('es-ES', options);
    dateEl.textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
  }
}

// ==========================================
// 4. TIMER & STUDY METHODS ENGINE
// ==========================================
function openMethods() {
  const modal = document.getElementById('methods-modal');
  if (modal) {
    modal.classList.remove('invisible', 'opacity-0');
    modal.classList.add('opacity-100');
  }
}

function closeMethods() {
  const modal = document.getElementById('methods-modal');
  if (modal) {
    modal.classList.add('opacity-0');
    setTimeout(() => modal.classList.add('invisible'), 300);
  }
}

function openCustomizer() {
  closeMethods();
  const modal = document.getElementById('customizer-modal');
  if (modal) {
    modal.classList.remove('invisible', 'opacity-0');
    modal.classList.add('opacity-100');
  }
}

function closeCustomizer() {
  const modal = document.getElementById('customizer-modal');
  if (modal) {
    modal.classList.add('opacity-0');
    setTimeout(() => modal.classList.add('invisible'), 300);
  }
}

function startMethod(methodKey) {
  currentMethodKey = methodKey;
  currentPhaseIndex = 0;
  closeMethods();
  initPhase();
  showToast(`Iniciado: ${methodKey.toUpperCase()}`);
}

function startCustomMethod() {
  const workMins = parseInt(document.getElementById('custom-work').value) || 25;
  const breakMins = parseInt(document.getElementById('custom-break').value) || 5;

  STUDY_METHODS['custom'] = [
    { name: `Trabajo (${workMins}m)`, durationMinutes: workMins, type: 'focus' },
    { name: `Descanso (${breakMins}m)`, durationMinutes: breakMins, type: 'rest' }
  ];

  startMethod('custom');
  closeCustomizer();
}

function initPhase() {
  const phases = STUDY_METHODS[currentMethodKey];
  if (!phases || phases.length === 0) return;

  const phase = phases[currentPhaseIndex];
  totalPhaseSeconds = phase.durationMinutes * 60;
  secondsRemaining = totalPhaseSeconds;

  isTimerRunning = true;
  isTimerPaused = false;

  // UI Updates: Hide all non-essential elements during active timer mode
  document.getElementById('main-description').classList.add('hidden');
  document.getElementById('action-buttons').classList.add('hidden');
  document.getElementById('digital-clock').classList.add('hidden');
  document.getElementById('digital-date').classList.add('hidden');


  const formatToggle = document.getElementById('clock-format-toggle');
  if (formatToggle) {
    formatToggle.classList.add('hidden');
    formatToggle.style.setProperty('display', 'none', 'important');
  }

  const fsToggle = document.getElementById('fullscreen-toggle');
  if (fsToggle) {
    fsToggle.classList.add('hidden');
    fsToggle.style.setProperty('display', 'none', 'important');
  }

  const countdownContainer = document.getElementById('countdown-container');
  countdownContainer.classList.remove('hidden');
  countdownContainer.classList.add('flex');

  const statusBadge = document.getElementById('timer-status-badge');
  const phaseCount = document.getElementById('timer-phase-count');
  const mainGlow = document.getElementById('main-glow');

  statusBadge.textContent = phase.name;
  phaseCount.textContent = `Fase ${currentPhaseIndex + 1}/${phases.length}`;

  if (phase.type === 'rest') {
    statusBadge.classList.replace('text-primary', 'text-emerald-400');
    statusBadge.classList.replace('border-primary/30', 'border-emerald-500/30');
    mainGlow.classList.add('rest-mode');
  } else {
    statusBadge.classList.replace('text-emerald-400', 'text-primary');
    statusBadge.classList.replace('border-emerald-500/30', 'border-primary/30');
    mainGlow.classList.remove('rest-mode');
  }

  updateTimerDisplay();

  // Reset Interval
  clearInterval(timerInterval);
  timerInterval = setInterval(tickTimer, 1000);
  updatePauseButtonUI();
}

function tickTimer() {
  if (isTimerPaused) return;

  if (secondsRemaining > 0) {
    secondsRemaining--;
    updateTimerDisplay();
  } else {
    playNotificationChime();
    const currentPhase = STUDY_METHODS[currentMethodKey][currentPhaseIndex];

    nextPhase();
  }
}

function updateTimerDisplay() {
  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const timerDisplay = document.getElementById('timer-display');
  if (timerDisplay) {
    timerDisplay.textContent = timeStr;
  }

  // Document Title timer prefix
  document.title = `(${timeStr}) FocusLab | Deep Work`;

  // Progress Bar
  const progressBar = document.getElementById('timer-progress-bar');
  if (progressBar && totalPhaseSeconds > 0) {
    const percent = ((totalPhaseSeconds - secondsRemaining) / totalPhaseSeconds) * 100;
    progressBar.style.width = `${percent}%`;
  }
}

function togglePauseTimer() {
  if (!isTimerRunning) return;
  isTimerPaused = !isTimerPaused;
  updatePauseButtonUI();
  showToast(isTimerPaused ? 'Temporizador Pausado' : 'Temporizador Reanudado');
}

function updatePauseButtonUI() {
  const pauseIcon = document.getElementById('pause-icon');
  const pauseText = document.getElementById('pause-text');
  if (pauseIcon && pauseText) {
    pauseIcon.textContent = isTimerPaused ? 'play_arrow' : 'pause';
    pauseText.textContent = isTimerPaused ? 'Reanudar' : 'Pausar';
  }
}

function skipTimerPhase() {
  if (!isTimerRunning) return;
  showToast('Fase Saltada');
  nextPhase();
}

function nextPhase() {
  const phases = STUDY_METHODS[currentMethodKey];
  currentPhaseIndex++;

  if (currentPhaseIndex >= phases.length) {
    currentPhaseIndex = 0; // Loop or finish
    showToast('¡Ciclo de estudio completado! Excelente trabajo.');
  }

  initPhase();
}

function stopTimer() {
  clearInterval(timerInterval);
  isTimerRunning = false;
  isTimerPaused = false;
  document.title = 'FocusLab | Deep Work Environment';

  document.getElementById('countdown-container').classList.add('hidden');
  document.getElementById('countdown-container').classList.remove('flex');

  document.getElementById('main-description').classList.remove('hidden');
  document.getElementById('action-buttons').classList.remove('hidden');
  document.getElementById('digital-clock').classList.remove('hidden');
  document.getElementById('digital-date').classList.remove('hidden');


  const formatToggle = document.getElementById('clock-format-toggle');
  if (formatToggle) {
    formatToggle.classList.remove('hidden');
    formatToggle.style.removeProperty('display');
  }

  const fsToggle = document.getElementById('fullscreen-toggle');
  if (fsToggle) {
    fsToggle.classList.remove('hidden');
    fsToggle.style.removeProperty('display');
  }

  document.getElementById('main-glow').classList.remove('rest-mode');
  showToast('Temporizador detenido');
}

// ==========================================
// 5. WEB AUDIO SYNTHESIZER (CHIMES & AMBIENT)
// ==========================================
function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playNotificationChime() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // Harmonic bell chime chords
    const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);

      gain.gain.setValueAtTime(0.01, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.2, now + idx * 0.12 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 1.8);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 2.0);
    });
  } catch (err) {
    console.error('Audio chime error:', err);
  }
}

// Ambient Audio Sound Generator
function toggleAudioWidget() {
  const widget = document.getElementById('audio-widget');
  if (widget) {
    widget.classList.toggle('hidden');
  }
}

function toggleAmbientMaster() {
  if (isAmbientPlaying) {
    stopAmbientSound();
  } else {
    startAmbientSound(currentAmbientType);
  }
}

function selectAmbientSound(type) {
  currentAmbientType = type;
  document.querySelectorAll('.sound-check').forEach(el => el.classList.add('opacity-0'));
  const check = document.getElementById(`check-${type}`);
  if (check) check.classList.remove('opacity-0');

  if (isAmbientPlaying) {
    stopAmbientSound();
    startAmbientSound(type);
  }
}

function startAmbientSound(type) {
  try {
    const ctx = getAudioContext();
    stopAmbientSound();

    const now = ctx.currentTime;
    activeAmbientGain = ctx.createGain();
    // Soft master gain with smooth fade-in
    const targetGain = Math.max(0.01, ambientVolume * 0.25);
    activeAmbientGain.gain.setValueAtTime(0.001, now);
    activeAmbientGain.gain.exponentialRampToValueAtTime(targetGain, now + 1.2);
    activeAmbientGain.connect(ctx.destination);

    if (type === 'rain') {
      // 1. LLUVIA: Reproducción de pista real 'sonidolluvia.mp3' en bucle infinito ininterrumpido
      let rainAudio = document.getElementById('rain-audio-element');
      if (!rainAudio) {
        rainAudio = new Audio('sonidolluvia.mp3');
        rainAudio.id = 'rain-audio-element';
        rainAudio.loop = true;
        rainAudio.preload = 'auto';

        // Respaldo de bucle ininterrumpido sin silencios entre repeticiones
        rainAudio.addEventListener('ended', function () {
          this.currentTime = 0;
          this.play().catch(() => {});
        });

        // Reinicio preventivo milimétrico antes del último cuadro de silencio del MP3
        rainAudio.addEventListener('timeupdate', function () {
          if (this.duration && this.currentTime >= this.duration - 0.15) {
            this.currentTime = 0;
          }
        });
      }

      rainAudio.volume = ambientVolume;
      const playPromise = rainAudio.play();
      if (playPromise !== undefined) {
        playPromise.catch(err => console.error("Error al reproducir sonidolluvia.mp3:", err));
      }

      activeAmbientSource = {
        stop: () => {
          try {
            rainAudio.pause();
            rainAudio.currentTime = 0;
          } catch(e){}
        }
      };

    } else if (type === 'alpha') {
      // 2. ONDAS ALFA: Reproducción de pista real 'alphawaves.mp3' en bucle infinito ininterrumpido
      let alphaAudio = document.getElementById('alpha-audio-element');
      if (!alphaAudio) {
        alphaAudio = new Audio('alphawaves.mp3');
        alphaAudio.id = 'alpha-audio-element';
        alphaAudio.loop = true;
        alphaAudio.preload = 'auto';

        // Respaldo de bucle ininterrumpido sin silencios entre repeticiones
        alphaAudio.addEventListener('ended', function () {
          this.currentTime = 0;
          this.play().catch(() => {});
        });

        // Reinicio preventivo milimétrico antes del final del MP3
        alphaAudio.addEventListener('timeupdate', function () {
          if (this.duration && this.currentTime >= this.duration - 0.15) {
            this.currentTime = 0;
          }
        });
      }

      alphaAudio.volume = ambientVolume;
      const playPromise = alphaAudio.play();
      if (playPromise !== undefined) {
        playPromise.catch(err => console.error("Error al reproducir alphawaves.mp3:", err));
      }

      activeAmbientSource = {
        stop: () => {
          try {
            alphaAudio.pause();
            alphaAudio.currentTime = 0;
          } catch(e){}
        }
      };

    } else if (type === 'binaural') {
      // 3. BEATS BINAURALES: Reproducción de pista real 'binauralbeats.mp3' en bucle infinito ininterrumpido
      let binauralAudio = document.getElementById('binaural-audio-element');
      if (!binauralAudio) {
        binauralAudio = new Audio('binauralbeats.mp3');
        binauralAudio.id = 'binaural-audio-element';
        binauralAudio.loop = true;
        binauralAudio.preload = 'auto';

        // Respaldo de bucle ininterrumpido sin silencios entre repeticiones
        binauralAudio.addEventListener('ended', function () {
          this.currentTime = 0;
          this.play().catch(() => {});
        });

        // Reinicio preventivo milimétrico antes del final del MP3
        binauralAudio.addEventListener('timeupdate', function () {
          if (this.duration && this.currentTime >= this.duration - 0.15) {
            this.currentTime = 0;
          }
        });
      }

      binauralAudio.volume = ambientVolume;
      const playPromise = binauralAudio.play();
      if (playPromise !== undefined) {
        playPromise.catch(err => console.error("Error al reproducir binauralbeats.mp3:", err));
      }

      activeAmbientSource = {
        stop: () => {
          try {
            binauralAudio.pause();
            binauralAudio.currentTime = 0;
          } catch(e){}
        }
      };

    } else if (type === 'ocean') {
      // 4. MAR: Reproducción de pista real 'seawaves.mp3' en bucle infinito ininterrumpido
      let seaAudio = document.getElementById('sea-audio-element');
      if (!seaAudio) {
        seaAudio = new Audio('seawaves.mp3');
        seaAudio.id = 'sea-audio-element';
        seaAudio.loop = true;
        seaAudio.preload = 'auto';

        // Respaldo de bucle ininterrumpido sin silencios entre repeticiones
        seaAudio.addEventListener('ended', function () {
          this.currentTime = 0;
          this.play().catch(() => {});
        });

        // Reinicio preventivo milimétrico antes del final del MP3
        seaAudio.addEventListener('timeupdate', function () {
          if (this.duration && this.currentTime >= this.duration - 0.15) {
            this.currentTime = 0;
          }
        });
      }

      seaAudio.volume = ambientVolume;
      const playPromise = seaAudio.play();
      if (playPromise !== undefined) {
        playPromise.catch(err => console.error("Error al reproducir seawaves.mp3:", err));
      }

      activeAmbientSource = {
        stop: () => {
          try {
            seaAudio.pause();
            seaAudio.currentTime = 0;
          } catch(e){}
        }
      };
    }

    isAmbientPlaying = true;
    document.getElementById('audio-master-icon').textContent = 'pause';
    document.getElementById('audio-btn-icon').classList.add('animate-pulse', 'text-primary');
    showToast(`Ambiente activo: ${type.toUpperCase()}`);
  } catch (e) {
    console.error('Ambient audio error:', e);
  }
}

function stopAmbientSound() {
  if (activeAmbientSource && activeAmbientSource.stop) {
    try { activeAmbientSource.stop(); } catch (e) {}
  }
  ['rain-audio-element', 'alpha-audio-element', 'binaural-audio-element', 'sea-audio-element'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch(e){}
    }
  });
  isAmbientPlaying = false;
  activeAmbientSource = null;
  const masterIcon = document.getElementById('audio-master-icon');
  if (masterIcon) masterIcon.textContent = 'play_arrow';
  const btnIcon = document.getElementById('audio-btn-icon');
  if (btnIcon) btnIcon.classList.remove('animate-pulse', 'text-primary');
}

function updateAmbientVolume(val) {
  ambientVolume = parseFloat(val);
  if (activeAmbientGain && audioCtx) {
    activeAmbientGain.gain.setValueAtTime(ambientVolume * 0.25, audioCtx.currentTime);
  }
  ['rain-audio-element', 'alpha-audio-element', 'binaural-audio-element', 'sea-audio-element'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.volume = ambientVolume;
    }
  });
}

// ==========================================
// 6. SIDEBAR DRAWER & TABS MANAGEMENT
// ==========================================
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const toggleIcon = document.getElementById('toggle-icon');
  if (!sidebar) return;

  const isClosed = sidebar.classList.contains('translate-x-full');
  if (isClosed) {
    sidebar.classList.remove('translate-x-full');
    if (toggleIcon) toggleIcon.textContent = 'chevron_right';
  } else {
    sidebar.classList.add('translate-x-full');
    if (toggleIcon) toggleIcon.textContent = 'chevron_left';
  }
}

function showTab(tabName) {
  const notesSection = document.getElementById('notes-section');
  const tasksSection = document.getElementById('tasks-section');

  const tabBtnNotes = document.getElementById('tab-btn-notes');
  const tabBtnTasks = document.getElementById('tab-btn-tasks');

  // Hide all
  if (notesSection) notesSection.classList.add('hidden');
  if (tasksSection) tasksSection.classList.add('hidden');

  [tabBtnNotes, tabBtnTasks].forEach(btn => {
    if (btn) btn.className = 'flex-1 pb-3 text-center text-on-surface-variant hover:text-primary transition-all';
  });

  if (tabName === 'notes') {
    if (notesSection) notesSection.classList.remove('hidden');
    if (tabBtnNotes) tabBtnNotes.className = 'flex-1 pb-3 text-center border-b-2 border-primary text-primary font-bold transition-all';
  } else if (tabName === 'tasks') {
    if (tasksSection) tasksSection.classList.remove('hidden');
    if (tabBtnTasks) tabBtnTasks.className = 'flex-1 pb-3 text-center border-b-2 border-primary text-primary font-bold transition-all';
  }
}

// ==========================================
// 7. NOTES MANAGEMENT (LOCALSTORAGE)
// ==========================================
function loadNotes() {
  const savedNotes = localStorage.getItem('focuslab_notes') || '';
  const notesArea = document.getElementById('notes-textarea');
  if (notesArea) {
    notesArea.value = savedNotes;
    updateNotesCount(savedNotes);
  }
}

function saveNotes(content) {
  localStorage.setItem('focuslab_notes', content);
  updateNotesCount(content);
}

function updateNotesCount(content) {
  const countEl = document.getElementById('notes-count');
  if (countEl) {
    countEl.textContent = `${content.length} caracteres`;
  }
}

function exportNotes() {
  const content = localStorage.getItem('focuslab_notes') || '';
  if (!content.trim()) {
    showToast('No hay notas para exportar');
    return;
  }
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `FocusLab-Notes-${new Date().toISOString().slice(0, 10)}.md`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Notas exportadas como Markdown');
}

function clearNotes() {
  if (confirm('¿Estás seguro de que deseas borrar todas las notas?')) {
    localStorage.removeItem('focuslab_notes');
    const notesArea = document.getElementById('notes-textarea');
    if (notesArea) notesArea.value = '';
    updateNotesCount('');
    showToast('Notas borradas');
  }
}

// ==========================================
// 8. TASK MANAGER (TO-DO LIST)
// ==========================================
function loadTasks() {
  const saved = localStorage.getItem('focuslab_tasks');
  if (saved) {
    try { tasksList = JSON.parse(saved); } catch (e) { tasksList = []; }
  } else {
    tasksList = [
      { id: '1', text: 'Revisar prototipo de Stitch', completed: true },
      { id: '2', text: 'Sesión de trabajo enfocado 52/17', completed: false }
    ];
  }
  renderTasks();
}

function saveTasks() {
  localStorage.setItem('focuslab_tasks', JSON.stringify(tasksList));
  renderTasks();
}

function handleAddTask(e) {
  e.preventDefault();
  const input = document.getElementById('task-input');
  if (!input || !input.value.trim()) return;

  const newTask = {
    id: Date.now().toString(),
    text: input.value.trim(),
    completed: false
  };

  tasksList.unshift(newTask);
  input.value = '';
  saveTasks();
  showToast('Tarea añadida');
}

function toggleTask(id) {
  tasksList = tasksList.map(task => {
    if (task.id === id) {
      return { ...task, completed: !task.completed };
    }
    return task;
  });
  saveTasks();
}

function deleteTask(id) {
  tasksList = tasksList.filter(task => task.id !== id);
  saveTasks();
  showToast('Tarea eliminada');
}

function setTaskFilter(filter) {
  activeTaskFilter = filter;
  ['all', 'active', 'completed'].forEach(f => {
    const el = document.getElementById(`filter-${f}`);
    if (el) {
      if (f === filter) {
        el.className = 'px-3 py-1 rounded-full bg-primary/20 text-primary font-bold';
      } else {
        el.className = 'px-3 py-1 rounded-full glass-card text-on-surface-variant';
      }
    }
  });
  renderTasks();
}

function renderTasks() {
  const listEl = document.getElementById('tasks-list');
  const counterEl = document.getElementById('tasks-counter');
  if (!listEl) return;

  let filtered = tasksList;
  if (activeTaskFilter === 'active') filtered = tasksList.filter(t => !t.completed);
  if (activeTaskFilter === 'completed') filtered = tasksList.filter(t => t.completed);

  const completedCount = tasksList.filter(t => t.completed).length;
  if (counterEl) counterEl.textContent = `${completedCount}/${tasksList.length}`;

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="text-center py-8 text-xs text-on-surface-variant/40">No hay tareas pendientes</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(task => `
    <div class="flex items-center justify-between p-3 rounded-xl glass-card border border-outline-variant/20 hover:border-primary/30 transition-all group">
      <label class="flex items-center gap-3 cursor-pointer flex-1 mr-2">
        <input type="checkbox" ${task.completed ? 'checked' : ''} onchange="toggleTask('${task.id}')" class="hidden"/>
        <div class="w-5 h-5 rounded-full border-2 border-primary/50 flex items-center justify-center ${task.completed ? 'bg-primary/20 border-primary' : ''} transition-all">
          <span class="material-symbols-outlined text-xs text-primary ${task.completed ? 'opacity-100' : 'opacity-0'} transition-opacity">check</span>
        </div>
        <span class="text-xs font-body-md ${task.completed ? 'line-through text-on-surface-variant/40' : 'text-on-surface'} transition-colors">${escapeHtml(task.text)}</span>
      </label>
      <button onclick="deleteTask('${task.id}')" class="text-on-surface-variant/40 hover:text-error opacity-0 group-hover:opacity-100 transition-opacity p-1">
        <span class="material-symbols-outlined text-base">delete</span>
      </button>
    </div>
  `).join('');
}



// ==========================================
// 10. HSL COLOR WHEEL & PALETTE SYNC
// ==========================================
function initColorPicker() {
  const savedLed = localStorage.getItem('focuslab_ledcolor') || localStorage.getItem('focuslab_hue') || 190;
  setLedColor(savedLed);

  const savedBg = localStorage.getItem('focuslab_bgcolor') || '#0a0f1e';
  setBackgroundColor(savedBg);

  const paletteBtn = document.getElementById('palette-btn');
  const container = document.getElementById('color-picker-container');
  const wheel = document.getElementById('hue-wheel');

  if (paletteBtn && container) {
    paletteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      container.classList.toggle('invisible');
      container.classList.toggle('opacity-0');
      container.classList.toggle('scale-95');
    });
  }

  if (wheel) {
    let isDragging = false;

    const handleWheelMove = (e) => {
      if (!isDragging) return;
      const rect = wheel.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const clientX = e.clientX || (e.touches && e.touches[0].clientX);
      const clientY = e.clientY || (e.touches && e.touches[0].clientY);

      const dx = clientX - centerX;
      const dy = clientY - centerY;

      let angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
      if (angle < 0) angle += 360;
      if (angle >= 360) angle %= 360;

      setHue(angle);
    };

    wheel.addEventListener('mousedown', (e) => { isDragging = true; handleWheelMove(e); });
    window.addEventListener('mousemove', handleWheelMove);
    window.addEventListener('mouseup', () => isDragging = false);

    wheel.addEventListener('touchstart', (e) => { isDragging = true; handleWheelMove(e); });
    window.addEventListener('touchmove', handleWheelMove);
    window.addEventListener('touchend', () => isDragging = false);
  }
}

function showColorTab(tabName) {
  const sectionLed = document.getElementById('color-section-led');
  const sectionBg = document.getElementById('color-section-bg');
  const tabLed = document.getElementById('color-tab-led');
  const tabBg = document.getElementById('color-tab-bg');

  if (!sectionLed || !sectionBg) return;

  if (tabName === 'led') {
    sectionLed.classList.remove('hidden');
    sectionBg.classList.add('hidden');
    tabLed.className = 'flex-1 pb-2 text-center border-b-2 border-primary text-primary font-bold transition-all';
    tabBg.className = 'flex-1 pb-2 text-center text-on-surface-variant hover:text-primary transition-all';
  } else {
    sectionBg.classList.remove('hidden');
    sectionLed.classList.add('hidden');
    tabBg.className = 'flex-1 pb-2 text-center border-b-2 border-primary text-primary font-bold transition-all';
    tabLed.className = 'flex-1 pb-2 text-center text-on-surface-variant hover:text-primary transition-all';
  }
}

function isColorLight(hexColor) {
  if (!hexColor || typeof hexColor !== 'string') return false;
  let hex = hexColor.replace('#', '');
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  if (hex.length !== 6) return false;
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 130;
}

function setBackgroundColor(colorHex) {
  document.body.style.backgroundColor = colorHex;
  document.documentElement.style.setProperty('--bg-color', colorHex);

  if (isColorLight(colorHex)) {
    document.documentElement.classList.add('light-theme');
    document.documentElement.classList.remove('dark');
  } else {
    document.documentElement.classList.remove('light-theme');
    document.documentElement.classList.add('dark');
  }

  const preview = document.getElementById('bg-color-preview');
  if (preview) preview.style.backgroundColor = colorHex;

  const picker = document.getElementById('bg-color-picker');
  if (picker) picker.value = colorHex;

  localStorage.setItem('focuslab_bgcolor', colorHex);
}

function setLedColor(colorStr) {
  let primaryColor = colorStr;
  let hue = 190;

  if (typeof colorStr === 'number' || (!isNaN(colorStr) && typeof colorStr !== 'boolean')) {
    hue = Math.round(Number(colorStr));
    primaryColor = `hsl(${hue}, 80%, 65%)`;
  } else if (typeof colorStr === 'string' && colorStr.startsWith('#')) {
    primaryColor = colorStr;
    hue = getHueFromHex(colorStr);
  }

  document.documentElement.style.setProperty('--accent-hue', hue);
  document.documentElement.style.setProperty('--primary-color', primaryColor);

  const preview = document.getElementById('color-preview');
  if (preview) preview.style.backgroundColor = primaryColor;

  const ledPicker = document.getElementById('led-color-picker');
  if (ledPicker && typeof colorStr === 'string' && colorStr.startsWith('#')) {
    ledPicker.value = colorStr;
  }

  // Position Handle (0 deg is top / 12 o'clock)
  const handle = document.getElementById('hue-handle');
  if (handle) {
    const rad = (hue - 90) * (Math.PI / 180);
    const radius = 58;
    const x = 80 + radius * Math.cos(rad);
    const y = 80 + radius * Math.sin(rad);
    handle.style.left = `${x}px`;
    handle.style.top = `${y}px`;
  }

  localStorage.setItem('focuslab_ledcolor', primaryColor);
  localStorage.setItem('focuslab_hue', hue);
}

function setHue(hue) {
  setLedColor(hue);
}

function getHueFromHex(hex) {
  if (!hex || typeof hex !== 'string') return 190;
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  if (c.length !== 6) return 190;
  const r = parseInt(c.substring(0, 2), 16) / 255;
  const g = parseInt(c.substring(2, 4), 16) / 255;
  const b = parseInt(c.substring(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0;
  if (max === min) return 190;
  const d = max - min;
  switch (max) {
    case r: h = (g - b) / d + (g < b ? 6 : 0); break;
    case g: h = (b - r) / d + 2; break;
    case b: h = (r - g) / d + 4; break;
  }
  return Math.round(h * 60);
}

// ==========================================
// 11. UTILITIES & SHORTCUTS
// ==========================================
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(err => console.error(err));
  } else {
    if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }
}

function handleGlobalShortcuts(e) {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  if (e.code === 'Space') {
    e.preventDefault();
    if (isTimerRunning) {
      togglePauseTimer();
    }
  } else if (e.code === 'Escape') {
    closeMethods();
    closeCustomizer();
    const sidebar = document.getElementById('sidebar');
    if (sidebar && !sidebar.classList.contains('translate-x-full')) {
      toggleSidebar();
    }
  } else if (e.code === 'KeyF') {
    toggleFullscreen();
  }
}

function showToast(msg) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'px-4 py-3 rounded-2xl glass-card border border-primary/40 text-primary font-label-sm text-xs shadow-xl animate-fade-in flex items-center gap-2 pointer-events-auto';
  toast.innerHTML = `<span class="material-symbols-outlined text-base">info</span><span>${escapeHtml(msg)}</span>`;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, match => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[match]));
}
