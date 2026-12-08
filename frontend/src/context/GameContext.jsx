import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const GameContext = createContext(null);
const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');
const tokenStore = {
  get: () => sessionStorage.getItem('devarena_token'),
  set: (value) => value ? sessionStorage.setItem('devarena_token', value) : sessionStorage.removeItem('devarena_token'),
};

async function request(path, { method = 'GET', body, token = tokenStore.get() } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || `Request gagal (${response.status})`);
    error.status = response.status;
    error.errors = payload.errors || {};
    throw error;
  }
  return payload;
}

const unwrap = (payload) => payload?.data ?? payload;
const rows = (payload) => {
  const value = unwrap(payload);
  return Array.isArray(value) ? value : Array.isArray(value?.data) ? value.data : [];
};
const normalizeUser = (u = {}) => ({
  ...u,
  username: u.name || u.username || 'Player',
  bits: u.gold ?? u.bits ?? 0,
  pity: u.pity_counter ?? u.pity ?? 0,
});
const normalizeCard = (c = {}) => ({
  ...c,
  id: c.id,
  inventoryId: c.id,
  name: c.name || 'Unknown Card',
  value: c.attack ?? c.base_attack ?? c.value ?? c.atk ?? 0,
  attack: c.attack ?? c.base_attack ?? c.value ?? c.atk ?? 0,
  type: ({ damage: 'DMG', shield: 'SHIELD', heal: 'HEAL' })[String(c.effect_type || c.type || 'damage').toLowerCase()] || String(c.type || 'DMG').toUpperCase(),
  duplicates: c.duplicates ?? c.dupes ?? 0,
  level: c.level ?? 1,
});

