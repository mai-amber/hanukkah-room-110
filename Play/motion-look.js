(() => {
  const sensor = window.DeviceOrientationEvent;
  if (!window.isSecureContext || !sensor ||
      !(navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches)) return;

  const button = document.getElementById("motion-look");
  const note = document.getElementById("motion-note");
  const canvas = document.getElementById("unity-canvas");
  const sample = window.room110Motion = { generation: 0, heading: 0, tilt: 0 };
  const degrees = 180 / Math.PI;
  const wrap = angle => angle - 360 * Math.round(angle / 360);
  let serial = 0, lastAlpha, lastAzimuth, lastHorizontal, lastHadAlpha;
  let wanted = true, requesting = false, listening = false;
  let permitted = typeof sensor.requestPermission !== "function";
  let waitTimer, noteTimer;
  try { wanted = sessionStorage.getItem("room110-motion") !== "off"; } catch {}

  function showStatus(message) {
    clearTimeout(noteTimer);
    note.textContent = message;
    note.hidden = false;
    noteTimer = setTimeout(() => { note.hidden = true; }, 3500);
  }

  function remember(value) {
    wanted = value;
    try { sessionStorage.setItem("room110-motion", value ? "on" : "off"); } catch {}
  }

  function showState() {
    const active = sample.generation !== 0;
    button.setAttribute("aria-pressed", String(active));
    button.title = active ? "Pause motion look" : "Enable motion look";
  }

  function resetSample() {
    sample.generation = 0;
    sample.heading = 0;
    showState();
  }

  function orient(event) {
    if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
    const hasAlpha = Number.isFinite(event.alpha);
    const alpha = hasAlpha ? event.alpha : 0;
    const beta = event.beta / degrees, gamma = event.gamma / degrees;
    // The rear camera looks down the device's negative Z axis in either screen orientation.
    const east = -Math.sin(gamma), north = Math.sin(beta) * Math.cos(gamma);
    const horizontal = Math.hypot(east, north);
    const azimuth = Math.atan2(east, north) * degrees - alpha;
    if (sample.generation && hasAlpha === lastHadAlpha) {
      // Close to vertical the lens has no stable compass bearing. Use the change about gravity.
      const turn = horizontal > .22 && lastHorizontal > .22 ? azimuth - lastAzimuth : lastAlpha - alpha;
      sample.heading = wrap(sample.heading + wrap(turn));
    } else {
      sample.heading = 0;
      sample.generation = ++serial;
      clearTimeout(waitTimer);
      note.hidden = true;
      showState();
    }
    sample.tilt = Math.atan2(Math.cos(beta) * Math.cos(gamma), horizontal) * degrees;
    lastAlpha = alpha;
    lastAzimuth = azimuth;
    lastHorizontal = horizontal;
    lastHadAlpha = hasAlpha;
  }

  function syncListener() {
    const shouldListen = wanted && permitted && !document.hidden;
    if (shouldListen === listening) return;
    listening = shouldListen;
    resetSample();
    if (listening) window.addEventListener("deviceorientation", orient);
    else {
      window.removeEventListener("deviceorientation", orient);
      clearTimeout(waitTimer);
    }
  }

  async function enable() {
    if (requesting) return;
    requesting = true;
    try {
      // Safari checks user activation inside this call, before the first await.
      if (!permitted) permitted = (await sensor.requestPermission()) === "granted";
    } catch { permitted = false; }
    finally { requesting = false; }
    remember(permitted);
    syncListener();
    if (!permitted) {
      showStatus("Motion access is off. Drag to look.");
    } else if (!sample.generation) {
      clearTimeout(waitTimer);
      waitTimer = setTimeout(() => {
        if (!sample.generation && !document.hidden) showStatus("Motion unavailable. Drag to look.");
      }, 3500);
    }
  }

  button.addEventListener("click", () => {
    if (sample.generation) { remember(false); syncListener(); }
    else enable();
  });
  function firstTap(event) {
    if (event.isPrimary === false || event.button > 0) return;
    canvas.removeEventListener("pointerup", firstTap, true);
    canvas.removeEventListener("click", firstTap, true);
    if (wanted && !permitted) enable();
  }
  canvas.addEventListener("pointerup", firstTap, true);
  canvas.addEventListener("click", firstTap, true);
  document.addEventListener("visibilitychange", syncListener);
  window.addEventListener("pagehide", () => {
    window.removeEventListener("deviceorientation", orient);
    listening = false;
    clearTimeout(waitTimer);
    resetSample();
  });
  window.addEventListener("pageshow", syncListener);
  if (screen.orientation && screen.orientation.addEventListener)
    screen.orientation.addEventListener("change", resetSample);
  else window.addEventListener("orientationchange", resetSample);
  showState();
  button.hidden = false;
  syncListener();
  // Some browsers expose an existing grant before the first tap on a return visit.
  if (wanted && !permitted && navigator.permissions?.query) {
    Promise.all(["accelerometer", "gyroscope"].map(name => navigator.permissions.query({ name })))
      .then(results => {
        if (wanted && results.every(result => result.state === "granted")) {
          permitted = true;
          syncListener();
        }
      }).catch(() => {});
  }
})();
