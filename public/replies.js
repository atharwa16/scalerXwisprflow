(function (global) {
  'use strict';

  var SPEECH_LOCALE_MAP = {
    hi: 'hi-IN',
    mr: 'mr-IN',
    kn: 'kn-IN',
    en: 'en-IN',
    hinglish: 'hi-IN',
    ta: 'ta-IN',
    te: 'te-IN',
    gu: 'gu-IN',
    bn: 'bn-IN',
    pa: 'pa-IN',
    ml: 'ml-IN',
    or: 'or-IN',
    as: 'as-IN',
    ur: 'ur-IN',
    bho: 'hi-IN',
    raj: 'hi-IN',
    mai: 'hi-IN'
  };

  function getTemplatesFor(lang) {
    if (global.AHI18N) {
      return global.AHI18N.getPack(lang).replies;
    }
    return {};
  }

  function format(eventName, vars, lang) {
    var table = getTemplatesFor(lang);
    var fallback = global.AHI18N ? global.AHI18N.STRINGS.hinglish.replies : {};
    var template = table[eventName] || fallback[eventName] || '';
    var data = vars || {};
    return template.replace(/\{(\w+)\}/g, function (_m, key) {
      return data[key] !== undefined && data[key] !== null ? String(data[key]) : '';
    });
  }

  function stripNumberCommas(text) {
    var out = String(text || '');
    while (/(\d),(\d)/.test(out)) {
      out = out.replace(/(\d),(\d)/g, '$1$2');
    }
    return out;
  }

  function stopSpeaking() {
    if (global.speechSynthesis && typeof global.speechSynthesis.cancel === 'function') {
      try {
        global.speechSynthesis.cancel();
      } catch (_err) {}
    }
  }

  function speak(text, lang, onEnd) {
    if (!text || !global.speechSynthesis || typeof global.SpeechSynthesisUtterance === 'undefined') {
      if (onEnd) onEnd();
      return;
    }

    try {
      stopSpeaking();
      var locale = SPEECH_LOCALE_MAP[lang] || 'hi-IN';
      var langPrefix = locale.split('-')[0].toLowerCase();
      var voices = global.speechSynthesis.getVoices ? global.speechSynthesis.getVoices() : [];
      var matchedVoice = null;

      for (var i = 0; i < voices.length; i++) {
        if ((voices[i].lang || '').toLowerCase().indexOf(langPrefix) === 0) {
          matchedVoice = voices[i];
          break;
        }
      }

      var cleanText = stripNumberCommas(text);
      var spokenText = cleanText;

      if (voices.length > 0 && !matchedVoice) {
        var nums = cleanText.match(/\d+/g);
        if (!nums || !nums.length) {
          if (onEnd) onEnd();
          return;
        }
        spokenText = nums.join(', ');
      }

      var utter = new global.SpeechSynthesisUtterance(spokenText);
      utter.lang = matchedVoice ? matchedVoice.lang : locale;
      if (matchedVoice) utter.voice = matchedVoice;
      utter.rate = 0.95;
      utter.onend = function () {
        if (onEnd) onEnd();
      };
      utter.onerror = function () {
        if (onEnd) onEnd();
      };
      global.speechSynthesis.speak(utter);
    } catch (_err) {
      if (onEnd) onEnd();
    }
  }

  function getSpeechLocale(lang) {
    return SPEECH_LOCALE_MAP[lang] || 'hi-IN';
  }

  global.AHReplies = {
    get TEMPLATES() {
      return global.AHI18N ? global.AHI18N.STRINGS : {};
    },
    format: format,
    speak: speak,
    stopSpeaking: stopSpeaking,
    getSpeechLocale: getSpeechLocale
  };
})(window);
