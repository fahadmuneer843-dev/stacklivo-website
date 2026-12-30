/* Google Analytics (GA4) loader.
   The measurement ID comes from the server (GA_MEASUREMENT_ID env or the
   admin Settings tab). With no valid G- ID configured, nothing loads. */
(function () {
  fetch('/api/site-settings/analytics')
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (d) {
      var id = String((d && d.measurement_id) || '').trim().toUpperCase();
      if (!/^G-[A-Z0-9]{4,20}$/.test(id)) return;
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', id);
    })
    .catch(function () { /* analytics is optional; never break the page */ });
})();
