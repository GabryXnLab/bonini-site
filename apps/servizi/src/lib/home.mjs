// Interazioni progressive della home: banco di prova (tab), simulatore gestionale, chat AI, comparsa allo scroll.

export function collegaHome(radice = document) {
  // 1. Banco di prova (tablist)
  radice.querySelectorAll("[data-banco]").forEach((banco) => {
    const tabs = [...banco.querySelectorAll("[role='tab']")];
    const pannelli = [...banco.querySelectorAll("[role='tabpanel']")];
    const attiva = (idx) => {
      tabs.forEach((t, i) => {
        const on = i === idx;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
      });
      pannelli.forEach((p, i) => {
        p.hidden = i !== idx;
      });
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => attiva(i));
      tab.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          const next = (i + 1) % tabs.length;
          attiva(next);
          tabs[next].focus();
        } else if (e.key === "ArrowLeft") {
          const prev = (i - 1 + tabs.length) % tabs.length;
          attiva(prev);
          tabs[prev].focus();
        }
      });
    });
  });

  // 2. Simulatore gestionale
  radice.querySelectorAll("[data-gestionale]").forEach((g) => {
    const viste = [...g.querySelectorAll("[data-vista]")];
    const bottoni = [...g.querySelectorAll("[data-settore]")];
    const simula = g.querySelector("[data-simula-btn]");
    const annuncio = g.querySelector("[data-annuncio]");
    if (!simula) return;

    const labelSimula = g.dataset.simula ?? simula.textContent;
    const labelRipristina = g.dataset.ripristina ?? labelSimula;

    const impostaRiordino = (on) => {
      g.toggleAttribute("data-riordinato", on);
      simula.setAttribute("aria-pressed", String(on));
      simula.textContent = on ? labelRipristina : labelSimula;
      if (annuncio) annuncio.textContent = on ? (g.dataset.annuncio ?? "") : "";
    };

    bottoni.forEach((b) => {
      b.addEventListener("click", () => {
        bottoni.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        viste.forEach((v) => {
          v.hidden = v.dataset.vista !== b.dataset.settore;
        });
        impostaRiordino(false);
        if (annuncio) annuncio.textContent = b.textContent ?? "";
      });
    });

    simula.addEventListener("click", () => {
      impostaRiordino(!g.hasAttribute("data-riordinato"));
    });
  });

  // 3. Chat AI a due stati
  radice.querySelectorAll("[data-chat]").forEach((c) => {
    const bottoni = [...c.querySelectorAll("[data-stato]")];
    const statoA = c.querySelector(".stato-a");
    const statoB = c.querySelector(".stato-b");
    bottoni.forEach((b) => {
      b.addEventListener("click", () => {
        bottoni.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        if (statoA) statoA.hidden = b.dataset.stato !== "a";
        if (statoB) statoB.hidden = b.dataset.stato !== "b";
      });
    });
  });

  // 4. Comparsa allo scroll (spenta con prefers-reduced-motion)
  const vivi = [...radice.querySelectorAll(".rivela")];
  const ridotto = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (ridotto || !("IntersectionObserver" in window)) {
    vivi.forEach((el) => el.setAttribute("data-visto", ""));
    return;
  }

  const obs = new IntersectionObserver(
    (voci) => {
      for (const v of voci) {
        if (v.isIntersecting) {
          v.target.setAttribute("data-visto", "");
          obs.unobserve(v.target);
        }
      }
    },
    { threshold: 0.15 },
  );
  vivi.forEach((el) => obs.observe(el));
}
