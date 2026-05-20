/**
 * app.js — Roda Motos
 * Prioridad: rendimiento, accesibilidad, experiencia fluida.
 * Sin dependencias externas.
 */

"use strict";

/* ─────────────────────────────────────────────
   1. REGISTRO DE SERVICE WORKER (caché offline)
───────────────────────────────────────────── */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .catch(() => {}); // Silencioso si no existe sw.js todavía
  });
}

/* ─────────────────────────────────────────────
   2. LAZY LOADING DE IMÁGENES
   (Usa IntersectionObserver nativo; sin librerías)
───────────────────────────────────────────── */
function initLazyImages() {
  // Añade data-src en runtime para imágenes que aún no lo tienen
  document.querySelectorAll("img:not([data-src])").forEach((img) => {
    if (img.src && !img.dataset.src) {
      img.dataset.src = img.src;
      img.removeAttribute("src");
      img.setAttribute("loading", "lazy");
    }
  });

  if (!("IntersectionObserver" in window)) {
    // Fallback: carga todas de inmediato
    document.querySelectorAll("img[data-src]").forEach((img) => {
      img.src = img.dataset.src;
    });
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const img = entry.target;
        img.src = img.dataset.src;
        img.addEventListener("load", () => img.classList.add("img-loaded"), {
          once: true,
        });
        obs.unobserve(img);
      });
    },
    { rootMargin: "200px 0px" } // Empieza a cargar 200 px antes de ser visible
  );

  document.querySelectorAll("img[data-src]").forEach((img) => observer.observe(img));
}

/* ─────────────────────────────────────────────
   3. PRECARGA DE PÁGINAS ENLAZADAS
   (Prefetch al pasar el cursor sobre un <a>)
───────────────────────────────────────────── */
function initPrefetch() {
  const prefetched = new Set();

  function prefetch(url) {
    if (prefetched.has(url)) return;
    prefetched.add(url);
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.href = url;
    document.head.appendChild(link);
  }

  document.addEventListener("mouseover", (e) => {
    const a = e.target.closest("a[href]");
    if (!a) return;
    const href = a.getAttribute("href");
    // Solo páginas internas relativas
    if (href && !href.startsWith("http") && !href.startsWith("#")) {
      prefetch(href);
    }
  });
}

/* ─────────────────────────────────────────────
   4. CACHÉ DE POSICIÓN DE SCROLL
   Restaura la posición al volver con el botón "Atrás"
───────────────────────────────────────────── */
function initScrollCache() {
  const key = "scroll_" + location.pathname;

  // Restaurar posición guardada
  const saved = sessionStorage.getItem(key);
  if (saved !== null) {
    window.scrollTo({ top: parseInt(saved, 10), behavior: "instant" });
  }

  // Guardar posición al salir
  window.addEventListener("pagehide", () => {
    sessionStorage.setItem(key, String(window.scrollY));
  });
}

/* ─────────────────────────────────────────────
   5. DEBOUNCE — Utilidad reutilizable
───────────────────────────────────────────── */
function debounce(fn, delay = 150) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/* ─────────────────────────────────────────────
   6. ANIMACIONES DE ENTRADA CON IntersectionObserver
   CSS mínimo añadido por JS (no depende de estilos externos)
───────────────────────────────────────────── */
function initRevealAnimations() {
  // Inyectar CSS de reveal una sola vez
  const style = document.createElement("style");
  style.textContent = `
    .reveal { opacity: 0; transform: translateY(18px); transition: opacity .35s ease, transform .35s ease; }
    .reveal.visible { opacity: 1; transform: none; }
    img.img-loaded { animation: imgFade .3s ease; }
    @keyframes imgFade { from { opacity: 0 } to { opacity: 1 } }
  `;
  document.head.appendChild(style);

  const targets = document.querySelectorAll("section, .producto, .marcas span, .ventajas li");
  targets.forEach((el) => el.classList.add("reveal"));

  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("visible"));
    return;
  }

  const revealObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          revealObs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );

  targets.forEach((el) => revealObs.observe(el));
}

/* ─────────────────────────────────────────────
   7. NAV ACTIVO — Marca el enlace de la página actual
───────────────────────────────────────────── */
function initActiveNav() {
  const current = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll("nav ul a").forEach((a) => {
    const href = a.getAttribute("href").split("/").pop();
    if (href === current) {
      a.style.backgroundColor = "#cc0000";
      a.setAttribute("aria-current", "page");
    }
  });
}

/* ─────────────────────────────────────────────
   8. FEEDBACK VISUAL EN BOTONES (evita doble clic)
───────────────────────────────────────────── */
function initButtonFeedback() {
  document.querySelectorAll("a.producto a, .btn-regresar, .facebook-btn").forEach((btn) => {
    btn.addEventListener("click", function handleClick() {
      this.style.opacity = "0.7";
      this.style.pointerEvents = "none";
      setTimeout(() => {
        this.style.opacity = "";
        this.style.pointerEvents = "";
      }, 800);
    });
  });
}

/* ─────────────────────────────────────────────
   9. RENDIMIENTO: elimina event listeners pasivos pesados
   Marca scroll/touch como pasivos para no bloquear el hilo principal
───────────────────────────────────────────── */
function patchPassiveListeners() {
  const orig = EventTarget.prototype.addEventListener;
  const passiveEvents = new Set(["scroll", "touchstart", "touchmove", "wheel"]);
  EventTarget.prototype.addEventListener = function (type, fn, opts) {
    if (passiveEvents.has(type) && (opts === undefined || opts === false)) {
      opts = { passive: true };
    }
    orig.call(this, type, fn, opts);
  };
}

/* ─────────────────────────────────────────────
   10. NAVBAR: ocultar al bajar, mostrar al subir
    (mejora espacio en pantallas pequeñas)
───────────────────────────────────────────── */
function initStickyNav() {
  const nav = document.querySelector("nav");
  if (!nav) return;
  let lastY = 0;

  window.addEventListener(
    "scroll",
    debounce(() => {
      const y = window.scrollY;
      if (y > lastY && y > 80) {
        nav.style.transform = "translateY(-100%)";
        nav.style.transition = "transform .25s ease";
      } else {
        nav.style.transform = "";
      }
      lastY = y;
    }, 60),
    { passive: true }
  );
}

/* ─────────────────────────────────────────────
   INIT — Ejecutar todo al cargar el DOM
───────────────────────────────────────────── */
function init() {
  patchPassiveListeners();   // Primero, antes de que se añadan listeners
  initActiveNav();
  initLazyImages();
  initPrefetch();
  initScrollCache();
  initRevealAnimations();
  initButtonFeedback();
  initStickyNav();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init(); // DOM ya listo (script cargado con defer)
}
