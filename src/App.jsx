/* global chrome */

import { useState } from "react";

function App() {
  const [showAccounts, setShowAccounts] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [message, setMessage] = useState("");

  const loadSpotifyAccounts = () => {
    chrome.runtime.sendMessage(
      {
        type: "GET_SPOTIFY_ACCOUNTS"
      },
      (response) => {
        if (response?.success) {
          setAccounts(response.accounts || []);
          setShowAccounts(!showAccounts);
          setMessage("");
        } else {
          setMessage(response?.message || "No accounts found");
        }
      }
    );
  };

  const fillCredentials = (account) => {
    chrome.runtime.sendMessage(
      {
        type: "FILL_CREDENTIALS",
        email: account.email,
        password: account.password
      },
      (response) => {
        if (chrome.runtime.lastError) {
          setMessage(chrome.runtime.lastError.message);
          return;
        }

        if (response?.success) {
          setMessage("Spotify credentials patched");
        } else {
          setMessage(response?.message || "Something went wrong");
        }
      }
    );
  };

  return (
    <div
      style={{
        width: "340px",
        padding: "16px",
        fontFamily: "Arial",
        background: "#ffffff"
      }}
    >
      <h2 style={{ marginTop: 0 }}>Saved Logins</h2>

      <button
        onClick={loadSpotifyAccounts}
        style={{
          width: "100%",
          padding: "14px",
          borderRadius: "10px",
          border: "1px solid #dddddd",
          background: "#f5f5f5",
          cursor: "pointer",
          textAlign: "left",
          fontSize: "16px",
          fontWeight: "600",
          display: "flex",
          alignItems: "center",
          gap: "10px"
        }}
      >
        <span
          style={{
            width: "30px",
            height: "30px",
            borderRadius: "50%",
            background: "#1DB954",
            color: "#000000",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: "bold"
          }}
        >
          S
        </span>

        <span>Spotify</span>
      </button>

      {showAccounts && (
        <div
          style={{
            marginTop: "10px",
            border: "1px solid #eeeeee",
            borderRadius: "10px",
            padding: "8px"
          }}
        >
          {accounts.length === 0 && <p>No saved accounts found</p>}

          {accounts.map((account) => (
            <button
              key={account.id}
              onClick={() => fillCredentials(account)}
              style={{
                width: "100%",
                padding: "10px",
                marginBottom: "6px",
                borderRadius: "8px",
                border: "1px solid #dddddd",
                background: "#ffffff",
                cursor: "pointer",
                textAlign: "left",
                fontSize: "14px"
              }}
            >
              <strong>{account.nickName}</strong>
              <br />
              <span>{account.email}</span>
            </button>
          ))}
        </div>
      )}

      <p style={{ fontSize: "13px", color: "#333333" }}>{message}</p>
    </div>
  );
}

export default App;