export function GameProvider({ children }) {
  const [user, setUser] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [allCards, setAllCards] = useState([]);
  const [decks, setDecks] = useState([]);
  const [deckCards, setDeckCards] = useState([]);
  const [activeDeckId, setActiveDeckId] = useState(null);
  const [draftDeckId, setDraftDeckId] = useState(null);
  const [history, setHistory] = useState([]);
  const [lastMatch, setLastMatch] = useState(null);
  const [gachaInfo, setGachaInfo] = useState(null);
  const [ready, setReady] = useState(false);

  const refreshUser = useCallback(async () => {
    const data = unwrap(await request('/user'));
    setUser(normalizeUser(data));
    return data;
  }, []);

  const refreshInventory = useCallback(async () => {
    const data = rows(await request('/user-inventories')).map(normalizeCard);
    setInventory(data);
    return data;
  }, []);

  const refreshDecks = useCallback(async () => {
    const [deckPayload, cardPayload] = await Promise.all([
      request('/decks'),
      request('/deck-cards'),
    ]);

    const nextDecks = rows(deckPayload);
    const nextDeckCards = rows(cardPayload);

    setDecks(nextDecks);
    setDeckCards(nextDeckCards);

    const active = nextDecks.find((d) => d.is_active) || null;
    setActiveDeckId(active?.id ?? null);

    // Pulihkan draft yang tersimpan
    const savedDraftId = Number(
      localStorage.getItem('devarena_draft_deck_id')
    );

    const savedDraft = nextDecks.find(
      (d) => Number(d.id) === savedDraftId && !d.is_active
    );

    if (savedDraft) {
      setDraftDeckId(savedDraft.id);
    } else {
      setDraftDeckId(null);
      localStorage.removeItem('devarena_draft_deck_id');
    }

    return { decks: nextDecks, deckCards: nextDeckCards, active };
  }, []);

  const refreshHistory = useCallback(async () => {
    const data = rows(await request('/matches/history'));
    const mapped = data.map((m) => ({
      ...m,
      id: m.id ?? m.room_code,
      roomCode: m.room_code,
      opponent: m.opponent?.name || m.opponent_name || 'Pemain lain',
      result: m.is_winner ? 'win' : 'lose',
      won: Boolean(m.is_winner),
      createdAt: m.created_at,
      reward: m.gold_reward ?? m.reward ?? 0,
    }));
    setHistory(mapped);
    setLastMatch(mapped[0] || null);
    return mapped;
  }, []);

  const refreshGameData = useCallback(async () => {
    const tasks = [refreshUser(), refreshInventory(), refreshDecks(), refreshHistory(), request('/cards').then((p) => setAllCards(rows(p).map(normalizeCard))).catch(() => { })];
    await Promise.all(tasks);
  }, [refreshUser, refreshInventory, refreshDecks, refreshHistory]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (tokenStore.get()) {
        try { await refreshGameData(); }
        catch { tokenStore.set(null); setUser(null); }
      }
      if (mounted) setReady(true);
    })();
    return () => { mounted = false; };
  }, [refreshGameData]);

  const login = async ({ email, password }) => {
    const payload = await request('/login', { method: 'POST', token: null, body: { email, password, device_name: 'DevArena Web' } });
    const data = unwrap(payload);
    tokenStore.set(data.token);
    setUser(normalizeUser(data.user));
    await refreshGameData();
    return data.user;
  };

  const register = async ({ name, email, password }) => {
    await request('/register', { method: 'POST', token: null, body: { name, email, password } });
    return login({ email, password });
  };

  const logout = async () => {
    try { await request('/logout', { method: 'POST' }); } finally {
      tokenStore.set(null); setUser(null); setInventory([]); setDecks([]); setDeckCards([]); setHistory([]); setLastMatch(null);
    }
  };

  const pullGacha = async (count = 1) => {
    const [infoPayload, resultPayload] = await Promise.all([
      request('/gacha'), request('/gacha/pull', { method: 'POST', body: { count } }),
    ]);
    const info = unwrap(infoPayload);
    const result = unwrap(resultPayload);
    setGachaInfo(info);
    await Promise.all([refreshUser(), refreshInventory()]);
    return (result.results || []).map((c) => normalizeCard({ ...c, isNew: c.is_new }));
  };

  const loadGachaInfo = useCallback(async () => {
    const data = unwrap(await request('/gacha'));
    setGachaInfo(data);
    return data;
  }, []);

  const upgradeCard = async (inventoryId, method = 'gold') => {
    const payload = unwrap(await request(`/user-inventories/${inventoryId}/upgrade`, { method: 'POST', body: { method } }));
    await Promise.all([refreshUser(), refreshInventory()]);
    return payload;
  };

  const toggleDeckCard = async (inventoryId) => {
    let targetDeckId = draftDeckId;
    let currentCards;
    let draftName = 'Main Deck (Draft)';

    if (!targetDeckId) {
      const active = decks.find((d) => Number(d.id) === Number(activeDeckId));

      if (!active) throw new Error('Deck aktif belum tersedia.');

      // Salin deck aktif jadi draft dalam 1 request (server menyalin semua kartunya sekaligus).
      // Nama "(Draft)" hanya sementara; saat disimpan, server mengembalikan nama deck aktif
      const copy = await request(`/decks/${active.id}/duplicate`, { method: 'POST', body: {} });
      const created = unwrap(copy);

      targetDeckId = created.id;
      draftName = created.name;

      setDraftDeckId(targetDeckId);
      localStorage.setItem(
        'devarena_draft_deck_id',
        String(targetDeckId)
      );

      currentCards = copy.cards || [];
    } else {
      currentCards = deckCards.filter(
        (c) => Number(c.deck_id) === Number(targetDeckId)
      );
    }

    const existing = currentCards.find(
      (c) => Number(c.user_inventory_id) === Number(inventoryId)
    );

    if (existing) {
      await request(`/deck-cards/${existing.id}`, {
        method: 'DELETE',
      });
    } else {
      if (currentCards.length >= 15) {
        throw new Error('Deck sudah penuh (15 kartu).');
      }

      // Cari slot kosong, bukan menggunakan jumlah kartu + 1
      const usedSlots = new Set(
        currentCards.map((c) => Number(c.slot))
      );

      let freeSlot = 1;

      while (usedSlots.has(freeSlot) && freeSlot <= 15) {
        freeSlot++;
      }

      if (freeSlot > 15) {
        throw new Error('Tidak ada slot kosong.');
      }

      await request('/deck-cards', {
        method: 'POST',
        body: {
          deck_id: targetDeckId,
          user_inventory_id: inventoryId,
          slot: freeSlot,
        },
      });
    }

    const cardPayload = await request('/deck-cards');

    setDeckCards(rows(cardPayload));

    setDecks((prev) =>
      prev.some((d) => Number(d.id) === Number(targetDeckId))
        ? prev
        : [
          ...prev,
          {
            id: targetDeckId,
            name: draftName,
            is_active: false,
          },
        ]
    );
  };

  const activateDeck = async () => {
    const active = decks.find(
      (d) => Number(d.id) === Number(draftDeckId || activeDeckId)
    );

    if (!active) throw new Error('Deck belum tersedia.');

    // Menyimpan draft: draft menggantikan deck aktif lama (deck lama & sisa draft dihapus server)
    await request(`/decks/${active.id}/activate`, {
      method: 'POST',
      body: { replace: Boolean(draftDeckId) },
    });

    setDraftDeckId(null);
    localStorage.removeItem('devarena_draft_deck_id');

    await refreshDecks();
  };

  // Mengosongkan deck yang sedang diedit dalam 1–2 request.
  // - Sudah ada draft  → DELETE /decks/{draft}/cards (hapus semua kartu sekaligus)
  // - Masih deck aktif → buat draft baru yang kosong (tanpa menyalin 15 kartu lalu menghapusnya lagi)
  const clearDeck = async () => {
    if (draftDeckId) {
      await request(`/decks/${draftDeckId}/cards`, { method: 'DELETE' });
    } else {
      const active = decks.find((d) => Number(d.id) === Number(activeDeckId));
      if (!active) throw new Error('Deck aktif belum tersedia.');

      const draftName = `${(active.name || 'Main Deck').replace(' (Draft)', '')} (Draft)`;
      const created = unwrap(await request('/decks', { method: 'POST', body: { name: draftName } }));

      setDraftDeckId(created.id);
      localStorage.setItem('devarena_draft_deck_id', String(created.id));
    }

    // Ambil ulang /decks dan /deck-cards (paralel); draft dipulihkan dari localStorage
    await refreshDecks();
  };

  // Membatalkan draft: hapus deck draft, kembali ke deck aktif
  const discardDraft = async () => {
    if (!draftDeckId) return;

    await request(`/decks/${draftDeckId}`, { method: 'DELETE' });

    setDraftDeckId(null);
    localStorage.removeItem('devarena_draft_deck_id');

    await refreshDecks();
  };

  const createRoom = async () => {
    const data = unwrap(await request('/matches', { method: 'POST', body: { max_players: 2 } }));
    return { ...data, code: data.room_code || data.code };
  };
  const startBot = async () => {
    const data = unwrap(await request('/matches/bot', { method: 'POST', body: {} }));
    return { ...data, code: data.room_code || data.code };
  };
  const joinRoom = async (code) => unwrap(await request(`/matches/${encodeURIComponent(code)}/join`, { method: 'POST', body: {} }));
  const checkRoom = async (code) => unwrap(await request(`/matches/${encodeURIComponent(code)}`));
  const cancelRoom = async (code) => request(`/matches/${encodeURIComponent(code)}/leave`, { method: 'POST', body: {} });
  const playCard = async (code, inventoryId, targetUserId) => { const payload = await request(`/matches/${encodeURIComponent(code)}/play`, { method: 'POST', body: { inventory_id: inventoryId, ...(targetUserId ? { target_user_id: targetUserId } : {}) } }); return { ...unwrap(payload), result: payload.result }; };
  const answerQuestion = async (code, answer) => { const payload = await request(`/matches/${encodeURIComponent(code)}/answer`, { method: 'POST', body: { answer } }); return { ...unwrap(payload), result: payload.result }; };
  const endTurn = async (code) => { const payload = await request(`/matches/${encodeURIComponent(code)}/end-turn`, { method: 'POST', body: {} }); return { ...unwrap(payload), result: payload.result }; };
  const surrender = async (code) => { const payload = await request(`/matches/${encodeURIComponent(code)}/surrender`, { method: 'POST', body: {} }); return { ...unwrap(payload), result: payload.result }; };

  // Deck yang sedang diedit di Deck Builder (draft kalau ada, kalau tidak deck aktif)
  const editingDeckId = draftDeckId || activeDeckId;
  const cardsOfDeck = useCallback((deckId) => {
    if (!deckId) return [];
    const ids = deckCards
      .filter((c) => Number(c.deck_id) === Number(deckId))
      .map((c) => Number(c.user_inventory_id));
    return inventory.filter((c) => ids.includes(Number(c.id)));
  }, [deckCards, inventory]);

  const editingDeckCards = useMemo(() => cardsOfDeck(editingDeckId), [cardsOfDeck, editingDeckId]);
  // Deck aktif yang tersimpan di server = deck yang dipakai bertanding (Lobby, Dashboard)
  const savedActiveDeckCards = useMemo(() => cardsOfDeck(activeDeckId), [cardsOfDeck, activeDeckId]);
  const deckIds = editingDeckCards.map((c) => c.id);

  const value = {
    user, setUser, inventory, allCards, deckIds, activeDeck: savedActiveDeckCards, editingDeck: editingDeckCards, decks, deckCards, activeDeckId: editingDeckId,
    history, lastMatch, ready, gachaInfo, apiRequest: request,
    login, register, logout, refreshUser, refreshInventory, refreshDecks, refreshHistory, refreshGameData,
    pullGacha, loadGachaInfo, upgradeCard, toggleDeckCard, clearDeck, activateDeck, discardDraft,
    createRoom, startBot, joinRoom, checkRoom, cancelRoom, playCard, answerQuestion, endTurn, surrender,
    recordMatch: refreshHistory,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export const useGame = () => useContext(GameContext);
