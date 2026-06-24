/* global chrome */

(() => {
  if (window.mpwaAutofillLoaded) {
    return;
  }

  window.mpwaAutofillLoaded = true;

  let userClearedEmail = false;
  let userClearedPassword = false;

  function isSpotifyPage() {
    return window.location.hostname === "accounts.spotify.com";
  }

  function setInputValue(input, value) {
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    ).set;

    nativeInputValueSetter.call(input, value);

    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function findEmailInput() {
    return (
      document.querySelector("#login-username") ||
      document.querySelector('input[name="username"]') ||
      document.querySelector('input[type="email"]') ||
      document.querySelector('input[type="text"]')
    );
  }

  function findPasswordInput() {
    return (
      document.querySelector("#login-password") ||
      document.querySelector('input[name="password"]') ||
      document.querySelector('input[type="password"]')
    );
  }

  function getAccounts(callback) {
    chrome.runtime.sendMessage(
      {
        type: "GET_ACCOUNTS_FOR_CURRENT_TAB"
      },
      (response) => {
        callback(response?.accounts || []);
      }
    );
  }

  function createDropdown(parent, input, type) {
    let oldDropdown = parent.querySelector(".mpwa-account-dropdown");

    if (oldDropdown) {
      oldDropdown.remove();
    }

    const dropdown = document.createElement("div");
    dropdown.className = "mpwa-account-dropdown";

    dropdown.style.display = "none";
    dropdown.style.position = "absolute";
    dropdown.style.right = "0px";
    dropdown.style.top = "65px";
    dropdown.style.width = "100%";
    dropdown.style.background = "#ffffff";
    dropdown.style.color = "#000000";
    dropdown.style.border = "1px solid #dddddd";
    dropdown.style.borderRadius = "10px";
    dropdown.style.padding = "8px";
    dropdown.style.zIndex = "999999";
    dropdown.style.boxShadow = "0 4px 14px rgba(0,0,0,0.35)";

    parent.appendChild(dropdown);

    function showAccounts() {
      dropdown.innerHTML = "";

      getAccounts((accounts) => {
        if (accounts.length === 0) {
          const empty = document.createElement("div");
          empty.innerText = "No saved account";
          empty.style.padding = "10px";
          dropdown.appendChild(empty);
          dropdown.style.display = "block";
          return;
        }

        accounts.forEach((account) => {
          const item = document.createElement("div");

          item.innerText =
            type === "password"
              ? `${account.nickName} - password`
              : account.email;

          item.style.padding = "10px";
          item.style.borderRadius = "8px";
          item.style.cursor = "pointer";
          item.style.fontSize = "14px";
          item.style.marginBottom = "4px";

          item.addEventListener("mouseenter", () => {
            item.style.background = "#eeeeee";
          });

          item.addEventListener("mouseleave", () => {
            item.style.background = "#ffffff";
          });

          item.addEventListener("click", () => {
            if (type === "email") {
              setInputValue(input, account.email);
            }

            if (type === "password") {
              setInputValue(input, account.password);
            }

            input.dataset.autoFilled = "true";
            dropdown.style.display = "none";
          });

          dropdown.appendChild(item);
        });

        dropdown.style.display = "block";
      });
    }

    return {
      dropdown,
      showAccounts
    };
  }

  function addLogoRightSide(input, type) {
    if (input.dataset.logoAdded === "true") {
      return;
    }

    input.dataset.logoAdded = "true";

    const parent = input.parentElement;

    if (!parent) {
      return;
    }

    parent.style.position = "relative";
    input.style.paddingRight = "55px";

    const dropdownData = createDropdown(parent, input, type);

    const logo = document.createElement("button");

    logo.type = "button";
    logo.innerText = type === "password" ? "🔑" : "🔐";
    logo.title =
      type === "password" ? "Show saved passwords" : "Show saved emails";

    logo.style.position = "absolute";
    logo.style.right = "14px";
    logo.style.top = "50%";
    logo.style.transform = "translateY(-50%)";
    logo.style.width = "28px";
    logo.style.height = "28px";
    logo.style.borderRadius = "50%";
    logo.style.border = "none";
    logo.style.background = "#1DB954";
    logo.style.display = "flex";
    logo.style.alignItems = "center";
    logo.style.justifyContent = "center";
    logo.style.fontSize = "14px";
    logo.style.cursor = "pointer";
    logo.style.zIndex = "999999";

    logo.addEventListener("click", () => {
      if (dropdownData.dropdown.style.display === "block") {
        dropdownData.dropdown.style.display = "none";
      } else {
        dropdownData.showAccounts();
      }
    });

    parent.appendChild(logo);
  }

  function addBackspaceClear(input, type) {
    if (input.dataset.backspaceAdded === "true") {
      return;
    }

    input.dataset.backspaceAdded = "true";

    input.addEventListener("keydown", (event) => {
      if (
        event.key === "Backspace" &&
        input.dataset.autoFilled === "true" &&
        input.value.trim() !== ""
      ) {
        event.preventDefault();

        setInputValue(input, "");

        input.dataset.autoFilled = "false";

        if (type === "email") {
          userClearedEmail = true;
        }

        if (type === "password") {
          userClearedPassword = true;
        }
      }
    });
  }

  function autoFillCredentials() {
    getAccounts((accounts) => {
      const firstAccount = accounts[0];

      if (!firstAccount) {
        return;
      }

      const emailInput = findEmailInput();
      const passwordInput = findPasswordInput();

      if (emailInput) {
        addLogoRightSide(emailInput, "email");
        addBackspaceClear(emailInput, "email");

        if (
          !userClearedEmail &&
          emailInput.value.trim() === "" &&
          firstAccount.email
        ) {
          setInputValue(emailInput, firstAccount.email);
          emailInput.dataset.autoFilled = "true";
        }
      }

      if (passwordInput) {
        addLogoRightSide(passwordInput, "password");
        addBackspaceClear(passwordInput, "password");

        if (
          !userClearedPassword &&
          passwordInput.value.trim() === "" &&
          firstAccount.password
        ) {
          setInputValue(passwordInput, firstAccount.password);
          passwordInput.dataset.autoFilled = "true";
        }
      }
    });
  }

  function init() {
    if (!isSpotifyPage()) {
      return;
    }

    autoFillCredentials();
  }

  init();

  const observer = new MutationObserver(() => {
    init();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "INJECT_CREDENTIALS") {
      const emailInput = findEmailInput();
      const passwordInput = findPasswordInput();

      if (emailInput && message.email) {
        setInputValue(emailInput, message.email);
        emailInput.dataset.autoFilled = "true";
      }

      if (passwordInput && message.password) {
        setInputValue(passwordInput, message.password);
        passwordInput.dataset.autoFilled = "true";
      }

      sendResponse({
        success: true,
        message: "Credentials filled successfully"
      });
    }
  });
})();