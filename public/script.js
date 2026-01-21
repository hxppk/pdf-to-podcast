// DOM 元素
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const uploadSection = document.getElementById('upload-section');
const statusSection = document.getElementById('status-section');
const errorSection = document.getElementById('error-section');
const podcastsSection = document.getElementById('podcasts-section');
const podcastsList = document.getElementById('podcasts-list');
const processingFile = document.getElementById('processing-file');
const progress = document.getElementById('progress');
const statusText = document.getElementById('status-text');
const etaText = document.getElementById('eta-text');
const errorMessage = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');

// 播放器元素
const player = document.getElementById('player');
const audio = document.getElementById('audio');
const playBtn = document.getElementById('play-btn');
const playIcon = playBtn.querySelector('.play-icon');
const pauseIcon = playBtn.querySelector('.pause-icon');
const seekBar = document.getElementById('seek-bar');
const currentTimeEl = document.getElementById('current-time');
const durationEl = document.getElementById('duration');
const volumeBar = document.getElementById('volume-bar');
const speedSelect = document.getElementById('speed-select');
const downloadBtn = document.getElementById('download-btn');
const playerTitle = document.getElementById('player-title');

// 状态
let currentTaskId = null;
let pollInterval = null;
let currentPodcastId = null;

// ========== 上传功能 ==========

dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('dragover');
});
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});

fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  if (file) handleFile(file);
});

retryBtn.addEventListener('click', () => {
  errorSection.classList.add('hidden');
  uploadSection.classList.remove('hidden');
});

async function handleFile(file) {
  if (file.type !== 'application/pdf') {
    showError('只支持 PDF 文件');
    return;
  }

  const formData = new FormData();
  formData.append('file', file);

  try {
    uploadSection.classList.add('hidden');
    errorSection.classList.add('hidden');
    statusSection.classList.remove('hidden');
    processingFile.textContent = file.name;
    progress.style.width = '5%';
    statusText.textContent = '上传中...';
    etaText.textContent = '';

    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });

    const data = await response.json();

    if (!response.ok) {
      showError(data.error || '上传失败');
      return;
    }

    currentTaskId = data.taskId;
    startPolling();

  } catch (error) {
    showError('网络错误，请重试');
  }
}

function startPolling() {
  if (pollInterval) clearInterval(pollInterval);
  pollInterval = setInterval(pollStatus, 2000);
  pollStatus();
}

async function pollStatus() {
  if (!currentTaskId) return;

  try {
    const response = await fetch(`/api/status/${currentTaskId}`);
    const data = await response.json();

    if (!response.ok) {
      stopPolling();
      showError(data.error || '查询状态失败');
      return;
    }

    updateStatusUI(data);

    if (data.status === 'completed') {
      stopPolling();
      statusSection.classList.add('hidden');
      uploadSection.classList.remove('hidden');
      loadPodcasts();
      playPodcast(currentTaskId);
    } else if (data.status === 'failed') {
      stopPolling();
      showError(data.error || '处理失败');
    }

  } catch (error) {
    console.error('轮询状态失败:', error);
  }
}

function updateStatusUI(data) {
  statusText.textContent = data.statusText;

  if (data.etaSeconds > 0) {
    etaText.textContent = `预计剩余：${data.etaText}`;
  } else {
    etaText.textContent = '';
  }

  const progressMap = {
    pending: 5,
    parsing: 20,
    generating: 50,
    synthesizing: 80,
    completed: 100
  };
  progress.style.width = (progressMap[data.status] || 0) + '%';
}

function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
  currentTaskId = null;
}

function showError(message) {
  statusSection.classList.add('hidden');
  uploadSection.classList.add('hidden');
  errorSection.classList.remove('hidden');
  errorMessage.textContent = message;
}

// ========== 播客列表 ==========

