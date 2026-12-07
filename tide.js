const station = '8447636';
const endpoint = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter';
const minute = 60_000;
const refreshInterval = 6 * minute;
const day = 24 * 60 * minute;
const localTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
});

function points(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(row => typeof row?.t === 'string' && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(row.t) &&
      typeof row.v === 'string' && row.v.trim() !== '' && Number.isFinite(Number(row.v)) &&
      (!row.f || row.f.split(',')[3] !== '1'))
    .map(row => ({time: Date.parse(row.t.replace(' ', 'T') + ':00Z'), feet: Number(row.v), type: row.type}))
    .filter(row => Number.isFinite(row.time))
    .sort((a, b) => a.time - b.time);
}

export function tideAt(now, observations, predictions) {
  const latest = observations.findLast(point => point.time <= now);
  const previous = latest && observations.findLast(point => point.time <= latest.time - 18 * minute);
  const next = predictions.find(point => point.time > now);
  if (latest && now - latest.time <= 24 * minute) {
    const change = previous && latest.time - previous.time <= 36 * minute ? latest.feet - previous.feet : null;
    const trend = change === null ? '' : change > .07 ? 'Rising' : change < -.07 ? 'Falling' : 'Steady';
    return {...latest, trend, next, source: 'Observed'};
  }
  const before = predictions.findLast(point => point.time <= now);
  if (!before || !next || next.time - before.time > 9 * 60 * minute) return null;
  const fraction = (now - before.time) / (next.time - before.time);
  const eased = (1 - Math.cos(Math.PI * fraction)) / 2;
  return {
    feet: before.feet + (next.feet - before.feet) * eased,
    trend: next.type === 'H' ? 'Rising' : 'Falling',
    next,
    source: 'Predicted'
  };
}

async function request(parameters, field) {
  const query = new URLSearchParams({
    application: 'NBShipSupply', station, datum: 'MLLW', time_zone: 'gmt',
    units: 'english', format: 'json', ...parameters
  });
  const response = await fetch(endpoint + '?' + query, {signal: AbortSignal.timeout(8000)});
  if (!response.ok) throw new Error('Tide request failed');
  const data = await response.json();
  const series = points(data[field]);
  if (!series.length) throw new Error('Tide data unavailable');
  return series;
}

const sessionKey = 'nbss-harbor-waterline-v1';
const progress = (from, to, start, duration, now) =>
  duration && now < start + duration
    ? from + (to - from) * Math.max(0, (now - start) / duration)
    : to;

function readSession(now) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
    if (saved && now >= saved.lastRequest && now - saved.lastRequest < day) return saved;
  } catch {
    // A browser may disable storage. Live data still works without it.
  }
  return null;
}

export function mountHarborTide() {
  const background = document.querySelector('[data-tide-background]');
  const readouts = [...document.querySelectorAll('[data-tide-readout]')];
  if (!background || !readouts.length) return;

  function display(level, detail, next) {
    for (const readout of readouts) {
      const compact = readout.classList.contains('footer-tide');
      readout.querySelector('[data-tide-level]').textContent = compact && level ? ' · ' + level : level;
      readout.querySelector('[data-tide-detail]').textContent = detail;
      readout.querySelector('[data-tide-next]').textContent = next;
    }
  }
  const saved = readSession(Date.now());
  let observations = saved?.observations || [];
  let predictions = saved?.predictions || [];
  let pending = false;
  let lastRequest = saved?.lastRequest || 0;
  let lastPrediction = saved?.lastPrediction || 0;
  let waterline = saved?.waterline || null;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let animationPaused = motion.matches;
  const motionButton = document.querySelector('[data-tide-motion]');

  function applyMotion() {
    background.classList.toggle('tide-motion-paused', animationPaused);
    motionButton.textContent = animationPaused ? 'Play waves' : 'Pause waves';
  }

  motionButton.hidden = false;
  motionButton.addEventListener('click', () => {
    animationPaused = !animationPaused;
    applyMotion();
  });
  applyMotion();

  function saveSession() {
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify({
        observations, predictions, lastRequest, lastPrediction, waterline
      }));
    } catch {
      // In-memory readings can still drive the current page.
    }
  }

  function setWaterline(target, now, glide) {
    const ready = background.hasAttribute('data-tide-ready');
    if (waterline?.to !== target) {
      const from = waterline && !motion.matches
        ? progress(waterline.from, waterline.to, waterline.start, waterline.duration, now)
        : target;
      waterline = {from, to: target, start: now, duration: from === target ? 0 : glide};
      saveSession();
    } else if (ready) {
      return;
    }

    const {from, to, start, duration} = waterline;
    const remaining = !motion.matches ? Math.max(0, start + duration - now) : 0;
    if (!ready && remaining) {
      background.style.setProperty('--tide-glide', '0ms');
      background.style.setProperty('--water-coverage', `${progress(from, to, start, duration, now)}%`);
      // Commit the inherited height before resuming the remaining segment.
      background.querySelector('.tide-water').getBoundingClientRect();
    }
    background.style.setProperty('--tide-glide', `${remaining}ms`);
    background.style.setProperty('--water-coverage', `${to}%`);
    background.setAttribute('data-tide-ready', '');
  }

  function render() {
    const now = Date.now();
    const tide = tideAt(Math.floor(now / minute) * minute, observations, predictions);
    if (!tide) {
      background.removeAttribute('data-tide-ready');
      waterline = null;
      display('', 'Check NOAA for the latest harbor conditions.', '');
      return;
    }
    const height = `${tide.feet.toFixed(1)} ft`;
    const scale = Math.min(1, Math.max(0, (tide.feet + .5) / 5));
    const glide = tide.source === 'Observed' ? refreshInterval : minute;
    setWaterline(Number((11 + scale * 51).toFixed(2)), now, glide);
    display(
      [tide.source === 'Predicted' ? 'Est. ' + height : height, tide.trend.toLowerCase()].filter(Boolean).join(' '),
      tide.source === 'Observed' ? `Observed at ${localTime.format(tide.time)} · MLLW` : 'Estimated from NOAA predictions · MLLW',
      tide.next ? `Next predicted ${tide.next.type === 'H' ? 'high' : 'low'} · ${localTime.format(tide.next.time)}` : ''
    );
  }

  async function refresh() {
    const now = Date.now();
    if (pending || document.hidden || now - lastRequest < refreshInterval) return;
    pending = true;
    lastRequest = now;
    const date = time => new Date(time).toISOString().slice(0, 10).replaceAll('-', '');
    const updateObservations = request({product: 'water_level', range: '3'}, 'data')
      .then(rows => { observations = rows; });
    const updatePredictions = now - lastPrediction > 12 * 60 * minute
      ? request({
        product: 'predictions', interval: 'hilo',
        begin_date: date(now - day), end_date: date(now + 2 * day)
      }, 'predictions').then(rows => {
        predictions = rows.filter(row => row.type === 'H' || row.type === 'L');
        lastPrediction = now;
      })
      : Promise.resolve();
    await Promise.allSettled([updateObservations, updatePredictions]);
    pending = false;
    render();
    saveSession();
  }

  window.setInterval(() => {
    if (!document.hidden) render();
    refresh();
  }, minute);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      render();
      refresh();
    }
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    const latest = readSession(Date.now());
    if (latest && latest.lastRequest >= lastRequest) {
      ({observations, predictions, lastRequest, lastPrediction, waterline} = latest);
      background.removeAttribute('data-tide-ready');
    }
    render();
    refresh();
  });
  render();
  refresh();
}
