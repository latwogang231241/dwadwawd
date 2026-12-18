const visibleViewport = window.visualViewport;

// Keep the fixed tab bar attached to the visible viewport during iOS resizing.
function syncBottomNavWithViewport() {
  if (!visibleViewport || !document.querySelector(".bottom-nav")) return;

  const layoutHeight =
    document.documentElement.clientHeight || window.innerHeight;
  const visibleBottom = visibleViewport.offsetTop + visibleViewport.height;
  const bottomOffset = Math.max(0, layoutHeight - visibleBottom);
  document.documentElement.style.setProperty(
    "--bottom-nav-viewport-offset",
    `${bottomOffset}px`
  );
}

if (visibleViewport) {
  visibleViewport.addEventListener("resize", syncBottomNavWithViewport);
  visibleViewport.addEventListener("scroll", syncBottomNavWithViewport);
  window.addEventListener("resize", syncBottomNavWithViewport);
  window.addEventListener("orientationchange", syncBottomNavWithViewport);
}
window.addEventListener("pageshow", syncBottomNavWithViewport);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncBottomNavWithViewport();
});

document.addEventListener("DOMContentLoaded", () => {
  syncBottomNavWithViewport();

  // Don't clear userUnlocked - it's needed for password protection
  // Only clear navigation-specific data if needed
  // if (!document.referrer) sessionStorage.clear(); // DISABLED - was clearing userUnlocked

  if (document.querySelector(".bottom-nav")) return;

  const detailPages = [
    "dowod.html",
    "diia.html",
    "legszk.html",
    "legstu.html",
    "prawojazdy.html",
  ];
  const currentPage = window.location.pathname.split("/").pop();
  if (!detailPages.includes(currentPage)) return;

  const nav = document.createElement("nav");
  nav.className = "bottom-nav";
  nav.setAttribute("aria-label", "Nawigacja glowna");
  nav.innerHTML = `
    <div class="bottom-nav__tab bottom-nav__tab--active" role="link" tabindex="0" data-href="documents.html">
      <img src="assets/icons/if006_documents_fill.svg" alt="" />
      <span class="bottom-nav__active-text">Dokumenty</span>
    </div>
    <div class="bottom-nav__tab unfill" role="link" tabindex="0" data-href="services.html">
      <img src="assets/icons/if002_services.svg" alt="" />
      <span>Usługi</span>
    </div>
    <div class="bottom-nav__tab unfill" role="link" tabindex="0" data-href="qr.html">
      <img src="assets/icons/if004_scan.svg" alt="" />
      <span>Kod QR</span>
    </div>
    <div class="bottom-nav__tab unfill" role="link" tabindex="0" data-href="services.html">
      <img src="assets/icons/if003_search.svg" alt="" />
      <span>Szukaj</span>
    </div>
    <div class="bottom-nav__tab unfill" role="link" tabindex="0" data-href="more.html">
      <img src="assets/icons/if005_more.svg" alt="" />
      <span>Więcej</span>
    </div>
  `;

  nav.querySelectorAll("[data-href]").forEach((tab) => {
    const navigate = () => {
      window.location.href = tab.dataset.href;
    };
    tab.addEventListener("click", navigate);
    tab.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        navigate();
      }
    });
  });

  document.body.appendChild(nav);
  syncBottomNavWithViewport();
});
