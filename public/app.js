(function (global) {
  'use strict';

  var LANGUAGES_PRIMARY = {
    hi: 'हिन्दी',
    mr: 'मराठी',
    kn: 'ಕನ್ನಡ',
    en: 'English'
  };

  var OTHER_LANGUAGES = [
    { code: 'hinglish', native: 'Hinglish', name: 'Hindi + English' },
    { code: 'ta', native: 'தமிழ்', name: 'Tamil' },
    { code: 'te', native: 'తెలుగు', name: 'Telugu' },
    { code: 'gu', native: 'ગુજરાતી', name: 'Gujarati' },
    { code: 'bn', native: 'বাংলা', name: 'Bengali' },
    { code: 'pa', native: 'ਪੰਜਾਬੀ', name: 'Punjabi' },
    { code: 'ml', native: 'മലയാളം', name: 'Malayalam' },
    { code: 'or', native: 'ଓଡ଼ିଆ', name: 'Odia' },
    { code: 'as', native: 'অসমীয়া', name: 'Assamese' },
    { code: 'ur', native: 'اردو', name: 'Urdu' },
    { code: 'bho', native: 'भोजपुरी', name: 'Bhojpuri' },
    { code: 'raj', native: 'राजस्थानी', name: 'Rajasthani' },
    { code: 'mai', native: 'मैथिली', name: 'Maithili' }
  ];

  // Application state
  var state = 'IDLE'; // IDLE | PARSING | AWAIT_CONFIRM_SAVE | AWAIT_PARKING | AWAIT_CLARIFY | AWAIT_CONFIRM_DELETE | ANSWERING | ERROR
  var currentLang = 'hi';
  var llmAvailable = false;
  var consecutiveFailures = 0;
  var lastSubmittedText = '';
  var lastSubmittedAt = 0;
  var prevBoloLen = 0;
  var dictationTimer = null;
  var toastTimer = null;

  var pendingDraft = null;
  var activeTrip = null;
  var clarifyContext = null;

  // Speech recognition
  var SpeechRecognition = global.SpeechRecognition || global.webkitSpeechRecognition || null;
  var recognition = null;
  var isListening = false;
  var silencePromptTimer = null;
  var silenceStopTimer = null;

  // Keypad state
  var keypadMode = 'entry'; // 'entry' | 'edit_draft'
  var keypadCategory = 'diesel';
  var keypadValue = '0';
  var keypadEditTarget = null;

  function $(id) {
    return document.getElementById(id);
  }

  function t(key, vars) {
    return global.AHI18N ? global.AHI18N.t(key, currentLang, vars) : key;
  }

  function catLabel(cat) {
    return global.AHI18N ? global.AHI18N.getCategoryLabel(cat, currentLang) : cat;
  }

  function showScreen(screenId) {
    ['screen-language', 'screen-main', 'screen-dashboard', 'screen-keypad'].forEach(function (id) {
      $(id).classList.toggle('hidden', id !== screenId);
    });
    if (screenId === 'screen-main') {
      focusBolo();
    }
  }

  function focusBolo() {
    var input = $('bolo-input');
    if (input && !$('screen-main').classList.contains('hidden')) {
      try {
        input.focus();
      } catch (_err) {}
    }
  }

  function vibrate(pattern) {
    if (global.navigator && typeof global.navigator.vibrate === 'function') {
      try {
        global.navigator.vibrate(pattern);
      } catch (_err) {}
    }
  }

  function showToast(msg) {
    var toast = $('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.add('hidden');
    }, 2000);
  }

  function getLangDisplayName(code) {
    if (LANGUAGES_PRIMARY[code]) return LANGUAGES_PRIMARY[code];
    for (var i = 0; i < OTHER_LANGUAGES.length; i++) {
      if (OTHER_LANGUAGES[i].code === code) {
        return OTHER_LANGUAGES[i].native;
      }
    }
    return 'हिन्दी';
  }

  function applyTranslations(lang) {
    // Language screen
    $('lang-tagline').textContent = t('tagline');
    $('lang-prompt').textContent = t('chooseLanguage');
    $('open-other-langs-btn').textContent = t('otherLanguages');
    $('lang-footnote').textContent = t('langFootnote');
    $('close-other-langs-btn').textContent = t('back');
    $('lang-more-title').textContent = t('moreLanguages');
    $('lang-search-input').placeholder = t('searchLanguage');

    // Setup card
    $('setup-title').textContent = t('setupTitle');
    $('setup-step-1').innerHTML = t('setupStep1');
    $('setup-step-2').innerHTML = t('setupStep2');
    $('setup-step-3').innerHTML = t('setupStep3');
    $('setup-alt-text').textContent = t('setupAlt');
    $('setup-done-btn').textContent = t('setupDoneBtn');

    // Main screen
    $('smart-mode-badge').textContent = t('smartBadge');
    $('bolo-input').placeholder = t('boloPlaceholder');
    $('send-btn').textContent = t('sendBtn');
    $('storage-warning').textContent = t('storageWarning');
    $('haan-btn').textContent = t('haanBtn');
    $('nahi-btn').textContent = t('nahiBtn');
    $('open-keypad-btn').textContent = t('keypadLink');
    $('open-dashboard-btn').textContent = t('dashboardLink');

    // Dashboard screen
    $('dash-back-btn').textContent = t('back');
    $('dash-title-text').textContent = t('dashTitle');
    $('toggle-today-btn').textContent = t('toggleToday');
    $('toggle-month-btn').textContent = t('toggleMonth');
    $('dash-period-note').textContent = t('periodNote');
    $('dash-tile-kamai').textContent = t('tileIncome');
    $('dash-tile-kharcha').textContent = t('tileExpense');
    $('dash-tile-munafa').textContent = t('tileProfit');
    $('dash-avg-title').textContent = t('avgProfitTitle');
    $('dash-trips-title').textContent = t('tripsTitle');
    $('reset-demo-btn').textContent = t('resetDemo');
    $('reset-prompt-text').textContent = t('resetPrompt');
    $('reset-yes-btn').textContent = t('haanBtn');
    $('reset-no-btn').textContent = t('nahiBtn');

    // Keypad screen
    $('keypad-title-text').textContent = t('keypadTitle');
    $('keypad-cat-diesel').textContent = t('catDiesel');
    $('keypad-cat-toll').textContent = t('catToll');
    $('keypad-cat-parking').textContent = t('catParking');
    $('keypad-cat-bhada').textContent = t('catBhada');
    $('keypad-save-btn').textContent = t('saveBtn');
    $('keypad-back-btn').textContent = t('backToVoice');

    // Mic label in current state
    setMicState('idle');
    updateKeypadDisplay();
    if (!$('screen-dashboard').classList.contains('hidden')) {
      global.AHDashboard.render();
    }
  }

  function applyLangUI(code) {
    currentLang = code || 'hi';
    document.documentElement.lang = currentLang === 'hinglish' ? 'hi' : currentLang;
    $('lang-chip-label').textContent = getLangDisplayName(currentLang);
    applyTranslations(currentLang);
  }

  function setMicState(micState, customLabel) {
    var btn = $('mic-btn');
    var iconSlot = $('mic-icon-slot');
    var spinner = $('mic-spinner');
    var label = $('mic-label');

    btn.classList.remove('state-idle', 'state-listening', 'state-processing', 'state-error', 'state-disabled');

    if (!SpeechRecognition && micState !== 'processing' && micState !== 'error') {
      btn.classList.add('state-disabled');
      iconSlot.classList.remove('hidden');
      spinner.classList.add('hidden');
      label.textContent = t('micDisabled');
      return;
    }

    btn.classList.add('state-' + micState);

    if (micState === 'processing') {
      iconSlot.classList.add('hidden');
      spinner.classList.remove('hidden');
      label.textContent = customLabel || t('micProcessing');
    } else {
      iconSlot.classList.remove('hidden');
      spinner.classList.add('hidden');
      if (micState === 'listening') {
        label.textContent = customLabel || t('micListening');
      } else if (micState === 'error') {
        label.textContent = customLabel || t('micError');
      } else if (micState === 'disabled') {
        label.textContent = customLabel || t('micDisabled');
      } else {
        label.textContent = customLabel || t('micIdle');
      }
    }
  }

  function setReply(text, metrics) {
    var box = $('reply-box');
    var textEl = $('reply-text');
    var metricsEl = $('reply-metrics');

    if (!text) {
      box.classList.add('hidden');
      textEl.textContent = '';
      metricsEl.classList.add('hidden');
      metricsEl.innerHTML = '';
      return;
    }

    textEl.textContent = text;
    box.classList.remove('hidden');

    // Color palette for metric tiles: index 0=Income(green), 1=Expense(red), 2=Profit(blue/purple)
    var TILE_COLORS = ['#15803D', '#B91C1C', '#1D4ED8'];
    var TILE_BG    = ['#DCFCE7', '#FEE2E2', '#DBEAFE'];

    if (metrics && metrics.length) {
      metricsEl.innerHTML = '';
      metrics.forEach(function (m, idx) {
        var col = TILE_COLORS[idx % TILE_COLORS.length];
        var bg  = TILE_BG[idx % TILE_BG.length];

        var tile = document.createElement('div');
        tile.className = 'reply-metric-tile';
        // Inline styles guarantee visibility regardless of CSS theme
        tile.style.cssText = 'background:' + bg + ' !important;border:2px solid ' + col + ';border-radius:10px;padding:8px;text-align:center;';

        var lbl = document.createElement('span');
        lbl.className = 'reply-metric-label';
        lbl.textContent = m.label;
        lbl.style.cssText = 'display:block;font-size:13px;color:#374151;font-weight:600;';

        var val = document.createElement('span');
        val.className = 'reply-metric-val';
        val.textContent = m.value;
        val.style.cssText = 'display:block;font-size:18px;font-weight:800;color:' + col + ';margin-top:2px;';

        tile.appendChild(lbl);
        tile.appendChild(val);
        metricsEl.appendChild(tile);
      });
      metricsEl.classList.remove('hidden');
    } else {
      metricsEl.classList.add('hidden');
      metricsEl.innerHTML = '';
    }
  }

  function clearChips() {
    var container = $('chips-container');
    container.innerHTML = '';
    container.classList.add('hidden');
  }

  function showChips(items, onSelect) {
    var container = $('chips-container');
    container.innerHTML = '';
    items.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'action-chip';
      btn.textContent = item.label;
      btn.addEventListener('click', function () {
        onSelect(item);
      });
      container.appendChild(btn);
    });
    container.classList.remove('hidden');
  }

  function hideConfirmCard() {
    $('confirm-card').classList.add('hidden');
    $('confirm-route').textContent = '';
    $('confirm-amounts').innerHTML = '';
    $('confirm-question').textContent = '';
  }

  function speakAndReply(text, metrics, nextState) {
    setReply(text, metrics);
    state = 'ANSWERING';
    global.AHReplies.speak(text, currentLang, function () {
      if (state === 'ANSWERING') {
        state = nextState || 'IDLE';
      }
    });
    setTimeout(function () {
      if (state === 'ANSWERING') {
        state = nextState || 'IDLE';
      }
    }, 1500);
    focusBolo();
  }

  function formatExpenseSummary(expenses) {
    if (!expenses || !expenses.length) return '';
    return expenses.map(function (e) {
      return catLabel(e.category) + ' ' + e.amount;
    }).join(', ');
  }

  function showConfirmCard(draft) {
    pendingDraft = draft;
    clearChips();

    var routeEl = $('confirm-route');
    var amountsEl = $('confirm-amounts');
    var questionEl = $('confirm-question');
    amountsEl.innerHTML = '';

    var prefix = t('currencyPrefix');
    var routeText = draft.route && draft.route.from && draft.route.to
      ? t('routeJoin', { from: draft.route.from, to: draft.route.to })
      : (draft.intent === 'add_expense' ? t('labelKharcha') : t('labelTrip'));
    routeEl.textContent = routeText;

    function addAmountPill(label, amount, editType, expIndex) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'amount-pill';
      btn.setAttribute('aria-label', label);

      var lbl = document.createElement('span');
      lbl.className = 'amount-pill-label';
      lbl.textContent = label;

      var val = document.createElement('span');
      val.className = 'amount-pill-value';
      val.textContent = prefix + global.AHStore.formatINR(amount);

      btn.appendChild(lbl);
      btn.appendChild(val);
      btn.addEventListener('click', function () {
        openKeypadForDraftEdit(editType, expIndex, amount);
      });
      amountsEl.appendChild(btn);
    }

    if (draft.income && draft.income > 0) {
      addAmountPill(catLabel('bhada'), draft.income, 'income', -1);
    }
    if (draft.expenses && draft.expenses.length) {
      draft.expenses.forEach(function (exp, idx) {
        addAmountPill(catLabel(exp.category), exp.amount, exp.category, idx);
      });
    }

    var replyMsg;
    var expText = formatExpenseSummary(draft.expenses);
    if (draft.income && draft.income > 0) {
      if (draft.route && draft.route.from && draft.route.to) {
        var joinedRoute = t('routeJoin', { from: draft.route.from, to: draft.route.to });
        if (expText) {
          replyMsg = global.AHReplies.format('confirm_trip', {
            route: joinedRoute,
            income: draft.income,
            expenses: expText
          }, currentLang);
        } else {
          replyMsg = global.AHReplies.format('confirm_trip_no_exp', {
            route: joinedRoute,
            income: draft.income
          }, currentLang);
        }
      } else if (expText) {
        replyMsg = global.AHReplies.format('confirm_trip', {
          route: t('labelTrip'),
          income: draft.income,
          expenses: expText
        }, currentLang);
      } else {
        replyMsg = global.AHReplies.format('confirm_income_only', {
          income: draft.income
        }, currentLang);
      }
    } else {
      replyMsg = global.AHReplies.format('confirm_expense', {
        expenses: expText
      }, currentLang);
    }

    questionEl.textContent = replyMsg;
    $('confirm-card').classList.remove('hidden');
    state = 'AWAIT_CONFIRM_SAVE';
    setReply(replyMsg);
    global.AHReplies.speak(replyMsg, currentLang);
    focusBolo();
  }

  function showDeleteConfirmCard() {
    var last = global.AHStore.getLastTrip();
    if (!last) {
      var noData = global.AHReplies.format('no_data', {}, currentLang);
      speakAndReply(noData, null, 'IDLE');
      return;
    }

    clearChips();
    var routeText = last.route && last.route.from && last.route.to
      ? t('routeJoin', { from: last.route.from, to: last.route.to })
      : t('labelLastEntry');
    $('confirm-route').textContent = routeText;
    $('confirm-amounts').innerHTML = '';

    var pill = document.createElement('div');
    pill.className = 'amount-pill';
    var lbl = document.createElement('span');
    lbl.className = 'amount-pill-label';
    lbl.textContent = t('labelProfit');
    var val = document.createElement('span');
    val.className = 'amount-pill-value';
    val.textContent = t('currencyPrefix') + global.AHStore.formatINR(global.AHStore.getTripProfit(last));
    pill.appendChild(lbl);
    pill.appendChild(val);
    $('confirm-amounts').appendChild(pill);

    var askMsg = global.AHReplies.format('ask_delete', {}, currentLang);
    $('confirm-question').textContent = askMsg;
    $('confirm-card').classList.remove('hidden');
    state = 'AWAIT_CONFIRM_DELETE';
    setReply(askMsg);
    global.AHReplies.speak(askMsg, currentLang);
    focusBolo();
  }

  function announceTripProfit(trip) {
    var totalExp = global.AHStore.getTripExpensesTotal(trip);
    var profit = global.AHStore.getTripProfit(trip);
    var prefix = t('currencyPrefix');
    var msg = global.AHReplies.format('trip_profit', {
      profit: profit,
      exp: totalExp
    }, currentLang);
    speakAndReply(msg, [
      { label: t('tileIncome'), value: prefix + global.AHStore.formatINR(trip.income) },
      { label: t('tileExpense'), value: prefix + global.AHStore.formatINR(totalExp) },
      { label: t('tileProfit'), value: prefix + global.AHStore.formatINR(profit) }
    ], 'IDLE');
  }

  function hasParkingExpense(trip) {
    if (!trip || !Array.isArray(trip.expenses)) return false;
    return trip.expenses.some(function (e) {
      return e.category === 'parking';
    });
  }

  function handleConfirmYes() {
    if (state === 'AWAIT_CONFIRM_DELETE') {
      global.AHStore.deleteLastTrip();
      hideConfirmCard();
      vibrate(30);
      var delMsg = global.AHReplies.format('deleted', {}, currentLang);
      showToast(delMsg);
      speakAndReply(delMsg, null, 'IDLE');
      return;
    }

    if (state === 'AWAIT_CONFIRM_SAVE' && pendingDraft) {
      var saved = global.AHStore.addTrip(pendingDraft);
      activeTrip = saved;
      var wasTripWithIncome = pendingDraft.intent === 'add_trip' && (pendingDraft.income || 0) > 0;
      pendingDraft = null;
      hideConfirmCard();
      vibrate(30);

      var offline = global.navigator && global.navigator.onLine === false;
      var toastMsg = global.AHReplies.format(offline ? 'saved_offline' : 'saved', {}, currentLang);
      showToast(toastMsg);

      if (wasTripWithIncome && !hasParkingExpense(saved)) {
        var askPark = global.AHReplies.format('ask_parking', {}, currentLang);
        state = 'AWAIT_PARKING';
        setReply(askPark);
        showChips([
          { label: t('chipKoiNahi'), value: 'koi nahi' }
        ], function () {
          handleAwaitParkingInput('koi nahi');
        });
        global.AHReplies.speak(askPark, currentLang);
        focusBolo();
      } else {
        announceTripProfit(saved);
      }
    }
  }

  function handleConfirmNo() {
    if (state === 'AWAIT_CONFIRM_DELETE' || state === 'AWAIT_CONFIRM_SAVE') {
      pendingDraft = null;
      hideConfirmCard();
      clearChips();
      var msg = global.AHReplies.format('discarded', {}, currentLang);
      speakAndReply(msg, null, 'IDLE');
    }
  }

  function handleAwaitParkingInput(text) {
    var yn = global.AHParser.classifyYesNoSkip(text);
    if (yn === 'no' || yn === 'skip') {
      clearChips();
      if (activeTrip) {
        announceTripProfit(activeTrip);
      } else {
        state = 'IDLE';
      }
      return;
    }

    var cleaned = global.AHParser.cleanText(text);
    var withNums = global.AHParser.replaceSpokenNumberWords(cleaned);
    var nums = withNums.match(/\d+/g);
    if (nums && nums.length && activeTrip) {
      var amt = parseInt(nums[0], 10);
      if (amt > 0) {
        clearChips();
        activeTrip = global.AHStore.addExpenseToTrip(activeTrip.id, 'parking', amt);
        vibrate(30);
        showToast(global.AHReplies.format('saved', {}, currentLang));
        announceTripProfit(activeTrip);
        return;
      }
    }

    clearChips();
    state = 'IDLE';
    processTranscript(text);
  }

  function handleAwaitClarifyInput(text) {
    if (!clarifyContext) {
      state = 'IDLE';
      processTranscript(text);
      return;
    }

    var cleaned = global.AHParser.cleanText(text);

    if (clarifyContext.type === 'category') {
      var cat = global.AHParser.detectCategoryWord(cleaned);
      if (!cat && /\bother\b/i.test(cleaned)) cat = 'other';
      if (cat) {
        clearChips();
        var amt = clarifyContext.amount;
        var route = clarifyContext.route;
        var date = clarifyContext.date;
        clarifyContext = null;
        if (cat === 'bhada') {
          showConfirmCard({ intent: 'add_trip', route: route, income: amt, expenses: [], date: date });
        } else {
          showConfirmCard({ intent: 'add_expense', route: route, income: null, expenses: [{ category: cat, amount: amt }], date: date });
        }
        return;
      }
    } else if (clarifyContext.type === 'direction') {
      if (/\bmila\b|\bmile\b|\breceived\b|\baaya\b|\bbhada\b|मिला/i.test(cleaned)) {
        clearChips();
        var incAmt = clarifyContext.amount;
        var incRoute = clarifyContext.route;
        var incDate = clarifyContext.date;
        clarifyContext = null;
        showConfirmCard({ intent: 'add_trip', route: incRoute, income: incAmt, expenses: [], date: incDate });
        return;
      }
      if (/\bdiya\b|\bdiye\b|\bpaid\b|\bkharcha\b|दिया/i.test(cleaned)) {
        askCategoryClarify(clarifyContext.amount, clarifyContext.route, clarifyContext.date);
        return;
      }
    } else if (clarifyContext.type === 'place') {
      var choices = clarifyContext.choices || [];
      var picked = null;
      for (var i = 0; i < choices.length; i++) {
        if (cleaned.indexOf(choices[i].toLowerCase()) !== -1) {
          picked = choices[i];
          break;
        }
      }
      if (picked) {
        clearChips();
        var draft = clarifyContext.draft;
        if (clarifyContext.pendingSide === 'from') {
          draft.route = { from: picked, to: clarifyContext.knownCity };
        } else {
          draft.route = { from: clarifyContext.knownCity, to: picked };
        }
        clarifyContext = null;
        showConfirmCard(draft);
        return;
      }
    }

    clarifyContext = null;
    clearChips();
    state = 'IDLE';
    processTranscript(text);
  }

  function askCategoryClarify(amount, route, date) {
    clarifyContext = { type: 'category', amount: amount, route: route, date: date };
    state = 'AWAIT_CLARIFY';
    var msg = global.AHReplies.format('what_for', {}, currentLang);
    setReply(msg);
    showChips([
      { label: t('catDiesel'), value: 'diesel' },
      { label: t('catToll'), value: 'toll' },
      { label: t('catParking'), value: 'parking' },
      { label: t('catBhada'), value: 'bhada' },
      { label: t('catOther'), value: 'other' }
    ], function (item) {
      handleAwaitClarifyInput(item.value);
    });
    global.AHReplies.speak(msg, currentLang);
    focusBolo();
  }

  function askDirectionClarify(amount, route, date) {
    clarifyContext = { type: 'direction', amount: amount, route: route, date: date };
    state = 'AWAIT_CLARIFY';
    var msg = global.AHReplies.format('mila_or_diya', {}, currentLang);
    setReply(msg);
    showChips([
      { label: t('chipMila'), value: 'mila' },
      { label: t('chipDiya'), value: 'diya' }
    ], function (item) {
      handleAwaitClarifyInput(item.value);
    });
    global.AHReplies.speak(msg, currentLang);
    focusBolo();
  }

  function askPlaceClarify(parsed) {
    var choices = parsed.placeChoices || [];
    clarifyContext = {
      type: 'place',
      choices: choices,
      pendingSide: parsed.pendingSide,
      knownCity: parsed.knownCity,
      draft: parsed
    };
    state = 'AWAIT_CLARIFY';
    var msg = global.AHReplies.format('place_unclear', {
      a: choices[0] || '',
      b: choices[1] || ''
    }, currentLang);
    setReply(msg);
    showChips(choices.map(function (c) {
      return { label: c, value: c };
    }), function (item) {
      handleAwaitClarifyInput(item.value);
    });
    global.AHReplies.speak(msg, currentLang);
    focusBolo();
  }

  function handleQuery(queryType) {
    var prefix = t('currencyPrefix');
    if (queryType === 'best_route') {
      var best = global.AHStore.getBestRoute();
      if (!best) {
        speakAndReply(global.AHReplies.format('no_data', {}, currentLang), null, 'IDLE');
        return;
      }
      var msg = global.AHReplies.format('best_route', {
        route: best.routeLabel,
        avg: best.avgProfit
      }, currentLang);
      speakAndReply(msg, [
        { label: t('labelBestRoute'), value: best.shortLabel },
        { label: t('labelAvgProfit'), value: prefix + global.AHStore.formatINR(best.avgProfit) },
        { label: t('labelTrips'), value: String(best.tripCount) }
      ], 'IDLE');
      return;
    }

    if (queryType === 'pending') {
      var pendTotal = global.AHStore.getPendingTotal();
      var pendMsg = global.AHReplies.format('pending_query', { amt: pendTotal }, currentLang);
      speakAndReply(pendMsg, [
        { label: t('labelPending'), value: prefix + global.AHStore.formatINR(pendTotal) }
      ], 'IDLE');
      return;
    }

    var period = queryType === 'today' ? 'today' : 'month';
    var summary = global.AHStore.getSummary(period);
    if (summary.count === 0 && period === 'month') {
      speakAndReply(global.AHReplies.format('no_data', {}, currentLang), null, 'IDLE');
      return;
    }
    var replyKey = period === 'today' ? 'today' : 'month';
    var reply = global.AHReplies.format(replyKey, {
      inc: summary.income,
      exp: summary.expenses,
      profit: summary.profit
    }, currentLang);
    speakAndReply(reply, [
      { label: t('tileIncome'), value: prefix + global.AHStore.formatINR(summary.income) },
      { label: t('tileExpense'), value: prefix + global.AHStore.formatINR(summary.expenses) },
      { label: t('tileProfit'), value: prefix + global.AHStore.formatINR(summary.profit) }
    ], 'IDLE');
  }

  function handleCorrection(parsed) {
    var last = global.AHStore.getLastTrip();
    if (!last) {
      speakAndReply(global.AHReplies.format('no_data', {}, currentLang), null, 'IDLE');
      return;
    }
    var updated = global.AHStore.updateLastTripCategory(parsed.category, parsed.amount);
    if (!updated) {
      speakAndReply(global.AHReplies.format('no_data', {}, currentLang), null, 'IDLE');
      return;
    }
    vibrate(30);
    var prefix = t('currencyPrefix');
    var newProfit = global.AHStore.getTripProfit(updated);
    var msg = global.AHReplies.format('correction', {
      cat: catLabel(parsed.category),
      amt: parsed.amount,
      profit: newProfit
    }, currentLang);
    speakAndReply(msg, [
      { label: catLabel(parsed.category), value: prefix + global.AHStore.formatINR(parsed.amount) },
      { label: t('tileProfit'), value: prefix + global.AHStore.formatINR(newProfit) }
    ], 'IDLE');
  }

  function handlePendingIntent(parsed) {
    var note = parsed.route && parsed.route.from && parsed.route.to
      ? parsed.route.from + '-' + parsed.route.to
      : t('labelPending');
    global.AHStore.addPending(parsed.pending, note, parsed.date);
    vibrate(30);
    showToast(global.AHReplies.format('saved', {}, currentLang));
    var msg = global.AHReplies.format('pending', { amt: parsed.pending }, currentLang);
    speakAndReply(msg, [
      { label: t('labelPending'), value: t('currencyPrefix') + global.AHStore.formatINR(parsed.pending) }
    ], 'IDLE');
  }

  function handleNoiseError() {
    consecutiveFailures += 1;
    vibrate([60, 40, 60]);
    setMicState('error', t('micError'));

    if (consecutiveFailures >= 2) {
      consecutiveFailures = 0;
      setTimeout(function () {
        setMicState('idle');
        openKeypadForNewEntry(t('keypadReasonUnclear'));
      }, 450);
      return;
    }

    var msg = global.AHReplies.format('unclear_audio', {}, currentLang);
    setReply(msg);
    state = 'ERROR';
    global.AHReplies.speak(msg, currentLang);
    setTimeout(function () {
      setMicState('idle');
      if (state === 'ERROR') state = 'IDLE';
    }, 1200);
    focusBolo();
  }

  function handleNotUnderstood() {
    vibrate([60, 40, 60]);
    var msg = global.AHReplies.format('not_understood', {}, currentLang);
    setReply(msg);
    var examples = global.AHI18N ? global.AHI18N.getPack(currentLang).exampleChips : [];
    showChips(examples.map(function (ex) {
      return { label: ex, value: ex };
    }), function (item) {
      var input = $('bolo-input');
      input.value = item.value;
      prevBoloLen = item.value.length;
      clearChips();
      focusBolo();
    });
    state = 'IDLE';
    global.AHReplies.speak(msg, currentLang);
    focusBolo();
  }

  function applyParsedResult(parsed) {
    if (!parsed) {
      handleNotUnderstood();
      return;
    }

    if (parsed.status === 'needs_smart_mode') {
      var smartMsg = global.AHReplies.format('smart_mode_needed', {}, currentLang);
      setReply(smartMsg);
      global.AHReplies.speak(smartMsg, currentLang);
      openKeypadForNewEntry(smartMsg);
      return;
    }

    if (parsed.status === 'unclear_audio') {
      handleNoiseError();
      return;
    }

    if (parsed.status === 'not_understood') {
      consecutiveFailures = 0;
      handleNotUnderstood();
      return;
    }

    consecutiveFailures = 0;

    if (parsed.status === 'clarify' || parsed.needsCategory || parsed.needsDirection || parsed.needsPlace) {
      if (parsed.needsCategory) {
        askCategoryClarify(parsed.pendingAmount, parsed.route, parsed.date);
        return;
      }
      if (parsed.needsDirection) {
        askDirectionClarify(parsed.pendingAmount, parsed.route, parsed.date);
        return;
      }
      if (parsed.needsPlace && parsed.placeChoices && parsed.placeChoices.length > 1) {
        askPlaceClarify(parsed);
        return;
      }
    }

    switch (parsed.intent) {
      case 'delete':
        showDeleteConfirmCard();
        break;
      case 'query':
        handleQuery(parsed.query || 'month');
        break;
      case 'correct':
        if (!parsed.category && parsed.expenses && parsed.expenses.length) {
          parsed.category = parsed.expenses[0].category;
          parsed.amount = parsed.expenses[0].amount;
        } else if (!parsed.category && parsed.income) {
          parsed.category = 'bhada';
          parsed.amount = parsed.income;
        }
        handleCorrection(parsed);
        break;
      case 'pending':
        handlePendingIntent(parsed);
        break;
      case 'add_trip':
      case 'add_expense':
        showConfirmCard(parsed);
        break;
      default:
        handleNotUnderstood();
        break;
    }
  }

  async function callServerParse(text) {
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, 8000);

    try {
      var resp = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text, lang: currentLang }),
        signal: controller.signal
      });
      if (!resp.ok) {
        throw new Error('HTTP_' + resp.status);
      }
      var data = await resp.json();
      if (!data || typeof data.intent !== 'string') {
        throw new Error('BAD_JSON');
      }
      data.status = 'ok';
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function processTranscript(text) {
    var clean = String(text || '').trim();
    if (!clean) {
      handleNoiseError();
      return;
    }

    state = 'PARSING';
    setMicState('processing');
    clearChips();

    var parsed = null;
    if (llmAvailable) {
      try {
        parsed = await callServerParse(clean);
      } catch (_err) {
        parsed = global.AHParser.parse(clean, currentLang);
      }
    } else {
      parsed = global.AHParser.parse(clean, currentLang);
    }

    setMicState('idle');
    applyParsedResult(parsed);
  }

  function submitText(rawText) {
    var text = String(rawText || '').trim();
    var now = Date.now();

    if (text && text === lastSubmittedText && now - lastSubmittedAt < 2000) {
      return;
    }
    if (state === 'PARSING' && now - lastSubmittedAt < 2000) {
      return;
    }

    lastSubmittedText = text;
    lastSubmittedAt = now;

    if (dictationTimer) {
      clearTimeout(dictationTimer);
      dictationTimer = null;
    }

    var boloInput = $('bolo-input');
    boloInput.value = '';
    prevBoloLen = 0;

    global.AHReplies.stopSpeaking();
    $('transcript-box').textContent = text;

    if (state === 'AWAIT_CONFIRM_SAVE' || state === 'AWAIT_CONFIRM_DELETE') {
      var yn = global.AHParser.classifyYesNoSkip(text);
      if (yn === 'yes') {
        handleConfirmYes();
        return;
      }
      if (yn === 'no') {
        handleConfirmNo();
        return;
      }
      hideConfirmCard();
      pendingDraft = null;
    }

    if (state === 'AWAIT_PARKING') {
      handleAwaitParkingInput(text);
      return;
    }

    if (state === 'AWAIT_CLARIFY') {
      handleAwaitClarifyInput(text);
      return;
    }

    processTranscript(text);
  }

  // Keypad helpers
  function updateKeypadDisplay() {
    var num = parseInt(keypadValue || '0', 10) || 0;
    $('keypad-amount-display').textContent = t('currencyPrefix') + global.AHStore.formatINR(num);

    var chips = document.querySelectorAll('#keypad-categories .cat-chip');
    chips.forEach(function (chip) {
      chip.classList.toggle('active', chip.getAttribute('data-cat') === keypadCategory);
    });
  }

  function openKeypadForNewEntry(reason) {
    keypadMode = 'entry';
    keypadEditTarget = null;
    keypadCategory = 'diesel';
    keypadValue = '0';
    $('keypad-reason').textContent = reason || t('keypadReasonTap');
    updateKeypadDisplay();
    showScreen('screen-keypad');
  }

  function openKeypadForDraftEdit(editType, expIndex, currentAmount) {
    keypadMode = 'edit_draft';
    keypadEditTarget = { editType: editType, expIndex: expIndex };
    keypadCategory = editType === 'income' ? 'bhada' : (['diesel', 'toll', 'parking', 'bhada'].indexOf(editType) !== -1 ? editType : 'diesel');
    keypadValue = String(Math.round(Number(currentAmount) || 0));
    var targetLabel = editType === 'income' ? catLabel('bhada') : catLabel(editType);
    $('keypad-reason').textContent = t('keypadFixAmount', { cat: targetLabel });
    updateKeypadDisplay();
    showScreen('screen-keypad');
  }

  function handleKeypadSave() {
    var amt = parseInt(keypadValue || '0', 10) || 0;
    if (amt <= 0) {
      vibrate([60, 40, 60]);
      $('keypad-reason').textContent = t('keypadZeroError');
      return;
    }

    if (keypadMode === 'edit_draft' && pendingDraft && keypadEditTarget) {
      if (keypadEditTarget.editType === 'income' || keypadCategory === 'bhada') {
        pendingDraft.income = amt;
      } else if (keypadEditTarget.expIndex >= 0 && pendingDraft.expenses[keypadEditTarget.expIndex]) {
        pendingDraft.expenses[keypadEditTarget.expIndex].amount = amt;
        pendingDraft.expenses[keypadEditTarget.expIndex].category = keypadCategory;
      }
      showScreen('screen-main');
      showConfirmCard(pendingDraft);
      return;
    }

    var trip;
    if (keypadCategory === 'bhada') {
      trip = global.AHStore.addTrip({
        route: null,
        income: amt,
        expenses: [],
        date: global.AHStore.getLocalIsoDate(0)
      });
    } else {
      trip = global.AHStore.addTrip({
        route: null,
        income: 0,
        expenses: [{ category: keypadCategory, amount: amt }],
        date: global.AHStore.getLocalIsoDate(0)
      });
    }

    vibrate(30);
    showScreen('screen-main');
    var savedLabel = global.AHReplies.format('saved', {}, currentLang);
    showToast(savedLabel);
    var prefix = t('currencyPrefix');
    var readBack = catLabel(keypadCategory) + ' ' + amt + ' ' + t('rupeesWord') + '. ' + savedLabel;
    speakAndReply(readBack, [
      { label: catLabel(keypadCategory), value: prefix + global.AHStore.formatINR(amt) }
    ], 'IDLE');
    activeTrip = trip;
  }

  // SpeechRecognition + Web Audio reactive mic level
  var micAudioCtx = null;
  var micAnalyser = null;
  var micStream = null;
  var micRafId = null;

  function startMicVisualizer() {
    if (!global.navigator || !global.navigator.mediaDevices || !global.navigator.mediaDevices.getUserMedia) {
      return;
    }
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return;

    // Create AudioContext synchronously inside user gesture so browser doesn't suspend it
    try {
      micAudioCtx = new AudioCtx();
      if (micAudioCtx.state === 'suspended') {
        micAudioCtx.resume().catch(function () {});
      }
    } catch (_err) {
      return;
    }

    global.navigator.mediaDevices.getUserMedia({ audio: true })
      .then(function (stream) {
        if (!isListening || !micAudioCtx) {
          stream.getTracks().forEach(function (t) { t.stop(); });
          return;
        }
        micStream = stream;
        if (micAudioCtx.state === 'suspended') {
          micAudioCtx.resume().catch(function () {});
        }
        var source = micAudioCtx.createMediaStreamSource(stream);
        micAnalyser = micAudioCtx.createAnalyser();
        micAnalyser.fftSize = 256;
        micAnalyser.smoothingTimeConstant = 0.5;
        source.connect(micAnalyser);

        var dataArray = new Uint8Array(micAnalyser.fftSize);
        var btn = $('mic-btn');

        function tick() {
          if (!isListening || !micAnalyser) return;
          micAnalyser.getByteTimeDomainData(dataArray);
          var sumSq = 0;
          for (var i = 0; i < dataArray.length; i++) {
            var v = (dataArray[i] - 128) / 128;
            sumSq += v * v;
          }
          var rms = Math.sqrt(sumSq / dataArray.length);
          var level = Math.min(1, Math.max(0, (rms - 0.01) * 5));
          if (btn) btn.style.setProperty('--mic-level', level.toFixed(3));
          micRafId = global.requestAnimationFrame(tick);
        }
        tick();
      })
      .catch(function () {
        // Graceful fallback
      });
  }

  function stopMicVisualizer() {
    if (micRafId) {
      global.cancelAnimationFrame(micRafId);
      micRafId = null;
    }
    if (micStream) {
      micStream.getTracks().forEach(function (t) { t.stop(); });
      micStream = null;
    }
    if (micAudioCtx) {
      try { micAudioCtx.close(); } catch (_err) {}
      micAudioCtx = null;
    }
    micAnalyser = null;
    var btn = $('mic-btn');
    if (btn) btn.style.setProperty('--mic-level', '0');
  }

  var wisprPromptedThisSession = false;

  function isWisprDetected() {
    try {
      return global.localStorage.getItem('ah_wispr_detected') === '1';
    } catch (_e) {
      return false;
    }
  }

  function markWisprDetected() {
    try {
      global.localStorage.setItem('ah_wispr_detected', '1');
    } catch (_e) {}
  }

  function clearSilenceTimers() {
    if (silencePromptTimer) {
      clearTimeout(silencePromptTimer);
      silencePromptTimer = null;
    }
    if (silenceStopTimer) {
      clearTimeout(silenceStopTimer);
      silenceStopTimer = null;
    }
  }

  function startListening() {
    if (!SpeechRecognition) {
      setMicState('disabled');
      return;
    }
    if (isListening && recognition) {
      try {
        recognition.stop();
      } catch (_err) {}
      return;
    }

    global.AHReplies.stopSpeaking();
    recognition = new SpeechRecognition();
    recognition.lang = global.AHReplies.getSpeechLocale(currentLang);
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    var finalTranscript = '';

    recognition.onstart = function () {
      isListening = true;
      setMicState('listening');
      startMicVisualizer();
      clearSilenceTimers();
      silencePromptTimer = setTimeout(function () {
        if (isListening) {
          var sMsg = global.AHReplies.format('silence', {}, currentLang);
          setReply(sMsg);
          global.AHReplies.speak(sMsg, currentLang);
        }
      }, 6000);
      silenceStopTimer = setTimeout(function () {
        if (isListening && recognition) {
          try {
            recognition.stop();
          } catch (_err) {}
        }
      }, 15000);
    };

    recognition.onresult = function (event) {
      clearSilenceTimers();
      var interim = '';
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var res = event.results[i];
        if (res.isFinal) {
          finalTranscript += res[0].transcript + ' ';
        } else {
          interim += res[0].transcript;
        }
      }
      var display = (finalTranscript + interim).trim();
      if (display) {
        $('transcript-box').textContent = display;
      }
    };

    recognition.onerror = function (event) {
      clearSilenceTimers();
      isListening = false;
      stopMicVisualizer();
      var errType = event && event.error;
      if (errType === 'not-allowed' || errType === 'service-not-allowed') {
        var deniedMsg = global.AHReplies.format('mic_denied', {}, currentLang);
        setReply(deniedMsg);
        setMicState('error', t('micError'));
        setTimeout(function () { setMicState('idle'); }, 1500);
        focusBolo();
        return;
      }
      if (errType === 'network') {
        setReply(t('offlineSpeechError'));
        setMicState('error', t('micError'));
        setTimeout(function () { setMicState('idle'); }, 1500);
        focusBolo();
        return;
      }
      if (errType === 'no-speech' || errType === 'aborted') {
        setMicState('idle');
        return;
      }
      setMicState('idle');
    };

    recognition.onend = function () {
      clearSilenceTimers();
      isListening = false;
      stopMicVisualizer();
      if (finalTranscript.trim()) {
        submitText(finalTranscript.trim());
      } else {
        setMicState('idle');
      }
    };

    try {
      recognition.start();
    } catch (_err) {
      isListening = false;
      setMicState('idle');
    }
  }

  function renderOtherLanguages(filter) {
    var list = $('other-lang-list');
    var q = String(filter || '').toLowerCase().trim();
    list.innerHTML = '';

    OTHER_LANGUAGES.forEach(function (langObj) {
      if (q && langObj.name.toLowerCase().indexOf(q) === -1 && langObj.native.toLowerCase().indexOf(q) === -1) {
        return;
      }
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'other-lang-item';

      var nat = document.createElement('span');
      nat.textContent = langObj.native;

      var sub = document.createElement('span');
      sub.className = 'other-lang-sub';
      sub.textContent = langObj.name;

      btn.appendChild(nat);
      btn.appendChild(sub);
      btn.addEventListener('click', function () {
        selectLanguage(langObj.code);
      });
      list.appendChild(btn);
    });
  }

  function selectLanguage(code) {
    global.AHStore.setLang(code);
    applyLangUI(code);
    $('lang-other-panel').classList.add('hidden');
    $('lang-primary-panel').classList.remove('hidden');

    // Clear stale reply/chips from a previous language when switching
    setReply('');
    clearChips();
    hideConfirmCard();

    if (!global.AHStore.isSetupDone()) {
      $('setup-card').classList.remove('hidden');
    } else {
      showScreen('screen-main');
    }
  }

  function dismissSetupCard() {
    global.AHStore.setSetupDone();
    $('setup-card').classList.add('hidden');
    showScreen('screen-main');
  }

  async function fetchConfig() {
    try {
      var res = await fetch('/api/config');
      if (!res.ok) throw new Error('config error');
      var cfg = await res.json();
      llmAvailable = Boolean(cfg && cfg.llm);
    } catch (_err) {
      llmAvailable = false;
    }
    $('smart-mode-badge').classList.toggle('hidden', llmAvailable);
  }

  function wireEvents() {
    document.querySelectorAll('.lang-choice').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectLanguage(btn.getAttribute('data-lang'));
      });
    });

    $('open-other-langs-btn').addEventListener('click', function () {
      $('lang-primary-panel').classList.add('hidden');
      $('lang-other-panel').classList.remove('hidden');
      $('lang-search-input').value = '';
      renderOtherLanguages('');
      $('lang-search-input').focus();
    });

    $('close-other-langs-btn').addEventListener('click', function () {
      $('lang-other-panel').classList.add('hidden');
      $('lang-primary-panel').classList.remove('hidden');
    });

    $('lang-search-input').addEventListener('input', function (ev) {
      renderOtherLanguages(ev.target.value);
    });

    $('setup-done-btn').addEventListener('click', function () {
      markWisprDetected();
      dismissSetupCard();
    });

    $('lang-chip-btn').addEventListener('click', function () {
      $('lang-other-panel').classList.add('hidden');
      $('lang-primary-panel').classList.remove('hidden');
      showScreen('screen-language');
    });

    var boloInput = $('bolo-input');
    boloInput.addEventListener('input', function () {
      var val = boloInput.value;
      var delta = val.length - prevBoloLen;
      prevBoloLen = val.length;

      if (delta >= 6) {
        markWisprDetected();
        if (dictationTimer) clearTimeout(dictationTimer);
        dictationTimer = setTimeout(function () {
          if (boloInput.value.trim()) {
            submitText(boloInput.value);
          }
        }, 1200);
      } else if (!val.trim() && dictationTimer) {
        clearTimeout(dictationTimer);
        dictationTimer = null;
      }
    });

    boloInput.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        submitText(boloInput.value);
      }
    });

    $('send-btn').addEventListener('click', function () {
      submitText(boloInput.value);
    });

    $('mic-btn').addEventListener('click', function () {
      if (!isWisprDetected()) {
        setReply('Wispr Flow not detected. Download Wispr Flow to dictate hands-free.');
        showChips([
          { label: 'Download Wispr Flow', value: 'download_wispr' },
          { label: 'I have Wispr Flow', value: 'have_wispr' }
        ], function (item) {
          clearChips();
          if (item.value === 'download_wispr') {
            global.open('https://wisprflow.ai/download', '_blank', 'noopener,noreferrer');
          } else {
            markWisprDetected();
            setReply('Hold your Wispr Flow key and speak into the Bolo box.');
            focusBolo();
          }
        });
        return;
      }
      setReply('Hold your Wispr Flow key and speak into the Bolo box.');
      focusBolo();
    });

    $('haan-btn').addEventListener('click', handleConfirmYes);
    $('nahi-btn').addEventListener('click', handleConfirmNo);

    $('open-dashboard-btn').addEventListener('click', function () {
      global.AHDashboard.render();
      showScreen('screen-dashboard');
    });

    $('open-keypad-btn').addEventListener('click', function () {
      openKeypadForNewEntry(t('keypadReasonTap'));
    });

    document.querySelectorAll('#keypad-categories .cat-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        keypadCategory = chip.getAttribute('data-cat');
        updateKeypadDisplay();
      });
    });

    document.querySelectorAll('#screen-keypad .key-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-key');
        if (key === 'back') {
          keypadValue = keypadValue.length > 1 ? keypadValue.slice(0, -1) : '0';
        } else {
          if (keypadValue === '0') {
            keypadValue = key === '00' ? '0' : key;
          } else if (keypadValue.length < 7) {
            keypadValue += key;
          }
        }
        updateKeypadDisplay();
      });
    });

    $('keypad-save-btn').addEventListener('click', handleKeypadSave);
    $('keypad-back-btn').addEventListener('click', function () {
      showScreen('screen-main');
    });

    // Logout buttons — both reset state and show auth overlay
    var logoutBtn = $('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        global.AHReplies.stopSpeaking();
        global.AHAuth.logout();
        state = 'IDLE';
        clearChips();
        hideConfirmCard();
        setReply('');
        $('transcript-box').textContent = '';
      });
    }

    var dashLogoutBtn = $('dash-logout-btn');
    if (dashLogoutBtn) {
      dashLogoutBtn.addEventListener('click', function () {
        global.AHReplies.stopSpeaking();
        global.AHAuth.logout();
        state = 'IDLE';
        clearChips();
        hideConfirmCard();
        setReply('');
        $('transcript-box').textContent = '';
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    // Dashboard and event wiring happen immediately (before auth)
    global.AHDashboard.init(
      function () { showScreen('screen-main'); },
      function () { showToast(t('demoRestored')); }
    );
    wireEvents();
    fetchConfig();

    // Auth gates the rest of boot: session restore → show app, or show overlay
    global.AHAuth.init(function (username) {
      // Called after successful login, register, or session restore
      global.AHStore.getTrips(); // seed demo data for this user
      if (global.AHStore.isStorageBlocked()) {
        $('storage-warning').classList.remove('hidden');
      }

      var savedLang = global.AHStore.getLang();
      if (!savedLang) {
        applyLangUI('hinglish');
        showScreen('screen-language');
      } else {
        applyLangUI(savedLang);
        showScreen('screen-main');
      }
    });
  });
})(window);
