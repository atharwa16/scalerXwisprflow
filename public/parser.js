(function (global) {
  'use strict';

  var CITIES = [
    'Nashik', 'Pune', 'Mumbai', 'Surat', 'Kolhapur', 'Nagpur', 'Raipur',
    'Indore', 'Bhopal', 'Delhi', 'Jaipur', 'Ahmedabad', 'Rajkot', 'Thane',
    'Kalyan', 'Panvel', 'Satara', 'Sangli', 'Solapur', 'Aurangabad', 'Jalgaon',
    'Dhule', 'Amravati', 'Akola', 'Nanded', 'Latur', 'Vapi', 'Valsad',
    'Bharuch', 'Vadodara', 'Anand', 'Gandhinagar', 'Mehsana', 'Jamnagar',
    'Bhavnagar', 'Junagadh', 'Morbi', 'Udaipur', 'Jodhpur', 'Kota', 'Ajmer',
    'Bikaner', 'Alwar', 'Gurugram', 'Faridabad', 'Noida', 'Ghaziabad',
    'Meerut', 'Agra', 'Mathura', 'Aligarh', 'Kanpur', 'Lucknow', 'Varanasi',
    'Prayagraj', 'Gorakhpur', 'Bareilly', 'Moradabad', 'Jhansi', 'Gwalior',
    'Jabalpur', 'Ujjain', 'Dewas', 'Ratlam', 'Sagar', 'Rewa', 'Bilaspur',
    'Bhilai', 'Durg', 'Korba', 'Bengaluru', 'Mysuru', 'Hubballi', 'Dharwad',
    'Belagavi', 'Mangaluru', 'Kalaburagi', 'Davanagere', 'Ballari', 'Tumakuru',
    'Hosur', 'Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem',
    'Erode', 'Tiruppur', 'Vellore', 'Hyderabad', 'Warangal', 'Nizamabad',
    'Vijayawada', 'Visakhapatnam', 'Guntur', 'Tirupati', 'Kurnool', 'Nellore',
    'Patna', 'Gaya', 'Muzaffarpur', 'Ranchi', 'Jamshedpur', 'Dhanbad',
    'Kolkata', 'Howrah', 'Durgapur', 'Asansol', 'Siliguri', 'Bhubaneswar',
    'Cuttack', 'Rourkela', 'Chandigarh', 'Ludhiana', 'Amritsar', 'Jalandhar',
    'Patiala', 'Panipat', 'Karnal', 'Ambala', 'Rohtak', 'Sonipat',
    'Haridwar', 'Dehradun', 'Roorkee', 'Bhiwandi', 'Vasai', 'Pimpri',
    'Chinchwad', 'Ahmednagar', 'Ratnagiri', 'Baramati', 'Wardha', 'Yavatmal'
  ];

  var CITY_ALIASES = {
    bombay: 'Mumbai',
    poona: 'Pune',
    bangalore: 'Bengaluru',
    mysore: 'Mysuru',
    belgaum: 'Belagavi',
    mangalore: 'Mangaluru',
    hubli: 'Hubballi',
    baroda: 'Vadodara',
    gurgaon: 'Gurugram',
    allahabad: 'Prayagraj',
    benaras: 'Varanasi',
    banaras: 'Varanasi',
    madras: 'Chennai',
    calcutta: 'Kolkata',
    trichy: 'Tiruchirappalli',
    vizag: 'Visakhapatnam',
    'नाशिक': 'Nashik',
    'नासिक': 'Nashik',
    'पुणे': 'Pune',
    'मुंबई': 'Mumbai',
    'सूरत': 'Surat',
    'कोल्हापुर': 'Kolhapur',
    'नागपुर': 'Nagpur',
    'रायपुर': 'Raipur',
    'इंदौर': 'Indore',
    'भोपाल': 'Bhopal',
    'दिल्ली': 'Delhi',
    'जयपुर': 'Jaipur',
    'अहमदाबाद': 'Ahmedabad',
    'राजकोट': 'Rajkot',
    'ठाणे': 'Thane',
    'बेंगलुरु': 'Bengaluru',
    'चेन्नई': 'Chennai',
    'हैदराबाद': 'Hyderabad',
    'कोलकाता': 'Kolkata',
    'पटना': 'Patna',
    'लखनऊ': 'Lucknow',
    'वाराणसी': 'Varanasi',
    'आगरा': 'Agra',
    'कानपुर': 'Kanpur',
    'चंडीगढ़': 'Chandigarh',
    'उदयपुर': 'Udaipur',
    'जोधपुर': 'Jodhpur',
    'वडोदरा': 'Vadodara',
    'ग्वालियर': 'Gwalior',
    'जबलपुर': 'Jabalpur',
    'रांची': 'Ranchi'
  };

  var YES_WORDS = [
    'haan', 'han', 'ha', 'ji', 'ji haan', 'theek hai', 'thik hai', 'sahi',
    'yes', 'yeah', 'ok', 'okay', 'hoy', 'ho', 'houdu',
    'हाँ', 'हां', 'हा', 'जी', 'जी हाँ', 'ठीक है', 'सही', 'होय', 'हो', 'ಹೌದು'
  ];

  var NO_WORDS = [
    'nahi', 'nahin', 'na', 'no', 'galat', 'nako', 'illa', 'cancel',
    'नहीं', 'नही', 'ना', 'गलत', 'नको', 'ಇಲ್ಲ'
  ];

  var SKIP_WORDS = [
    'koi nahi', 'nahi hua', 'skip', 'chhodo', 'none',
    'कोई नहीं', 'नहीं हुआ', 'छोड़ो', 'ಏನೂ ಇಲ್ಲ'
  ];

  var INCOME_WORDS = [
    'bhada', 'bhaada', 'kiraya', 'freight', 'fare', 'mila', 'mile', 'received', 'aaya', 'kamaya', 'earned',
    'भाड़ा', 'भाडा', 'किराया', 'मिला', 'आया', 'कमाया'
  ];
  var DIESEL_WORDS = ['diesel', 'dizel', 'fuel', 'petrol', 'डीजल', 'डीज़ल', 'पेट्रोल'];
  var TOLL_WORDS = ['toll', 'tol', 'fastag', 'टोल'];
  var PARKING_WORDS = ['parking', 'park', 'पार्किंग'];
  var CHALLAN_WORDS = ['challan', 'chalan', 'fine', 'चालान'];
  var REPAIR_WORDS = ['repair', 'service', 'puncture', 'tyre', 'tire', 'रिपेयर', 'टायर'];
  var FOOD_WORDS = ['khana', 'food', 'chai', 'nashta', 'खाना'];
  var PENDING_WORDS = ['baaki', 'baki', 'pending', 'udhaar', 'udhar', 'abhi nahi mila', 'बाकी', 'उधार'];
  var QUERY_WORDS = [
    'kitna', 'kamaya', 'mahine', 'aaj', 'profit', 'munafa', 'route', 'zyada', 'jyada',
    'total', 'kamai', 'best', 'profitable', 'month', 'monthly', 'earn', 'earned',
    'today', 'how much', 'summary', 'income',
    'कितना', 'कमाया', 'महीने', 'महीना', 'मुनाफा', 'मुनाफ़ा', 'कमाई', 'रूट', 'आज', 'फायदेमंद'
  ];
  var DELETE_WORDS = ['delete', 'hatao', 'hata do', 'mita do', 'remove', 'हटाओ', 'हटा दो', 'डिलीट'];
  var CORRECT_WORDS = [
    'tha', 'badlo', 'theek karo', 'thik karo', 'galat', 'correct', 'was', 'change', 'update', 'fix',
    'था', 'बदलो', 'गलत', 'ठीक करो'
  ];
  var PAID_VERBS = ['diye', 'diya', 'lagaye', 'kharcha', 'bhara', 'paid', 'spent', 'दिए', 'दिया', 'खर्चा', 'भरा'];

  var NUMBER_WORDS = {
    ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
    chhe: 6, chah: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10,
    gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15,
    solah: 16, satrah: 17, atharah: 18, unnis: 19,
    bees: 20, pachees: 25, tees: 30, chalis: 40, chaalis: 40,
    pachas: 50, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90,
    'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5,
    'छह': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
    'बीस': 20, 'तीस': 30, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90
  };

  var MULTIPLIER_WORDS = {
    sau: 100,
    hazaar: 1000,
    hajar: 1000,
    lakh: 100000,
    'सौ': 100,
    'हजार': 1000,
    'हज़ार': 1000,
    'लाख': 100000
  };

  var FRACTION_PREFIXES = {
    saade: 0.5,
    sade: 0.5,
    dedh: 1.5,
    dhai: 2.5,
    sawa: 1.25,
    'साढ़े': 0.5,
    'डेढ़': 1.5,
    'ढाई': 2.5,
    'सवा': 1.25
  };

  function convertNativeDigits(text) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i);
      if (code >= 0x0966 && code <= 0x096F) {
        out += String(code - 0x0966);
      } else if (code >= 0x0CE6 && code <= 0x0CEF) {
        out += String(code - 0x0CE6);
      } else {
        out += text[i];
      }
    }
    return out;
  }

  function hasUnsupportedNonHindiScript(text, lang) {
    // Kannada, Tamil, Telugu, Gujarati, Bengali, Gurmukhi, Malayalam, Odia, Arabic/Urdu
    if (/[\u0980-\u0DFF\u0600-\u06FF]/.test(text)) {
      return true;
    }
    // Devanagari used when Marathi is active and no Hindi/Marathi rule keywords match
    if (lang === 'mr' && /[\u0900-\u097F]/.test(text)) {
      var cleaned = cleanText(text);
      var hasAny = containsAnyPhrase(cleaned, YES_WORDS) ||
        containsAnyPhrase(cleaned, NO_WORDS) ||
        containsAnyPhrase(cleaned, SKIP_WORDS) ||
        containsAnyPhrase(cleaned, INCOME_WORDS.concat(DIESEL_WORDS, TOLL_WORDS, PARKING_WORDS, PENDING_WORDS, QUERY_WORDS, DELETE_WORDS, CORRECT_WORDS, PAID_VERBS));
      if (!hasAny) return true;
    }
    return false;
  }

  function cleanText(raw) {
    var s = String(raw || '').toLowerCase().trim();
    s = convertNativeDigits(s);
    s = s.replace(/₹/g, ' ');
    s = s.replace(/(\d),(\d)/g, '$1$2');
    s = s.replace(/(\d),(\d)/g, '$1$2');
    s = s.replace(/\b(?:rs\.?|rupaye|rupaya|rupees|rupee)\b/gi, ' ');
    s = s.replace(/(?:रुपये|रुपए|रु\.?)/g, ' ');
    s = s.replace(/[।]/g, '.');
    s = s.replace(/\/-/g, ' ');
    s = s.replace(/\s+/g, ' ').trim();
    return s;
  }

  function replaceSpokenNumberWords(text) {
    var protectedText = text
      .replace(/\bhata\s+do\b/g, 'hatado_tok')
      .replace(/\bmita\s+do\b/g, 'mitado_tok');

    var tokens = protectedText.split(/\s+/);
    var result = [];
    var i = 0;

    function isNumToken(tok) {
      var clean = tok.replace(/[.,!?;:]/g, '');
      return Object.prototype.hasOwnProperty.call(NUMBER_WORDS, clean) ||
        Object.prototype.hasOwnProperty.call(MULTIPLIER_WORDS, clean) ||
        Object.prototype.hasOwnProperty.call(FRACTION_PREFIXES, clean);
    }

    while (i < tokens.length) {
      var rawTok = tokens[i];
      var tok = rawTok.replace(/[.,!?;:]/g, '');
      var trail = rawTok.slice(tok.length);

      if (!isNumToken(rawTok)) {
        result.push(rawTok);
        i++;
        continue;
      }

      var span = [];
      var j = i;
      while (j < tokens.length && isNumToken(tokens[j])) {
        span.push(tokens[j].replace(/[.,!?;:]/g, ''));
        trail = tokens[j].slice(span[span.length - 1].length);
        j++;
      }

      var total = 0;
      var current = 0;
      var k = 0;
      while (k < span.length) {
        var w = span[k];
        if (w === 'saade' || w === 'sade' || w === 'साढ़े') {
          var nextW = span[k + 1];
          if (nextW && Object.prototype.hasOwnProperty.call(NUMBER_WORDS, nextW)) {
            current += NUMBER_WORDS[nextW] + 0.5;
            k += 2;
            continue;
          }
        }
        if (Object.prototype.hasOwnProperty.call(FRACTION_PREFIXES, w) && w !== 'saade' && w !== 'sade' && w !== 'साढ़े') {
          current += FRACTION_PREFIXES[w];
          k++;
          continue;
        }
        if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, w)) {
          current += NUMBER_WORDS[w];
          k++;
          continue;
        }
        if (Object.prototype.hasOwnProperty.call(MULTIPLIER_WORDS, w)) {
          var mult = MULTIPLIER_WORDS[w];
          if (current === 0) current = 1;
          total += current * mult;
          current = 0;
          k++;
          continue;
        }
        k++;
      }

      var value = Math.round(total + current);
      if (value > 0) {
        result.push(String(value) + trail);
      } else {
        for (var m = i; m < j; m++) result.push(tokens[m]);
      }
      i = j;
    }

    return result.join(' ')
      .replace(/\bhatado_tok\b/g, 'hata do')
      .replace(/\bmitado_tok\b/g, 'mita do');
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function containsWordOrPhrase(text, phrase) {
    var p = phrase.toLowerCase();
    if (/^[a-z0-9\s]+$/.test(p)) {
      var re = new RegExp('(?:^|\\s|[.,!?;:])' + escapeRegex(p) + '(?:$|\\s|[.,!?;:])', 'i');
      return re.test(text);
    }
    return text.indexOf(p) !== -1;
  }

  function containsAnyPhrase(text, list) {
    for (var i = 0; i < list.length; i++) {
      if (containsWordOrPhrase(text, list[i])) return true;
    }
    return false;
  }

  function classifyYesNoSkip(raw) {
    var cleaned = cleanText(raw);
    if (!cleaned) return null;
    var stripped = cleaned.replace(/[.,!?;:]/g, ' ').replace(/\s+/g, ' ').trim();
    if (containsAnyPhrase(stripped, SKIP_WORDS)) return 'skip';
    if (containsAnyPhrase(stripped, NO_WORDS)) return 'no';
    if (containsAnyPhrase(stripped, YES_WORDS)) return 'yes';
    return null;
  }

  function levenshtein(a, b) {
    var m = a.length;
    var n = b.length;
    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = [i];
    }
    for (var j = 0; j <= n; j++) {
      dp[0][j] = j;
    }
    for (var r = 1; r <= m; r++) {
      for (var c = 1; c <= n; c++) {
        var cost = a[r - 1] === b[c - 1] ? 0 : 1;
        dp[r][c] = Math.min(
          dp[r - 1][c] + 1,
          dp[r][c - 1] + 1,
          dp[r - 1][c - 1] + cost
        );
      }
    }
    return dp[m][n];
  }

  function matchCity(rawCandidate) {
    var raw = String(rawCandidate || '').toLowerCase().trim();
    if (Object.prototype.hasOwnProperty.call(CITY_ALIASES, raw)) {
      return { match: CITY_ALIASES[raw], choices: [] };
    }

    var word = raw
      .replace(/[^a-z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!word) return { match: null, choices: [] };

    word = word.replace(/\b(?:se|to|tak|gaya|gaye|gayi|jaana|jana|aaya|mein|me|from|via)\b/g, '').trim();
    if (!word) return { match: null, choices: [] };

    if (Object.prototype.hasOwnProperty.call(CITY_ALIASES, word)) {
      return { match: CITY_ALIASES[word], choices: [] };
    }

    for (var i = 0; i < CITIES.length; i++) {
      if (CITIES[i].toLowerCase() === word) {
        return { match: CITIES[i], choices: [] };
      }
    }

    if (word.length < 5) {
      return { match: null, choices: [] };
    }

    var bestDist = 3;
    var bestMatches = [];
    for (var j = 0; j < CITIES.length; j++) {
      var city = CITIES[j];
      if (city.length < 5) continue;
      var dist = levenshtein(word, city.toLowerCase());
      if (dist <= 2) {
        if (dist < bestDist) {
          bestDist = dist;
          bestMatches = [city];
        } else if (dist === bestDist && bestMatches.indexOf(city) === -1) {
          bestMatches.push(city);
        }
      }
    }

    if (bestMatches.length === 1) {
      return { match: bestMatches[0], choices: [] };
    }
    if (bestMatches.length > 1) {
      return { match: null, choices: bestMatches.slice(0, 2) };
    }
    return { match: null, choices: [] };
  }

  function extractRoute(text) {
    var patterns = [
      /\b(?:from\s+)?([a-z]{3,20})\s+se\s+([a-z]{3,20})\b/i,
      /\b(?:from\s+)?([a-z]{3,20})\s+to\s+([a-z]{3,20})\b/i,
      /\b([a-z]{3,20})\s*[-–]\s*([a-z]{3,20})\b/i,
      /\b([a-z]{3,20})\s+([a-z]{3,20})\s+tak\b/i,
      /([\u0900-\u097F]{2,20})\s+से\s+([\u0900-\u097F]{2,20})/
    ];

    for (var i = 0; i < patterns.length; i++) {
      var m = text.match(patterns[i]);
      if (m) {
        var resA = matchCity(m[1]);
        var resB = matchCity(m[2]);
        if (resA.choices.length > 1) {
          return { route: null, placeChoices: resA.choices, pendingSide: 'from', knownCity: resB.match || m[2] };
        }
        if (resB.choices.length > 1) {
          return { route: null, placeChoices: resB.choices, pendingSide: 'to', knownCity: resA.match || m[1] };
        }
        if (resA.match && resB.match && resA.match !== resB.match) {
          return { route: { from: resA.match, to: resB.match }, placeChoices: [] };
        }
      }
    }
    return { route: null, placeChoices: [] };
  }

  function keywordCategory(token) {
    var clean = token.replace(/[.,!?;:]/g, '').toLowerCase();
    if (INCOME_WORDS.indexOf(clean) !== -1) return 'bhada';
    if (DIESEL_WORDS.indexOf(clean) !== -1) return 'diesel';
    if (TOLL_WORDS.indexOf(clean) !== -1) return 'toll';
    if (PARKING_WORDS.indexOf(clean) !== -1) return 'parking';
    if (CHALLAN_WORDS.indexOf(clean) !== -1) return 'challan';
    if (REPAIR_WORDS.indexOf(clean) !== -1) return 'repair';
    if (FOOD_WORDS.indexOf(clean) !== -1) return 'food';
    return null;
  }

  function extractMoneyPairs(text) {
    var clauses = text.split(/[.,;]+|\b(?:aur|and)\b|\s+और\s+/i);
    var income = 0;
    var expenses = [];
    var uncategorizedAmounts = [];
    var allNumbers = [];

    clauses.forEach(function (clause) {
      var tokens = clause.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) return;

      for (var i = 0; i < tokens.length; i++) {
        var raw = tokens[i].replace(/[.,!?;:]/g, '');
        if (!/^\d+$/.test(raw)) continue;
        var amount = parseInt(raw, 10);
        if (!amount || amount <= 0) continue;
        allNumbers.push(amount);

        var bestCat = null;
        var bestDist = 999;
        for (var j = 0; j < tokens.length; j++) {
          var cat = keywordCategory(tokens[j]);
          if (!cat) continue;
          var dist = Math.abs(i - j);
          var score = j < i ? dist - 0.1 : dist;
          if (score < bestDist) {
            bestDist = score;
            bestCat = cat;
          }
        }

        if (bestCat === 'bhada') {
          income += amount;
        } else if (bestCat) {
          expenses.push({ category: bestCat, amount: amount });
        } else {
          uncategorizedAmounts.push(amount);
        }
      }
    });

    return {
      income: income > 0 ? income : null,
      expenses: expenses,
      uncategorizedAmounts: uncategorizedAmounts,
      allNumbers: allNumbers
    };
  }

  function detectCategoryWord(text) {
    var tokens = text.replace(/[.,!?;:]/g, ' ').split(/\s+/);
    for (var i = 0; i < tokens.length; i++) {
      var cat = keywordCategory(tokens[i]);
      if (cat) return cat;
    }
    return null;
  }

  function hasAnyKnownKeyword(text) {
    var all = INCOME_WORDS.concat(
      DIESEL_WORDS, TOLL_WORDS, PARKING_WORDS,
      CHALLAN_WORDS, REPAIR_WORDS, FOOD_WORDS,
      PENDING_WORDS, QUERY_WORDS, DELETE_WORDS,
      CORRECT_WORDS, PAID_VERBS
    );
    return containsAnyPhrase(text, all);
  }

  function extractDate(text) {
    if (containsWordOrPhrase(text, 'parso') || containsWordOrPhrase(text, 'परसों') || containsWordOrPhrase(text, 'day before yesterday')) {
      return global.AHStore.getLocalIsoDate(2);
    }
    if (containsWordOrPhrase(text, 'kal') || containsWordOrPhrase(text, 'कल') || containsWordOrPhrase(text, 'yesterday')) {
      return global.AHStore.getLocalIsoDate(1);
    }
    return global.AHStore.getLocalIsoDate(0);
  }

  function detectQueryType(text) {
    if (containsWordOrPhrase(text, 'route') || containsWordOrPhrase(text, 'best') || containsWordOrPhrase(text, 'profitable') || containsWordOrPhrase(text, 'zyada') || containsWordOrPhrase(text, 'jyada') || containsWordOrPhrase(text, 'रूट') || containsWordOrPhrase(text, 'फायदेमंद')) {
      return 'best_route';
    }
    if (containsAnyPhrase(text, PENDING_WORDS)) {
      return 'pending';
    }
    if (containsWordOrPhrase(text, 'aaj') || containsWordOrPhrase(text, 'today') || containsWordOrPhrase(text, 'आज')) {
      return 'today';
    }
    return 'month';
  }

  function parse(rawText, lang) {
    var original = String(rawText || '').trim();
    if (!original) {
      return { status: 'unclear_audio', intent: null };
    }

    if (hasUnsupportedNonHindiScript(original, lang)) {
      return { status: 'needs_smart_mode', intent: null };
    }

    var cleaned = cleanText(original);
    var withNumbers = replaceSpokenNumberWords(cleaned);
    var words = withNumbers.split(/\s+/).filter(Boolean);

    var money = extractMoneyPairs(withNumbers);
    var hasAmount = money.allNumbers.length > 0;
    var hasKeyword = hasAnyKnownKeyword(withNumbers);
    var routeResult = extractRoute(withNumbers);
    var date = extractDate(withNumbers);

    // Noise check
    if (words.length < 3 && !hasAmount && !hasKeyword) {
      return { status: 'unclear_audio', intent: null };
    }
    if (!hasAmount && !hasKeyword && !routeResult.route && !routeResult.placeChoices.length) {
      return { status: 'unclear_audio', intent: null };
    }

    // 1. delete
    if (containsAnyPhrase(withNumbers, DELETE_WORDS)) {
      return {
        status: 'ok',
        intent: 'delete',
        route: null,
        income: null,
        expenses: [],
        pending: null,
        date: date,
        query: null
      };
    }

    // 2. query (query words and no amount)
    if (containsAnyPhrase(withNumbers, QUERY_WORDS) && !hasAmount) {
      return {
        status: 'ok',
        intent: 'query',
        route: null,
        income: null,
        expenses: [],
        pending: null,
        date: date,
        query: detectQueryType(withNumbers)
      };
    }

    // 3. correct (category + amount + correct word)
    var categoryWord = detectCategoryWord(withNumbers);
    if (categoryWord && hasAmount && containsAnyPhrase(withNumbers, CORRECT_WORDS)) {
      var corrAmt = money.allNumbers[0];
      return {
        status: 'ok',
        intent: 'correct',
        category: categoryWord,
        amount: corrAmt,
        route: null,
        income: categoryWord === 'bhada' ? corrAmt : null,
        expenses: categoryWord !== 'bhada' ? [{ category: categoryWord, amount: corrAmt }] : [],
        pending: null,
        date: date,
        query: null
      };
    }

    // 4. pending (pending word + amount)
    if (containsAnyPhrase(withNumbers, PENDING_WORDS) && hasAmount) {
      return {
        status: 'ok',
        intent: 'pending',
        route: routeResult.route,
        income: null,
        expenses: [],
        pending: money.allNumbers[0],
        date: date,
        query: null
      };
    }

    // Place ambiguity check
    if (routeResult.placeChoices.length > 1) {
      return {
        status: 'clarify',
        intent: 'add_trip',
        needsPlace: true,
        placeChoices: routeResult.placeChoices,
        pendingSide: routeResult.pendingSide,
        knownCity: routeResult.knownCity,
        route: null,
        income: money.income,
        expenses: money.expenses,
        pending: null,
        date: date,
        query: null
      };
    }

    // 5. add_trip
    if (money.income !== null && (routeResult.route !== null || money.expenses.length > 0 || containsAnyPhrase(withNumbers, INCOME_WORDS))) {
      return {
        status: 'ok',
        intent: 'add_trip',
        route: routeResult.route,
        income: money.income,
        expenses: money.expenses,
        pending: null,
        date: date,
        query: null
      };
    }

    // 6. add_expense
    if (money.expenses.length > 0) {
      return {
        status: 'ok',
        intent: 'add_expense',
        route: routeResult.route,
        income: null,
        expenses: money.expenses,
        pending: null,
        date: date,
        query: null
      };
    }

    // Ambiguous amounts
    if (money.uncategorizedAmounts.length > 0) {
      var amt = money.uncategorizedAmounts[0];
      if (containsAnyPhrase(withNumbers, PAID_VERBS)) {
        return {
          status: 'clarify',
          intent: 'add_expense',
          needsCategory: true,
          pendingAmount: amt,
          route: routeResult.route,
          income: null,
          expenses: [],
          pending: null,
          date: date,
          query: null
        };
      }
      return {
        status: 'clarify',
        intent: 'add_expense',
        needsDirection: true,
        pendingAmount: amt,
        route: routeResult.route,
        income: null,
        expenses: [],
        pending: null,
        date: date,
        query: null
      };
    }

    return { status: 'not_understood', intent: null };
  }

  global.AHParser = {
    parse: parse,
    classifyYesNoSkip: classifyYesNoSkip,
    detectCategoryWord: detectCategoryWord,
    cleanText: cleanText,
    replaceSpokenNumberWords: replaceSpokenNumberWords,
    matchCity: matchCity
  };
})(window);
