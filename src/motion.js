// This small script runs before the first screen can paint.
const wickMotion = (() => {
  const veil = document.getElementById("brand-veil");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let releaseTimer, lookupTimer, lookupActive = false;
  function clear() {
    clearTimeout(releaseTimer);
    clearTimeout(lookupTimer);
    lookupActive = false;
    delete veil.dataset.phase;
  }
  function pulse(phase, duration) {
    clear();
    if (reduced.matches) return;
    veil.dataset.phase = phase;
    releaseTimer = setTimeout(() => {
      if (lookupActive) veil.dataset.phase = "busy";
      else delete veil.dataset.phase;
    }, duration);
  }
  let first = true;
  try {
    first = !sessionStorage.getItem("wickcheck:intro");
    sessionStorage.setItem("wickcheck:intro", "seen");
  } catch { /* Storage is optional for local and private browsing. */ }
  pulse(first ? "intro" : "pass", first ? 800 : 250);
  addEventListener("pageshow", e => { if (e.persisted) clear(); });
  reduced.addEventListener("change", () => { if (!lookupActive) clear(); });
  return {
    pass() { pulse("pass", 250); },
    loading() {
      clearTimeout(lookupTimer);
      lookupActive = true;
      const show = () => {
        clearTimeout(releaseTimer);
        veil.dataset.phase = "busy";
      };
      if (veil.dataset.phase !== "intro") lookupTimer = setTimeout(show, 180);
    },
    finish() {
      if (!lookupActive) return;
      lookupActive = false;
      clearTimeout(lookupTimer);
      if (veil.dataset.phase === "busy") clear();
    }
  };
})();