async function loadPodcasts() {
  try {
    const response = await fetch('/api/podcasts');
    const data = await response.json();

    if (data.podcasts.length === 0) {
      podcastsList.innerHTML = '<p class="empty-hint">暂无播客，上传 PDF 开始生成</p>';
      return;
    }

    podcastsList.innerHTML = data.podcasts.map(podcast => `
      <div class="podcast-item ${currentPodcastId === podcast.id ? 'playing' : ''}"
           data-id="${podcast.id}">
        <div class="podcast-icon">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
        </div>
        <div class="podcast-info">
          <div class="podcast-title">${escapeHtml(podcast.title)}</div>
          <div class="podcast-meta">
            ${formatDuration(podcast.durationMs)} · ${formatDate(podcast.generatedAt)}
          </div>
        </div>
        <div class="podcast-actions">
          <button class="delete-btn" data-id="${podcast.id}" title="删除">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            </svg>
          </button>
        </div>
      </div>
    `).join('');

    // 绑定事件
    document.querySelectorAll('.podcast-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (!e.target.closest('.delete-btn')) {
          playPodcast(item.dataset.id);
        }
      });
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (confirm('确定要删除这个播客吗？')) {
          await deletePodcast(btn.dataset.id);
        }
      });
    });

  } catch (error) {
    console.error('加载播客列表失败:', error);
  }
}

async function deletePodcast(id) {
  try {
    await fetch(`/api/podcast/${id}`, { method: 'DELETE' });
    if (currentPodcastId === id) {
      audio.pause();
      player.classList.add('hidden');
      currentPodcastId = null;
    }
    loadPodcasts();
  } catch (error) {
    console.error('删除播客失败:', error);
  }
}

// ========== 播放器 ==========

function playPodcast(id) {
  currentPodcastId = id;
  audio.src = `/audio/${id}`;
  downloadBtn.href = `/audio/${id}`;
  player.classList.remove('hidden');

  // 更新列表样式
  document.querySelectorAll('.podcast-item').forEach(item => {
    item.classList.toggle('playing', item.dataset.id === id);
  });

  // 获取播客信息
  fetch(`/api/podcast/${id}`)
    .then(res => res.json())
    .then(data => {
      if (data.podcast) {
        playerTitle.textContent = data.podcast.title;
        downloadBtn.download = `${data.podcast.sourceFileName.replace('.pdf', '')}.mp3`;
      }
    });

  // 恢复播放进度
  const savedTime = localStorage.getItem(`podcast-time-${id}`);
  if (savedTime) {
    audio.currentTime = parseFloat(savedTime);
  }

  audio.play();
}

playBtn.addEventListener('click', () => {
  if (audio.paused) {
    audio.play();
  } else {
    audio.pause();
  }
});

audio.addEventListener('play', () => {
  playIcon.classList.add('hidden');
  pauseIcon.classList.remove('hidden');
});

audio.addEventListener('pause', () => {
  playIcon.classList.remove('hidden');
  pauseIcon.classList.add('hidden');
});

audio.addEventListener('timeupdate', () => {
  const percent = (audio.currentTime / audio.duration) * 100;
  seekBar.value = percent || 0;
  currentTimeEl.textContent = formatTime(audio.currentTime);

  // 保存播放进度
  if (currentPodcastId) {
    localStorage.setItem(`podcast-time-${currentPodcastId}`, audio.currentTime);
  }
});

audio.addEventListener('loadedmetadata', () => {
  durationEl.textContent = formatTime(audio.duration);
});

seekBar.addEventListener('input', () => {
  const time = (seekBar.value / 100) * audio.duration;
  audio.currentTime = time;
});

volumeBar.addEventListener('input', () => {
  audio.volume = volumeBar.value / 100;
});

speedSelect.addEventListener('change', () => {
  audio.playbackRate = parseFloat(speedSelect.value);
});

// 键盘快捷键
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  switch (e.code) {
    case 'Space':
      e.preventDefault();
      if (!audio.paused || audio.src) {
        if (audio.paused) audio.play();
        else audio.pause();
      }
      break;
    case 'ArrowLeft':
      audio.currentTime = Math.max(0, audio.currentTime - 10);
      break;
    case 'ArrowRight':
      audio.currentTime = Math.min(audio.duration, audio.currentTime + 10);
      break;
  }
});

// ========== 工具函数 ==========

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

function formatDuration(ms) {
  if (!ms) return '-';
  const min = Math.floor(ms / 60000);
  const sec = Math.floor((ms % 60000) / 1000);
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleDateString('zh-CN');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 初始化
loadPodcasts();
