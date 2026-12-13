const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const motionToggle = document.getElementById("motionToggle");
let paused = reducedMotion.matches;

function updateMotion() {
    document.body.classList.toggle("motion-paused", paused);
    motionToggle.setAttribute("aria-pressed", String(paused));
    motionToggle.setAttribute("aria-label", paused ? "Activar animaciones" : "Pausar animaciones");
    motionToggle.textContent = paused ? "Animación en pausa ▷" : "Pausar animación Ⅱ";
}

motionToggle.addEventListener("click", () => {
    paused = !paused;
    updateMotion();
});
reducedMotion.addEventListener("change", event => {
    paused = event.matches;
    updateMotion();
});
updateMotion();

if ("IntersectionObserver" in window) {
    document.body.classList.add("motion-enabled");
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("is-visible");
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });
    document.querySelectorAll(".reveal").forEach(section => observer.observe(section));
}
