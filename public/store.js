(function (global) {
  'use strict';

  var BASE_KEYS = {
    LANG: 'ah_lang',
    SETUP_DONE: 'ah_setup_done',
    TRIPS: 'ah_trips',
    PENDING: 'ah_pending'
  };

  var currentUser = null; // set by AHAuth after login
  var memoryFallback = {};
  var storageBlocked = false;

  // Build namespaced key: ah_trips_alice, ah_lang_alice, etc.
  function key(base) {
    return currentUser ? base + '_' + currentUser : base;
  }

  function setUser(username) {
    currentUser = username ? String(username).toLowerCase().slice(0, 32) : null;
    // On login, pull latest data from server
    if (currentUser) {
      syncFromServer();
    }
  }

  // Server sync helpers
  var syncTimer = null;
  function scheduleSyncToServer() {
    if (!currentUser) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      pushToServer();
      syncTimer = null;
    }, 1200);
  }

  function pushToServer() {
    if (!currentUser) return;
    var payload = {
      trips: readJson(key(BASE_KEYS.TRIPS), null),
      pending: readJson(key(BASE_KEYS.PENDING), null),
      lang: readStorage(key(BASE_KEYS.LANG)),
      setupDone: readStorage(key(BASE_KEYS.SETUP_DONE)) === '1'
    };
    // fire-and-forget
    fetch('/api/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(function () {});
  }

  function syncFromServer() {
    if (!currentUser) return;
    fetch('/api/data')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        // Only overwrite localStorage if server has non-null data
        // (first login: server is empty, localStorage seed takes precedence)
        if (Array.isArray(data.trips) && data.trips.length > 0) {
          writeJson(key(BASE_KEYS.TRIPS), data.trips);
        }
        if (Array.isArray(data.pending)) {
          writeJson(key(BASE_KEYS.PENDING), data.pending);
        }
        if (data.lang) {
          writeStorage(key(BASE_KEYS.LANG), data.lang);
        }
        if (data.setupDone) {
          writeStorage(key(BASE_KEYS.SETUP_DONE), '1');
        }
      })
      .catch(function () {});
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function getLocalIsoDate(daysAgo) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    if (daysAgo) {
      d.setDate(d.getDate() - daysAgo);
    }
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function parseLocalDate(isoStr) {
    var parts = String(isoStr || '').split('-');
    if (parts.length !== 3) return null;
    var y = Number(parts[0]);
    var m = Number(parts[1]) - 1;
    var d = Number(parts[2]);
    if (!y || isNaN(m) || isNaN(d)) return null;
    var dt = new Date(y, m, d, 12, 0, 0, 0);
    return isNaN(dt.getTime()) ? null : dt;
  }

  function diffDaysFromToday(isoStr) {
    var dt = parseLocalDate(isoStr);
    if (!dt) return 9999;
    var today = parseLocalDate(getLocalIsoDate(0));
    return Math.round((today.getTime() - dt.getTime()) / 86400000);
  }

  function readStorage(k) {
    try {
      var val = global.localStorage.getItem(k);
      return val;
    } catch (_err) {
      storageBlocked = true;
      return Object.prototype.hasOwnProperty.call(memoryFallback, k) ? memoryFallback[k] : null;
    }
  }

  function writeStorage(k, value) {
    memoryFallback[k] = value;
    try {
      global.localStorage.setItem(k, value);
    } catch (_err) {
      storageBlocked = true;
    }
  }

  function readJson(k, fallback) {
    var raw = readStorage(k);
    if (raw === null) return fallback;
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function writeJson(k, value) {
    try {
      writeStorage(k, JSON.stringify(value));
    } catch (_err) {
      storageBlocked = true;
    }
  }

  function buildDemoTrips() {
    var specs = [
      // Nashik to Pune (4)
      { daysAgo: 1, from: 'Nashik', to: 'Pune', income: 6500, expenses: [{ category: 'diesel', amount: 1950 }, { category: 'toll', amount: 350 }] },
      { daysAgo: 4, from: 'Nashik', to: 'Pune', income: 7200, expenses: [{ category: 'diesel', amount: 2150 }, { category: 'toll', amount: 380 }] },
      { daysAgo: 9, from: 'Nashik', to: 'Pune', income: 5800, expenses: [{ category: 'diesel', amount: 1740 }, { category: 'toll', amount: 320 }] },
      { daysAgo: 15, from: 'Nashik', to: 'Pune', income: 6000, expenses: [{ category: 'diesel', amount: 1800 }, { category: 'toll', amount: 340 }] },
      // Pune to Mumbai (3)
      { daysAgo: 2, from: 'Pune', to: 'Mumbai', income: 5200, expenses: [{ category: 'diesel', amount: 1700 }, { category: 'toll', amount: 300 }, { category: 'parking', amount: 100 }] },
      { daysAgo: 7, from: 'Pune', to: 'Mumbai', income: 4500, expenses: [{ category: 'diesel', amount: 1500 }, { category: 'toll', amount: 280 }] },
      { daysAgo: 14, from: 'Pune', to: 'Mumbai', income: 5800, expenses: [{ category: 'diesel', amount: 1900 }, { category: 'toll', amount: 320 }, { category: 'parking', amount: 150 }] },
      // Mumbai to Surat (3) - clearest winner
      { daysAgo: 3, from: 'Mumbai', to: 'Surat', income: 11500, expenses: [{ category: 'diesel', amount: 3200 }, { category: 'toll', amount: 650 }] },
      { daysAgo: 11, from: 'Mumbai', to: 'Surat', income: 10500, expenses: [{ category: 'diesel', amount: 2950 }, { category: 'toll', amount: 600 }] },
      { daysAgo: 20, from: 'Mumbai', to: 'Surat', income: 11000, expenses: [{ category: 'diesel', amount: 3080 }, { category: 'toll', amount: 620 }] },
      // Pune to Kolhapur (2)
      { daysAgo: 5, from: 'Pune', to: 'Kolhapur', income: 7000, expenses: [{ category: 'diesel', amount: 2240 }, { category: 'toll', amount: 260 }] },
      { daysAgo: 18, from: 'Pune', to: 'Kolhapur', income: 6400, expenses: [{ category: 'diesel', amount: 2050 }, { category: 'toll', amount: 240 }] },
      // Nagpur to Raipur (2)
      { daysAgo: 6, from: 'Nagpur', to: 'Raipur', income: 9500, expenses: [{ category: 'diesel', amount: 3100 }, { category: 'toll', amount: 400 }] },
      { daysAgo: 22, from: 'Nagpur', to: 'Raipur', income: 8800, expenses: [{ category: 'diesel', amount: 2900 }, { category: 'toll', amount: 360 }] },
      // Indore to Bhopal (2)
      { daysAgo: 8, from: 'Indore', to: 'Bhopal', income: 5500, expenses: [{ category: 'diesel', amount: 1700 }, { category: 'toll', amount: 200 }] },
      { daysAgo: 24, from: 'Indore', to: 'Bhopal', income: 6000, expenses: [{ category: 'diesel', amount: 1860 }, { category: 'toll', amount: 220 }] },
      // Delhi to Jaipur (2)
      { daysAgo: 12, from: 'Delhi', to: 'Jaipur', income: 7500, expenses: [{ category: 'diesel', amount: 2550 }, { category: 'toll', amount: 450 }] },
      { daysAgo: 26, from: 'Delhi', to: 'Jaipur', income: 6200, expenses: [{ category: 'diesel', amount: 2100 }, { category: 'toll', amount: 400 }] },
      // Ahmedabad to Rajkot (2)
      { daysAgo: 16, from: 'Ahmedabad', to: 'Rajkot', income: 5800, expenses: [{ category: 'diesel', amount: 1850 }, { category: 'toll', amount: 250 }] },
      { daysAgo: 28, from: 'Ahmedabad', to: 'Rajkot', income: 5000, expenses: [{ category: 'diesel', amount: 1600 }, { category: 'toll', amount: 220 }] }
    ];

    var baseTs = 1732000000000;
    return specs.map(function (s, idx) {
      return {
        id: 't_demo_' + (idx + 1) + '_' + (baseTs - s.daysAgo * 86400000),
        createdAt: baseTs - s.daysAgo * 86400000,
        date: getLocalIsoDate(s.daysAgo),
        route: { from: s.from, to: s.to },
        income: s.income,
        expenses: s.expenses
      };
    });
  }

  function buildDemoPending() {
    return [
      {
        id: 'p_demo_1',
        date: getLocalIsoDate(3),
        amount: 1500,
        note: 'Pune-Mumbai',
        settled: false
      }
    ];
  }

  function ensureDemoSeeded() {
    if (readStorage(key(BASE_KEYS.TRIPS)) === null) {
      writeJson(key(BASE_KEYS.TRIPS), currentUser ? [] : buildDemoTrips());
    }
    if (readStorage(key(BASE_KEYS.PENDING)) === null) {
      writeJson(key(BASE_KEYS.PENDING), currentUser ? [] : buildDemoPending());
    }
  }

  function getTrips() {
    ensureDemoSeeded();
    return readJson(key(BASE_KEYS.TRIPS), []);
  }

  function saveTrips(trips) {
    writeJson(key(BASE_KEYS.TRIPS), trips);
    scheduleSyncToServer();
  }

  function getPendingItems() {
    ensureDemoSeeded();
    return readJson(key(BASE_KEYS.PENDING), []);
  }

  function savePendingItems(items) {
    writeJson(key(BASE_KEYS.PENDING), items);
    scheduleSyncToServer();
  }

  function resetDemoData() {
    var trips = buildDemoTrips();
    var pending = buildDemoPending();
    saveTrips(trips);
    savePendingItems(pending);
    return { trips: trips, pending: pending };
  }

  function getTripExpensesTotal(trip) {
    if (!trip || !Array.isArray(trip.expenses)) return 0;
    return trip.expenses.reduce(function (sum, item) {
      return sum + Math.round(Number(item.amount) || 0);
    }, 0);
  }

  function getTripProfit(trip) {
    var income = Math.round(Number(trip && trip.income) || 0);
    return income - getTripExpensesTotal(trip);
  }

  function getSortedTripsNewestFirst() {
    return getTrips().slice().sort(function (a, b) {
      if (a.date !== b.date) {
        return a.date < b.date ? 1 : -1;
      }
      var ca = Number(a.createdAt) || 0;
      var cb = Number(b.createdAt) || 0;
      return cb - ca;
    });
  }

  function getLastTrip() {
    var trips = getTrips();
    if (!trips.length) return null;
    // Prefer the most recently created trip (or newest date if createdAt missing)
    var sorted = trips.slice().sort(function (a, b) {
      var ca = Number(a.createdAt) || 0;
      var cb = Number(b.createdAt) || 0;
      if (ca !== cb) return cb - ca;
      return a.date < b.date ? 1 : -1;
    });
    return sorted[0];
  }

  function addTrip(draft) {
    var trips = getTrips();
    var now = Date.now();
    var trip = {
      id: 't_' + now,
      createdAt: now,
      date: draft.date || getLocalIsoDate(0),
      route: draft.route && draft.route.from && draft.route.to
        ? { from: draft.route.from, to: draft.route.to }
        : null,
      income: Math.round(Number(draft.income) || 0),
      expenses: Array.isArray(draft.expenses)
        ? draft.expenses.map(function (e) {
            return { category: e.category || 'other', amount: Math.round(Number(e.amount) || 0) };
          })
        : []
    };
    trips.push(trip);
    saveTrips(trips);
    return trip;
  }

  function addExpenseToTrip(tripId, category, amount) {
    var trips = getTrips();
    var target = null;
    for (var i = 0; i < trips.length; i++) {
      if (trips[i].id === tripId) {
        target = trips[i];
        break;
      }
    }
    if (!target) return null;
    if (!Array.isArray(target.expenses)) target.expenses = [];
    target.expenses.push({
      category: category || 'other',
      amount: Math.round(Number(amount) || 0)
    });
    saveTrips(trips);
    return target;
  }

  function updateLastTripCategory(category, amount) {
    var last = getLastTrip();
    if (!last) return null;
    var trips = getTrips();
    var cleanAmount = Math.round(Number(amount) || 0);
    var cat = String(category || 'other').toLowerCase();

    for (var i = 0; i < trips.length; i++) {
      if (trips[i].id === last.id) {
        if (cat === 'bhada' || cat === 'income') {
          trips[i].income = cleanAmount;
        } else {
          if (!Array.isArray(trips[i].expenses)) trips[i].expenses = [];
          var found = false;
          for (var j = 0; j < trips[i].expenses.length; j++) {
            if (trips[i].expenses[j].category === cat) {
              trips[i].expenses[j].amount = cleanAmount;
              found = true;
              break;
            }
          }
          if (!found) {
            trips[i].expenses.push({ category: cat, amount: cleanAmount });
          }
        }
        saveTrips(trips);
        return trips[i];
      }
    }
    return null;
  }

  function deleteLastTrip() {
    var last = getLastTrip();
    if (!last) return null;
    var trips = getTrips().filter(function (t) {
      return t.id !== last.id;
    });
    saveTrips(trips);
    return last;
  }

  function addPending(amount, note, date) {
    var items = getPendingItems();
    var item = {
      id: 'p_' + Date.now(),
      date: date || getLocalIsoDate(0),
      amount: Math.round(Number(amount) || 0),
      note: note || 'Pending',
      settled: false
    };
    items.push(item);
    savePendingItems(items);
    return item;
  }

  function getPendingTotal() {
    return getPendingItems().reduce(function (sum, item) {
      if (item.settled) return sum;
      return sum + Math.round(Number(item.amount) || 0);
    }, 0);
  }

  function getSummary(period) {
    var trips = getTrips();
    var filtered = trips.filter(function (trip) {
      var age = diffDaysFromToday(trip.date);
      if (period === 'today') return age === 0;
      return age >= 0 && age < 30;
    });

    var income = 0;
    var expenses = 0;
    for (var i = 0; i < filtered.length; i++) {
      income += Math.round(Number(filtered[i].income) || 0);
      expenses += getTripExpensesTotal(filtered[i]);
    }
    return {
      income: income,
      expenses: expenses,
      profit: income - expenses,
      count: filtered.length
    };
  }

  function getRouteStats() {
    var trips = getTrips();
    var groups = {};
    for (var i = 0; i < trips.length; i++) {
      var t = trips[i];
      if (!t.route || !t.route.from || !t.route.to) continue;
      var key = t.route.from + '-' + t.route.to;
      if (!groups[key]) {
        groups[key] = {
          key: key,
          routeLabel: t.route.from + ' to ' + t.route.to,
          shortLabel: t.route.from + '-' + t.route.to,
          totalProfit: 0,
          tripCount: 0
        };
      }
      groups[key].totalProfit += getTripProfit(t);
      groups[key].tripCount += 1;
    }

    return Object.keys(groups)
      .map(function (k) {
        var g = groups[k];
        g.avgProfit = Math.round(g.totalProfit / g.tripCount);
        return g;
      })
      .sort(function (a, b) {
        if (b.avgProfit !== a.avgProfit) return b.avgProfit - a.avgProfit;
        return b.totalProfit - a.totalProfit;
      });
  }

  function getBestRoute() {
    var stats = getRouteStats();
    return stats.length ? stats[0] : null;
  }

  function formatINR(num) {
    return Math.round(Number(num) || 0).toLocaleString('en-IN');
  }

  function getLang() {
    return readStorage(key(BASE_KEYS.LANG)) || '';
  }

  function setLang(code) {
    writeStorage(key(BASE_KEYS.LANG), code);
    scheduleSyncToServer();
  }

  function isSetupDone() {
    return readStorage(key(BASE_KEYS.SETUP_DONE)) === '1';
  }

  function setSetupDone() {
    writeStorage(key(BASE_KEYS.SETUP_DONE), '1');
    scheduleSyncToServer();
  }

  function isStorageBlocked() {
    return storageBlocked;
  }

  global.AHStore = {
    getLocalIsoDate: getLocalIsoDate,
    setUser: setUser,
    getTrips: getTrips,
    getSortedTripsNewestFirst: getSortedTripsNewestFirst,
    getLastTrip: getLastTrip,
    addTrip: addTrip,
    addExpenseToTrip: addExpenseToTrip,
    updateLastTripCategory: updateLastTripCategory,
    deleteLastTrip: deleteLastTrip,
    addPending: addPending,
    getPendingItems: getPendingItems,
    getPendingTotal: getPendingTotal,
    getTripExpensesTotal: getTripExpensesTotal,
    getTripProfit: getTripProfit,
    getSummary: getSummary,
    getRouteStats: getRouteStats,
    getBestRoute: getBestRoute,
    resetDemoData: resetDemoData,
    formatINR: formatINR,
    getLang: getLang,
    setLang: setLang,
    isSetupDone: isSetupDone,
    setSetupDone: setSetupDone,
    isStorageBlocked: isStorageBlocked
  };
})(window);
