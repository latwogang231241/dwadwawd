(() => {
  "use strict";

  if (!("serviceWorker" in navigator) || location.protocol !== "https:") return;

  const manifestLink = document.querySelector('link[rel="manifest"]');
  const appBase = manifestLink
    ? new URL(".", manifestLink.href)
    : new URL("./", location.href);
  const workerUrl = new URL("sw.js", appBase);
  const deploymentsApi =
    "https://api.github.com/repos/latwogang231241/dwadwawd/deployments?environment=github-pages&per_page=1";
  const installedBuildKey = "obywatel-pwa-installed-build-v1";
  const dismissedBuildKey = "obywatel-pwa-dismissed-build-v1";
  const checkInterval = 30 * 60 * 1000;

  let registration;
  let latestBuild;
  let pendingBuild;
  let banner;
  let updateButton;
  let isApplying = false;
  let reloadStarted = false;

  const serviceWorkerContainer = navigator.serviceWorker;
  const nativeRegister = serviceWorkerContainer.register.bind(
    serviceWorkerContainer
  );

  try {
    serviceWorkerContainer.register = (scriptUrl, options) => {
      let requestedUrl;
      try {
        requestedUrl = new URL(scriptUrl, document.baseURI);
      } catch {
        return nativeRegister(scriptUrl, options);
      }

      if (
        requestedUrl.origin === location.origin &&
        requestedUrl.pathname === "/sw.js"
      ) {
        return nativeRegister(workerUrl.href, options);
      }

      return nativeRegister(scriptUrl, options);
    };
  } catch (error) {
    console.error("[PWA updater] Could not normalize the service worker URL:", error);
  }

  function isPagesApp() {
    return (
      location.hostname === "latwogang231241.github.io" &&
      location.pathname.startsWith("/dwadwawd/")
    );
  }

  function getStoredBuild() {
    try {
      return localStorage.getItem(installedBuildKey);
    } catch (error) {
      console.error("[PWA updater] Could not read the installed version:", error);
      return null;
    }
  }

  function saveInstalledBuild(build) {
    if (!build) return;
    try {
      localStorage.setItem(installedBuildKey, build);
    } catch (error) {
      console.error("[PWA updater] Could not save the installed version:", error);
    }
  }

  function createBanner() {
    if (banner) return;

    banner = document.createElement("section");
    banner.className = "pwa-update-banner";
    banner.setAttribute("role", "status");

    const message = document.createElement("div");
    message.className = "pwa-update-banner__message";

    const title = document.createElement("strong");
    title.className = "pwa-update-banner__title";
    title.textContent = "Dostępna jest aktualizacja";

    const description = document.createElement("span");
    description.className = "pwa-update-banner__description";
    description.textContent = "Pobierz najnowszą wersję aplikacji.";

    message.append(title, description);

    const actions = document.createElement("div");
    actions.className = "pwa-update-banner__actions";

    const laterButton = document.createElement("button");
    laterButton.className = "pwa-update-banner__later";
    laterButton.type = "button";
    laterButton.textContent = "Później";
    laterButton.addEventListener("click", () => {
      if (latestBuild) {
        try {
          sessionStorage.setItem(dismissedBuildKey, latestBuild);
        } catch (error) {
          console.error("[PWA updater] Could not save the dismissed version:", error);
        }
      }
      banner.hidden = true;
    });

    updateButton = document.createElement("button");
    updateButton.className = "pwa-update-banner__install";
    updateButton.type = "button";
    updateButton.textContent = "Aktualizuj";
    updateButton.addEventListener("click", applyUpdate);

    actions.append(laterButton, updateButton);
    banner.append(message, actions);
    document.body.appendChild(banner);
  }

  function showUpdate() {
    if (!isPagesApp()) return;

    let dismissedBuild = null;
    try {
      dismissedBuild = sessionStorage.getItem(dismissedBuildKey);
    } catch (error) {
      console.error("[PWA updater] Could not read the dismissed version:", error);
    }

    if (latestBuild && dismissedBuild === latestBuild) return;

    createBanner();
    banner.hidden = false;
  }

  function updateAvailability() {
    if (!registration) return;

    const installedBuild = getStoredBuild();
    if (
      registration.waiting ||
      (latestBuild && installedBuild && latestBuild !== installedBuild)
    ) {
      showUpdate();
    }
  }

  async function getLatestBuild() {
    const response = await fetch(deploymentsApi, {
      cache: "no-store",
      headers: { Accept: "application/vnd.github+json" },
    });

    if (!response.ok) {
      throw new Error(`GitHub deployments API returned HTTP ${response.status}`);
    }

    const deployments = await response.json();
    const deployment = deployments[0];
    if (
      !deployment ||
      deployment.environment !== "github-pages" ||
      !/^[a-f0-9]{40}$/i.test(deployment.sha || "")
    ) {
      return null;
    }

    const statusResponse = await fetch(
      `https://api.github.com/repos/latwogang231241/dwadwawd/deployments/${deployment.id}/statuses`,
      {
        cache: "no-store",
        headers: { Accept: "application/vnd.github+json" },
      }
    );

    if (!statusResponse.ok) {
      throw new Error(
        `GitHub deployment status API returned HTTP ${statusResponse.status}`
      );
    }

    const statuses = await statusResponse.json();
    if (!statuses[0] || statuses[0].state !== "success") return null;

    return deployment.sha;
  }

  async function checkForUpdate() {
    if (!isPagesApp() || document.visibilityState === "hidden") return;

    try {
      const build = await getLatestBuild();
      if (!build) return;

      latestBuild = build;
      if (!getStoredBuild()) saveInstalledBuild(build);
      updateAvailability();

      if (registration) {
        await registration.update();
        updateAvailability();
      }
    } catch (error) {
      console.error("[PWA updater] Could not check for updates:", error);
    }
  }

  function reloadToBuild(build) {
    if (reloadStarted) return;
    reloadStarted = true;
    saveInstalledBuild(build);

    const url = new URL(location.href);
    if (build) url.searchParams.set("_app_update", build.slice(0, 12));
    location.replace(url.href);
  }

  function onControllerChange() {
    if (pendingBuild === undefined) return;
    saveInstalledBuild(pendingBuild);
    pendingBuild = undefined;
    if (reloadStarted) return;
    reloadStarted = true;
    location.reload();
  }

  function refreshActiveWorker(worker) {
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      const timeout = window.setTimeout(() => {
        channel.port1.close();
        reject(new Error("Timed out while preparing the update."));
      }, 15000);

      channel.port1.onmessage = (event) => {
        window.clearTimeout(timeout);
        channel.port1.close();
        if (event.data && event.data.type === "CONTENT_REFRESHED") {
          resolve();
        } else {
          reject(new Error("The service worker could not refresh the app files."));
        }
      };

      worker.postMessage({ type: "REFRESH_CONTENT" }, [channel.port2]);
    });
  }

  function waitForInstallation(worker) {
    if (worker.state !== "installing") return Promise.resolve();

    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        worker.removeEventListener("statechange", onStateChange);
        reject(new Error("Timed out while downloading the update."));
      }, 30000);

      const onStateChange = () => {
        if (worker.state === "installing") return;
        window.clearTimeout(timeout);
        worker.removeEventListener("statechange", onStateChange);
        resolve();
      };

      worker.addEventListener("statechange", onStateChange);
    });
  }

  async function applyUpdate() {
    if (isApplying) return;
    isApplying = true;
    updateButton.disabled = true;
    updateButton.textContent = "Pobieranie…";

    try {
      pendingBuild = latestBuild || getStoredBuild() || "";
      await registration.update();
      if (registration.installing) {
        await waitForInstallation(registration.installing);
      }

      if (registration.waiting) {
        registration.waiting.postMessage({ type: "SKIP_WAITING" });
        return;
      }

      const worker =
        navigator.serviceWorker.controller || registration.active;
      if (worker) await refreshActiveWorker(worker);
      reloadToBuild(latestBuild);
    } catch (error) {
      console.error("[PWA updater] Could not apply the update:", error);
      isApplying = false;
      updateButton.disabled = false;
      updateButton.textContent = "Spróbuj ponownie";
    }
  }

  async function initialize() {
    if (location.protocol !== "https:") return;

    try {
      registration = await nativeRegister(workerUrl.href, {
        updateViaCache: "none",
      });

      registration.addEventListener("updatefound", () => {
        const installingWorker = registration.installing;
        if (!installingWorker) return;
        installingWorker.addEventListener("statechange", updateAvailability);
      });

      serviceWorkerContainer.addEventListener(
        "controllerchange",
        onControllerChange
      );

      if (isPagesApp()) {
        await checkForUpdate();
        window.setInterval(checkForUpdate, checkInterval);
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") checkForUpdate();
        });
      }
    } catch (error) {
      console.error("[PWA updater] Could not register the service worker:", error);
    }
  }

  initialize();
})();
