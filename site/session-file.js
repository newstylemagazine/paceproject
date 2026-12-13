// Save a session to a file on the person's own computer, and load it back.
// Everything stays in the browser: nothing here talks to the server.
(function () {
  const FORMAT = "trace-explorer-session";
  // What the site keeps between visits: the conversation and uploads, the
  // reflection, its progress counter, and the development plan.
  const KEYS = [
    "trace_profile_intake_v3",
    "trace_about_me_v3",
    "trace_reflection_progress_v1",
    "trace_idp_data",
  ];

  function hasSession() {
    try {
      return KEYS.some((key) => localStorage.getItem(key));
    } catch {
      return false;
    }
  }

  function download() {
    const data = {};
    KEYS.forEach((key) => {
      const value = localStorage.getItem(key);
      if (value !== null) data[key] = value;
    });
    const file = { format: FORMAT, version: 1, savedAt: new Date().toISOString(), data };
    const blob = new Blob([JSON.stringify(file)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `TRaCE-Explorer-session-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  // Resolves to true once the session is in place, false if the person
  // chose not to replace the one already in this browser.
  async function load(file) {
    const notSession = "That file isn't a saved TRaCE Explorer session.";
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      throw new Error(notSession);
    }
    if (!parsed || parsed.format !== FORMAT || !parsed.data || typeof parsed.data !== "object") {
      throw new Error(notSession);
    }
    const entries = Object.entries(parsed.data).filter(([key, value]) => {
      if (!KEYS.includes(key) || typeof value !== "string") return false;
      try {
        JSON.parse(value);
        return true;
      } catch {
        return false;
      }
    });
    if (!entries.length) throw new Error(notSession);

    if (hasSession() && !window.confirm("This will replace the session that's in this browser now. Continue?")) {
      return false;
    }

    const previous = KEYS.map((key) => [key, localStorage.getItem(key)]);
    try {
      KEYS.forEach((key) => localStorage.removeItem(key));
      entries.forEach(([key, value]) => localStorage.setItem(key, value));
    } catch {
      // Put back what was there, so a failed load leaves nothing half-done.
      previous.forEach(([key, value]) => {
        try {
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, value);
        } catch {}
      });
      throw new Error("This browser doesn't have room to load that session. Try one with more storage space, or clear some site data.");
    }
    return true;
  }

  window.TraceSession = { download, load, hasSession };

  // The reflection page: "Download your session".
  const downloadButton = document.getElementById("downloadSession");
  if (downloadButton) downloadButton.addEventListener("click", download);

  // The homepage: "Continue a saved session".
  const openButton = document.getElementById("loadSessionButton");
  const input = document.getElementById("sessionFileInput");
  const status = document.getElementById("sessionFileStatus");
  if (openButton && input) {
    openButton.addEventListener("click", () => input.click());
    input.addEventListener("change", async () => {
      const file = input.files && input.files[0];
      input.value = "";
      if (!file) return;
      if (status) status.textContent = "";
      try {
        if (await load(file)) window.location.reload();
      } catch (error) {
        if (status) status.textContent = error.message;
      }
    });
  }
})();
