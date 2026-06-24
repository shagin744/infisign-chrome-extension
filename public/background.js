/* global chrome */

const STORAGE_KEY = "mpwa_saved_accounts";
const APPS_JSON_URL = chrome.runtime.getURL("apps.json");

function getHost(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function isSpotifyAccount(account) {
  const appName = (account.appName || "").toLowerCase();

  return (
    appName.includes("spotify") ||
    getHost(account.signinUrl) === "accounts.spotify.com" ||
    getHost(account.appUrl) === "accounts.spotify.com"
  );
}

function isAccountForCurrentTab(account, currentUrl) {
  const currentHost = getHost(currentUrl);
  const signinHost = getHost(account.signinUrl);
  const appHost = getHost(account.appUrl);

  return currentHost === signinHost || currentHost === appHost;
}

async function fetchAppsJson() {
  const response = await fetch(APPS_JSON_URL);

  if (!response.ok) {
    throw new Error("apps.json fetch failed");
  }

  return await response.json();
}

function extractAccounts(apiResponse) {
  const apps = apiResponse.data || [];

  return apps
    .flatMap((app) => {
      return (app.masterAccount || []).map((account, index) => {
        return {
          id: `${app._id}-${index}`,
          appName: app.appName,
          nickName: account.nickName || app.appName,
          email: account.accountName || "",
          password: account.password || "",
          signinUrl: app.signinUrl || "",
          appUrl: app.appUrl || ""
        };
      });
    })
    .filter((account) => account.email);
}

async function syncAccountsToStorage() {
  const apiResponse = await fetchAppsJson();
  const accounts = extractAccounts(apiResponse);

  await chrome.storage.local.set({
    [STORAGE_KEY]: accounts
  });

  return accounts;
}

async function getAccountsFromStorage() {
  const result = await chrome.storage.local.get([STORAGE_KEY]);
  return result[STORAGE_KEY] || [];
}

async function getLatestAccounts() {
  try {
    return await syncAccountsToStorage();
  } catch {
    return await getAccountsFromStorage();
  }
}

chrome.runtime.onInstalled.addListener(() => {
  syncAccountsToStorage();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_SPOTIFY_ACCOUNTS") {
    getLatestAccounts()
      .then((accounts) => {
        const spotifyAccounts = accounts.filter(isSpotifyAccount);

        sendResponse({
          success: true,
          accounts: spotifyAccounts
        });
      })
      .catch((error) => {
        sendResponse({
          success: false,
          message: error.message,
          accounts: []
        });
      });

    return true;
  }

  if (message.type === "GET_ACCOUNTS_FOR_CURRENT_TAB") {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const currentTab = tabs[0];

      if (!currentTab || !currentTab.url) {
        sendResponse({
          success: false,
          message: "Current tab not found",
          accounts: []
        });
        return;
      }

      try {
        const accounts = await getLatestAccounts();

        const matchedAccounts = accounts.filter((account) => {
          return isAccountForCurrentTab(account, currentTab.url);
        });

        sendResponse({
          success: true,
          accounts: matchedAccounts
        });
      } catch (error) {
        sendResponse({
          success: false,
          message: error.message,
          accounts: []
        });
      }
    });

    return true;
  }

  if (message.type === "FILL_CREDENTIALS") {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const currentTab = tabs[0];

      if (!currentTab || !currentTab.id) {
        sendResponse({
          success: false,
          message: "Current tab not found"
        });
        return;
      }

      try {
        await chrome.scripting.executeScript({
          target: { tabId: currentTab.id },
          files: ["content.js"]
        });

        chrome.tabs.sendMessage(
          currentTab.id,
          {
            type: "INJECT_CREDENTIALS",
            email: message.email,
            password: message.password
          },
          (response) => {
            if (chrome.runtime.lastError) {
              sendResponse({
                success: false,
                message: chrome.runtime.lastError.message
              });
              return;
            }

            sendResponse(response);
          }
        );
      } catch (error) {
        sendResponse({
          success: false,
          message: error.message
        });
      }
    });

    return true;
  }
});