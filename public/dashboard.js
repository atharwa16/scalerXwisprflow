(function (global) {
  'use strict';

  var currentPeriod = 'month';
  var expandedTripId = null;

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function activeLang() {
    return global.AHStore.getLang() || 'hi';
  }

  function t(key, vars) {
    return global.AHI18N ? global.AHI18N.t(key, activeLang(), vars) : key;
  }

  function catLabel(cat) {
    return global.AHI18N ? global.AHI18N.getCategoryLabel(cat, activeLang()) : cat;
  }

  function formatShortDate(iso) {
    var parts = String(iso || '').split('-');
    if (parts.length !== 3) return iso || '';
    var day = Number(parts[2]);
    var monthIdx = Number(parts[1]) - 1;
    var monthName = MONTHS[monthIdx] || parts[1];
    return day + ' ' + monthName;
  }

  function renderSummary() {
    var summary = global.AHStore.getSummary(currentPeriod);
    document.getElementById('dash-kamai').textContent = global.AHStore.formatINR(summary.income);
    document.getElementById('dash-kharcha').textContent = global.AHStore.formatINR(summary.expenses);
    document.getElementById('dash-munafa').textContent = global.AHStore.formatINR(summary.profit);

    var todayBtn = document.getElementById('toggle-today-btn');
    var monthBtn = document.getElementById('toggle-month-btn');
    todayBtn.classList.toggle('active', currentPeriod === 'today');
    monthBtn.classList.toggle('active', currentPeriod === 'month');
  }

  function renderRouteBars() {
    var container = document.getElementById('route-bars');
    var stats = global.AHStore.getRouteStats();
    container.innerHTML = '';

    if (!stats.length) {
      var empty = document.createElement('p');
      empty.className = 'dash-period-note';
      empty.textContent = t('noRoutes');
      container.appendChild(empty);
      return;
    }

    var maxAvg = stats.reduce(function (m, r) {
      return Math.max(m, r.avgProfit, 1);
    }, 1);

    stats.forEach(function (route) {
      var row = document.createElement('div');
      row.className = 'route-bar-row';

      var nameEl = document.createElement('span');
      nameEl.className = 'route-bar-name';
      nameEl.textContent = route.shortLabel;

      var track = document.createElement('div');
      track.className = 'route-bar-track';

      var fill = document.createElement('div');
      fill.className = 'route-bar-fill';
      var pct = Math.max(0, Math.min(100, Math.round((route.avgProfit / maxAvg) * 100)));
      fill.style.width = pct + '%';
      track.appendChild(fill);

      var valEl = document.createElement('span');
      valEl.className = 'route-bar-val';
      valEl.textContent = global.AHStore.formatINR(route.avgProfit);

      row.appendChild(nameEl);
      row.appendChild(track);
      row.appendChild(valEl);
      container.appendChild(row);
    });
  }

  function renderPending() {
    var total = global.AHStore.getPendingTotal();
    var box = document.getElementById('dash-pending-box');
    box.textContent = t('pendingBanner', { amt: global.AHStore.formatINR(total) });
  }

  function renderTripsList() {
    var container = document.getElementById('trips-list');
    var trips = global.AHStore.getSortedTripsNewestFirst();
    container.innerHTML = '';

    if (!trips.length) {
      var empty = document.createElement('p');
      empty.className = 'dash-period-note';
      empty.textContent = t('noTrips');
      container.appendChild(empty);
      return;
    }

    var prefix = t('currencyPrefix');

    trips.forEach(function (trip) {
      var profit = global.AHStore.getTripProfit(trip);
      var row = document.createElement('div');
      row.className = 'trip-row';
      row.setAttribute('role', 'button');
      row.setAttribute('tabindex', '0');

      var main = document.createElement('div');
      main.className = 'trip-row-main';

      var left = document.createElement('div');
      left.className = 'trip-row-left';

      var dateEl = document.createElement('span');
      dateEl.className = 'trip-date';
      dateEl.textContent = formatShortDate(trip.date);

      var routeEl = document.createElement('span');
      routeEl.className = 'trip-route';
      if (trip.route && trip.route.from && trip.route.to) {
        routeEl.textContent = trip.route.from + '-' + trip.route.to;
      } else {
        routeEl.textContent = trip.income > 0 ? t('bhadaEntry') : t('kharchaEntry');
      }

      left.appendChild(dateEl);
      left.appendChild(routeEl);

      var profitEl = document.createElement('span');
      profitEl.className = 'trip-profit ' + (profit >= 0 ? 'positive' : 'negative');
      profitEl.textContent = (profit >= 0 ? '+' : '') + global.AHStore.formatINR(profit);

      main.appendChild(left);
      main.appendChild(profitEl);
      row.appendChild(main);

      if (expandedTripId === trip.id) {
        var details = document.createElement('div');
        details.className = 'trip-details';

        var incLine = document.createElement('div');
        incLine.textContent = catLabel('bhada') + ': ' + prefix + global.AHStore.formatINR(trip.income);
        details.appendChild(incLine);

        if (trip.expenses && trip.expenses.length) {
          trip.expenses.forEach(function (exp) {
            var expLine = document.createElement('div');
            expLine.textContent = catLabel(exp.category) + ': ' + prefix + global.AHStore.formatINR(exp.amount);
            details.appendChild(expLine);
          });
        } else {
          var noExp = document.createElement('div');
          noExp.textContent = t('expensesZero');
          details.appendChild(noExp);
        }

        row.appendChild(details);
      }

      function toggleExpand() {
        expandedTripId = expandedTripId === trip.id ? null : trip.id;
        renderTripsList();
      }

      row.addEventListener('click', toggleExpand);
      row.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          toggleExpand();
        }
      });

      container.appendChild(row);
    });
  }

  function render() {
    renderSummary();
    renderRouteBars();
    renderPending();
    renderTripsList();
  }

  function init(onBack, onResetDone) {
    document.getElementById('dash-back-btn').addEventListener('click', function () {
      document.getElementById('reset-confirm-bar').classList.add('hidden');
      if (onBack) onBack();
    });

    document.getElementById('toggle-today-btn').addEventListener('click', function () {
      currentPeriod = 'today';
      renderSummary();
    });

    document.getElementById('toggle-month-btn').addEventListener('click', function () {
      currentPeriod = 'month';
      renderSummary();
    });

    var resetBar = document.getElementById('reset-confirm-bar');
    document.getElementById('reset-demo-btn').addEventListener('click', function () {
      resetBar.classList.remove('hidden');
      resetBar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    document.getElementById('reset-no-btn').addEventListener('click', function () {
      resetBar.classList.add('hidden');
    });

    document.getElementById('reset-yes-btn').addEventListener('click', function () {
      global.AHStore.resetDemoData();
      resetBar.classList.add('hidden');
      expandedTripId = null;
      render();
      if (onResetDone) onResetDone();
    });
  }

  global.AHDashboard = {
    init: init,
    render: render
  };
})(window);
