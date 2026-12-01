/* =========================================================
   DHAKA COLLEGE JERSEY STUDIO — Persistent Store
   Uses localStorage for Thank You counts/notes and
   IndexedDB for user-uploaded custom jerseys & artworks.
   ========================================================= */
window.JERSEY_STORE = (() => {
  const THANKS_KEY = "dc_jersey_thanks_v1";
  const THANKED_SET_KEY = "dc_jersey_thanked_ids_v1";
  const NOTES_KEY = "dc_jersey_notes_v2";
  const DB_NAME = "dc_jersey_studio_db";
  const STORE_NAME = "custom_jerseys";

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  function getThanksCounts() {
    const base = { ...(window.JERSEY_STUDIO_DATA?.initialThanksCounts || {}) };
    const saved = readJSON(THANKS_KEY, {});
    return { ...base, ...saved };
  }

  function getThankedIds() {
    return new Set(readJSON(THANKED_SET_KEY, []));
  }

  function toggleThankYou(jerseyId) {
    const counts = getThanksCounts();
    const thanked = getThankedIds();
    let isThanked;
    if (thanked.has(jerseyId)) {
      thanked.delete(jerseyId);
      counts[jerseyId] = Math.max(0, (counts[jerseyId] || 1) - 1);
      isThanked = false;
    } else {
      thanked.add(jerseyId);
      counts[jerseyId] = (counts[jerseyId] || 0) + 1;
      isThanked = true;
    }
    writeJSON(THANKS_KEY, counts);
    writeJSON(THANKED_SET_KEY, [...thanked]);
    return { count: counts[jerseyId], isThanked };
  }

  function getTotalThanks() {
    const counts = getThanksCounts();
    return Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0);
  }

  function getThankNotes() {
    const saved = readJSON(NOTES_KEY, null);
    if (Array.isArray(saved) && saved.length) return saved;
    return [...(window.JERSEY_STUDIO_DATA?.initialThankNotes || [])];
  }

  function addThankNote(note) {
    const notes = getThankNotes();
    const newNote = {
      id: "note-" + Date.now(),
      name: note.name.trim() || "Supporter",
      hall: note.hall.trim() || "Dhaka College",
      jersey: note.jersey || "Collection",
      message: note.message.trim(),
      date: new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" })
    };
    const updated = [newNote, ...notes];
    writeJSON(NOTES_KEY, updated);
    return updated;
  }

  // IndexedDB helpers for custom jerseys with image data URLs
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function getCustomJerseys() {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async function saveCustomJersey(jerseyObj) {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(jerseyObj);
      tx.oncomplete = () => resolve(jerseyObj);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function deleteCustomJersey(id) {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getAllJerseys() {
    const data = window.JERSEY_STUDIO_DATA;
    const custom = await getCustomJerseys();
    return {
      main: data.mainJerseys,
      custom,
      extras: data.extraConcepts,
      all: [...data.mainJerseys, ...custom, ...data.extraConcepts]
    };
  }

  return {
    getThanksCounts,
    getThankedIds,
    toggleThankYou,
    getTotalThanks,
    getThankNotes,
    addThankNote,
    getCustomJerseys,
    saveCustomJersey,
    deleteCustomJersey,
    getAllJerseys
  };
})();
