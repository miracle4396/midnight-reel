(() => {
  "use strict";

  // ---- Reel timing -------------------------------------------------------
  // The reel starts on its own. Two seconds of black, then six photographs
  // held for three seconds each, a short black beat, then the finale.
  const TIMING = Object.freeze({
    intro: 2000,
    slide: 3000,
    closing: 900,
    replayReveal: 4600,
  });

  // The drips live in a layer under the letters. Their positions are relative
  // to the word, so they scale with the responsive "SB" type.
  const DRIPS = [
    { x: 14.0, w: 0.018, h: 0.31, delay: 0.74, duration: 2.7 },
    { x: 18.2, w: 0.034, h: 0.58, delay: 0.92, duration: 3.0 },
    { x: 22.4, w: 0.015, h: 0.22, delay: 0.62, duration: 2.5 },
    { x: 26.8, w: 0.028, h: 0.44, delay: 1.05, duration: 2.9 },
    { x: 31.5, w: 0.018, h: 0.27, delay: 0.78, duration: 2.6 },
    { x: 35.7, w: 0.039, h: 0.63, delay: 0.86, duration: 3.1 },
    { x: 40.5, w: 0.021, h: 0.36, delay: 0.60, duration: 2.7 },
    { x: 44.8, w: 0.031, h: 0.53, delay: 0.96, duration: 3.0 },
    { x: 49.2, w: 0.016, h: 0.25, delay: 0.70, duration: 2.6 },
    { x: 53.8, w: 0.038, h: 0.60, delay: 1.08, duration: 3.1 },
    { x: 58.2, w: 0.020, h: 0.34, delay: 0.82, duration: 2.8 },
    { x: 62.4, w: 0.029, h: 0.48, delay: 0.68, duration: 2.9 },
    { x: 67.1, w: 0.017, h: 0.26, delay: 0.99, duration: 2.5 },
    { x: 71.0, w: 0.042, h: 0.65, delay: 0.76, duration: 3.2 },
    { x: 75.6, w: 0.023, h: 0.39, delay: 1.12, duration: 2.8 },
    { x: 80.2, w: 0.032, h: 0.54, delay: 0.88, duration: 3.0 },
    { x: 84.3, w: 0.018, h: 0.29, delay: 0.58, duration: 2.5 },
    { x: 87.5, w: 0.026, h: 0.42, delay: 1.02, duration: 2.9 },
  ];

  const gallery = document.getElementById("gallery");
  const finale = document.getElementById("finale");
  const replay = document.getElementById("replay");
  const dripLayer = document.getElementById("finaleDrips");
  const screamTrack = document.getElementById("screamTrack");
  const slides = Array.from(document.querySelectorAll(".slide"));
  const slideImages = slides.map((slide) => slide.querySelector("img"));

  const timers = new Set();
  let phase = "idle"; // "idle" -> "playing" -> "finale"
  let sequenceStartedAt = 0;
  let trackSynced = false;
  let trackStartAttempt = 0;

  document.documentElement.style.setProperty("--slide-duration", `${TIMING.slide}ms`);

  // ---- Small helpers -----------------------------------------------------
  function later(callback, delay) {
    const id = window.setTimeout(() => {
      timers.delete(id);
      callback();
    }, delay);
    timers.add(id);
    return id;
  }

  function clearTimers() {
    for (const id of timers) {
      window.clearTimeout(id);
    }
    timers.clear();
  }

  // ---- Scream track ------------------------------------------------------
  function elapsedSeconds() {
    return Math.max(0, (window.performance.now() - sequenceStartedAt) / 1000);
  }

  function trackDuration() {
    if (!screamTrack) {
      return 0;
    }
    const duration = screamTrack.duration;
    return Number.isFinite(duration) && duration > 0 ? duration : 30;
  }

  function seekTrackToTimeline() {
    if (!screamTrack) {
      return false;
    }
    const duration = trackDuration();
    if (duration <= 0) {
      return false;
    }
    let elapsed = elapsedSeconds();
    if (elapsed >= duration - 1.25) {
      // If the visitor only unlocks audio during the finale, replay the final
      // slam instead of starting inside the fade-out or restarting from zero.
      const finaleCue = (TIMING.intro + slides.length * TIMING.slide + TIMING.closing) / 1000;
      if (phase === "finale" && finaleCue < duration - 0.5) {
        elapsed = finaleCue;
      } else {
        return false;
      }
    }
    try {
      screamTrack.currentTime = Math.min(Math.max(0, elapsed), Math.max(0, duration - 0.05));
      return true;
    } catch {
      return false;
    }
  }

  // Start the scream track as close as possible to the reel's current time.
  // Browsers that refuse autoplay simply stay silent; there is no visible
  // prompt. The first tap, click, touch or key press retries from the right
  // moment. touchend/click matter for mobile Safari, which is stricter than
  // desktop Chrome about which events unlock media playback.
  function startTrackFromTimeline() {
    if (!screamTrack || screamTrack.ended) {
      return;
    }
    if (trackSynced && !screamTrack.paused) {
      return;
    }

    seekTrackToTimeline();

    const attempt = ++trackStartAttempt;
    let playResult;
    try {
      playResult = screamTrack.play();
    } catch {
      trackSynced = false;
      return;
    }

    if (!playResult || typeof playResult.then !== "function") {
      trackSynced = true;
      return;
    }

    playResult
      .then(() => {
        if (attempt !== trackStartAttempt) {
          return;
        }
        if (!trackSynced) {
          const elapsed = elapsedSeconds();
          const current = screamTrack.currentTime || 0;
          // If the file loaded late during the slideshow, jump to where the
          // reel currently is so the final scream stays aligned. During the
          // finale we deliberately start at the final scream cue, so leave it.
          if (phase !== "finale" && elapsed > 0.35 && Math.abs(current - elapsed) > 0.3) {
            seekTrackToTimeline();
          }
          trackSynced = true;
        }
      })
      .catch(() => {
        if (attempt === trackStartAttempt) {
          trackSynced = false;
        }
      });
  }

  function restartTrack() {
    if (!screamTrack) {
      return;
    }
    trackSynced = false;
    const attempt = ++trackStartAttempt;
    try {
      screamTrack.pause();
      screamTrack.currentTime = 0;
    } catch {
      // The browser may not be ready to seek yet; this is non-fatal.
    }

    let playResult;
    try {
      playResult = screamTrack.play();
    } catch {
      return;
    }

    if (playResult && typeof playResult.then === "function") {
      playResult
        .then(() => {
          if (attempt === trackStartAttempt) {
            trackSynced = true;
          }
        })
        .catch(() => {
          if (attempt === trackStartAttempt) {
            trackSynced = false;
          }
        });
    } else {
      trackSynced = true;
    }
  }

  function unlockSoundOnInteraction() {
    if (!screamTrack || screamTrack.ended) {
      return;
    }
    // Do not trust paused===false while the first play() promise is still
    // pending: Safari can leave the element in that state after refusing an
    // autoplay attempt. Retry for every gesture until playback really starts.
    if (!trackSynced || screamTrack.paused) {
      startTrackFromTimeline();
    }
  }

  // ---- Preload -----------------------------------------------------------
  function warmImages() {
    for (const image of slideImages) {
      if (image && typeof image.decode === "function") {
        image.decode().catch(() => {});
      }
    }
  }

  if (document.readyState === "complete") {
    warmImages();
  } else {
    window.addEventListener("load", warmImages, { once: true });
  }

  // ---- Finale decoration -------------------------------------------------
  function buildDrips() {
    const fragment = document.createDocumentFragment();
    for (const drip of DRIPS) {
      const element = document.createElement("i");
      element.className = "drip";
      element.style.setProperty("--x", `${drip.x}%`);
      element.style.setProperty("--w", `${drip.w}em`);
      element.style.setProperty("--h", `${drip.h}em`);
      element.style.setProperty("--delay", `${drip.delay}s`);
      element.style.setProperty("--duration", `${drip.duration}s`);
      fragment.appendChild(element);
    }
    // replaceChildren() is unavailable on old mobile browsers.
    while (dripLayer.firstChild) {
      dripLayer.removeChild(dripLayer.firstChild);
    }
    dripLayer.appendChild(fragment);
  }

  // ---- Reel state --------------------------------------------------------
  function setActiveSlide(index) {
    gallery.classList.add("has-image");
    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === index;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });
  }

  function clearSlides() {
    gallery.classList.remove("has-image");
    slides.forEach((slide) => {
      slide.classList.remove("is-active");
      slide.setAttribute("aria-hidden", "true");
    });
  }

  function prepareReel() {
    clearTimers();
    clearSlides();
    gallery.hidden = false;
    finale.hidden = true;
    finale.classList.remove("is-visible", "is-settled");
    replay.blur();
    void gallery.offsetWidth;
  }

  function queueSlides() {
    slides.forEach((_, index) => {
      later(() => {
        if (phase !== "playing") {
          return;
        }
        setActiveSlide(index);
      }, TIMING.intro + index * TIMING.slide);
    });

    later(() => {
      if (phase === "playing") {
        showFinale();
      }
    }, TIMING.intro + slides.length * TIMING.slide + TIMING.closing);
  }

  // ---- Playback ----------------------------------------------------------
  function startExperience() {
    if (phase !== "idle") {
      return;
    }
    phase = "playing";
    sequenceStartedAt = window.performance.now();
    document.body.classList.add("is-slides");
    prepareReel();
    queueSlides();
    startTrackFromTimeline();
  }

  function replayReel() {
    if (phase !== "finale") {
      return;
    }
    phase = "playing";
    sequenceStartedAt = window.performance.now();
    document.body.classList.add("is-slides");
    prepareReel();
    queueSlides();
    restartTrack();
  }

  function showFinale() {
    if (phase !== "playing") {
      return;
    }
    phase = "finale";

    clearTimers();
    document.body.classList.remove("is-slides");
    gallery.hidden = true;
    clearSlides();

    finale.classList.remove("is-visible", "is-settled");
    finale.hidden = false;
    void finale.offsetWidth;
    finale.classList.add("is-visible");

    later(() => {
      if (phase === "finale") {
        finale.classList.add("is-settled");
      }
    }, TIMING.replayReveal);
  }

  // ---- Wiring ------------------------------------------------------------
  replay.addEventListener("click", replayReel);
  buildDrips();

  // The reel always starts by itself. Audio is attempted immediately; if the
  // browser blocks autoplay, the first interaction starts it from the current
  // point in the reel, with no popup or hint shown. The extra touchend/click
  // listeners are for mobile Safari and in-app browsers that only count
  // completed taps as a media-unlocking gesture.
  window.addEventListener("pointerdown", unlockSoundOnInteraction, { capture: true, passive: true });
  window.addEventListener("touchend", unlockSoundOnInteraction, { capture: true, passive: true });
  window.addEventListener("click", unlockSoundOnInteraction, { capture: true, passive: true });
  window.addEventListener("keydown", unlockSoundOnInteraction, { capture: true });

  startExperience();
})();
