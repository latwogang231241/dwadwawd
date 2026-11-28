(function () {
  function updateVh() {
    try {
      var h = (window.visualViewport && window.visualViewport.height) || window.innerHeight || document.documentElement.clientHeight || 0;
      if (h > 0) {
        var vh = h * 0.01;
        document.documentElement.style.setProperty("--vh", vh + "px");
      }
    } catch (_) {}
  }
  function rafFix() {
    requestAnimationFrame(function () {
      requestAnimationFrame(updateVh);
    });
  }
  document.addEventListener("DOMContentLoaded", rafFix, { once: true });
  window.addEventListener("pageshow", rafFix);
  window.addEventListener("resize", rafFix);
  window.addEventListener("orientationchange", rafFix);
  setTimeout(rafFix, 300);
})();

function showPwdError(msg) {
  try {
    var el = document.getElementById("passwordError");
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.style.display = "";
    } else {
      el.textContent = "";
      el.style.display = "none";
    }
  } catch (_) {}
}

function redirectToDashboard() {
  try {
    sessionStorage.setItem("userUnlocked", "1");
    sessionStorage.setItem("from-login", "true");
    sessionStorage.setItem("auth_validated", "true");
  } catch (e) {}
  window.location.href = "documents.html";
}

// Funkcja logowania czytająca z pliku password.txt
async function handleLoginSubmit(e) {
  if (e) e.preventDefault();
  var input = document.getElementById("passwordInput");
  var pwd = input ? input.value : "";
  
  if (!pwd) {
    showPwdError("Wpisz hasło.");
    return;
  }

  try {
    const response = await fetch('password.txt?nocache=' + new Date().getTime());
    
    if (!response.ok) {
      showPwdError("Błąd serwera: brak pliku password.txt");
      return;
    }
    
    const serverPassword = (await response.text()).trim();

    if (pwd === serverPassword) {
      // HASŁO POPRAWNE
      localStorage.setItem('userPasswordHash', 'zalogowano_przez_plik'); 
      showPwdError("");
      redirectToDashboard();
    } else {
      // HASŁO BŁĘDNE
      showPwdError("Wpisz poprawne hasło.");
    }
  } catch (err) {
    showPwdError("Błąd łączenia z serwerem.");
    console.error(err);
  }
}

function togglePasswordVisibility() {
  const input = document.getElementById("passwordInput");
  const btn = document.querySelector(".login__eye img");
  if (!input || !btn) return;
  
  if (input.type === "password") {
    input.type = "text";
    btn.src = "assets/icons/hide_password.svg";
  } else {
    input.type = "password";
    btn.src = "assets/icons/show_password.svg";
  }
}

(function () {
  function setGreeting() {
    var title = document.querySelector(".login__title");
    if (!title) return;
    title.textContent = "Dzień dobry!";
  }
  document.addEventListener("DOMContentLoaded", setGreeting);
})();

document.addEventListener("DOMContentLoaded", function () {
  var login = document.querySelector(".login");
  var showPasswordFormBtn = document.getElementById("showPasswordForm");
  var passwordPanel = document.getElementById("passwordLoginPanel");
  var biometricLoginBtn = document.getElementById("biometricLoginBtn");
  if (login && showPasswordFormBtn && passwordPanel) {
    showPasswordFormBtn.addEventListener("click", function() {
      login.classList.add("login--password-open");
      passwordPanel.hidden = false;
      if (biometricLoginBtn) biometricLoginBtn.hidden = false;
      var title = login.querySelector(".login__title");
      if (title) title.textContent = "Wpisz hasło";
    });
  }

  // Przycisk "Zaloguj się"
  var loginBtn = document.getElementById("loginBtn");
  if (loginBtn) {
    loginBtn.addEventListener("click", handleLoginSubmit);
  }
  
  // Logowanie po wciśnięciu Enter
  var passwordInput = document.getElementById("passwordInput");
  if (passwordInput) {
    passwordInput.addEventListener("keypress", function(e) {
      if (e.key === "Enter") {
        e.preventDefault();
        handleLoginSubmit(e);
      }
    });
  }

  // Obsługa kliknięcia "Nie pamiętasz hasła?"
  var forgotBtn = document.getElementById("forgotPasswordBtn");
  if (forgotBtn) {
    forgotBtn.addEventListener("click", function(e) {
      e.preventDefault(); // Zapobiega odświeżeniu/przeniesieniu
      showPwdError("Błąd połączenia z serwerem. Sprawdź połączenie internetowe i spróbuj ponownie.");
    });
  }

  if (biometricLoginBtn) {
    biometricLoginBtn.addEventListener("click", function() {
      showPwdError("");
      if (!window.BiometricAuth) {
        showPwdError("Logowanie biometryczne nie jest dostępne na tym urządzeniu.");
        return;
      }

      BiometricAuth.checkPlatformSupport()
        .then(function(isAvailable) {
          if (!isAvailable) {
            showPwdError("Logowanie biometryczne nie jest dostępne na tym urządzeniu.");
          } else if (BiometricAuth.isRegistered()) {
            return BiometricAuth.authenticate().then(function() {
              showPwdError("");
              redirectToDashboard();
            });
          }
        })
        .catch(function(error) {
          console.error("Błąd logowania biometrycznego:", error);
          showPwdError("Błąd uwierzytelniania biometrycznego.");
        });
    });
  }

});
