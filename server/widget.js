// Generates the zero-dependency, Shadow-DOM-isolated embeddable website widget (/widget.js)
// Usage on ANY client website (WordPress, Webflow, Wix, Shopify, HTML):
// <script src="https://YOUR_DOMAIN/widget.js" data-client="smile-studio" async></script>

export function renderWidgetScript(baseUrl) {
  return `(function () {
  var existingRoot = document.getElementById('mira-ai-widget-root');
  if (existingRoot) existingRoot.remove();

  var script = document.currentScript || document.querySelector('script[data-client]');
  var urlParams = new URLSearchParams(script && script.src && script.src.includes('?') ? script.src.split('?')[1] : '');
  var slug = (script && script.getAttribute('data-client')) || urlParams.get('client') || '';
  if (!slug) return console.warn('[Mira Widget] Missing data-client attribute.');

  var origin = (script && script.src) ? new URL(script.src).origin : ${JSON.stringify(baseUrl)};

  fetch(origin + '/api/public/widget/' + encodeURIComponent(slug) + '/config')
    .then(function (r) { return r.ok ? r.json() : Promise.reject('not found'); })
    .then(function (cfg) { mount(cfg); })
    .catch(function (e) { console.warn('[Mira Widget] Unable to load config:', e); });

  function mount(cfg) {
    if (!cfg || cfg.widget_enabled === false) return;
    var color = cfg.widget_color || '#0f7154';
    var isLeft = cfg.widget_position === 'bottom-left';
    var host = document.createElement('div');
    host.id = 'mira-ai-widget-root';
    host.style.cssText = 'position:fixed;z-index:2147483000;bottom:20px;' + (isLeft ? 'left:20px;' : 'right:20px;');
    document.body.appendChild(host);

    var shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<style>' +
      '*{box-sizing:border-box;font-family:Inter,system-ui,-apple-system,sans-serif;}' +
      '.fab{display:flex;align-items:center;gap:10px;border:none;border-radius:999px;padding:13px 18px;background:' + color + ';color:#fff;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,.22);transition:transform .18s ease,box-shadow .18s ease;}' +
      '.fab:hover{transform:translateY(-2px);box-shadow:0 16px 34px rgba(0,0,0,.28);}' +
      '.dot{width:9px;height:9px;border-radius:99px;background:#7ef7c2;box-shadow:0 0 0 4px rgba(126,247,194,.25);}' +
      '.card{position:absolute;bottom:64px;' + (isLeft ? 'left:0;' : 'right:0;') + 'width:340px;max-width:calc(100vw - 32px);border-radius:20px;background:#fff;color:#0b1d1a;box-shadow:0 24px 60px rgba(0,0,0,.25);overflow:hidden;border:1px solid rgba(11,29,26,.08);display:none;}' +
      '.card.open{display:block;animation:pop .22s ease-out;}' +
      '@keyframes pop{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}' +
      '.hdr{background:' + color + ';color:#fff;padding:18px 20px;position:relative;}' +
      '.hdr h4{margin:0;font-size:17px;font-weight:700;}' +
      '.hdr p{margin:4px 0 0;font-size:12.5px;opacity:.88;line-height:1.4;}' +
      '.close{position:absolute;top:12px;right:12px;width:28px;height:28px;border-radius:99px;border:none;background:rgba(255,255,255,.18);color:#fff;font-size:16px;cursor:pointer;}' +
      '.body{padding:18px 20px;}' +
      'label{display:block;font-size:11.5px;font-weight:700;color:rgba(11,29,26,.65);margin-bottom:5px;margin-top:10px;}' +
      'label:first-child{margin-top:0;}' +
      'input,select{width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(11,29,26,.16);font-size:13.5px;outline:none;}' +
      'input:focus,select:focus{border-color:' + color + ';box-shadow:0 0 0 3px rgba(15,113,84,.12);}' +
      '.btn{width:100%;margin-top:14px;padding:12px;border:none;border-radius:12px;background:' + color + ';color:#fff;font-size:14px;font-weight:700;cursor:pointer;}' +
      '.btn:disabled{opacity:.6;cursor:wait;}' +
      '.note{margin:10px 0 0;font-size:11px;color:rgba(11,29,26,.5);text-align:center;}' +
      '.ok{padding:16px 4px;text-align:center;}' +
      '.ok h5{margin:10px 0 4px;font-size:16px;}' +
      '.ok p{margin:0;font-size:13px;color:rgba(11,29,26,.65);line-height:1.45;}' +
      '.err{color:#c0392b;font-size:12px;margin-top:8px;}' +
      '</style>' +
      '<div class="card" id="card">' +
        '<div class="hdr">' +
          '<button class="close" id="close" aria-label="Close">&times;</button>' +
          '<h4>' + esc(cfg.widget_title || 'Talk to our AI Receptionist') + '</h4>' +
          '<p>' + esc(cfg.widget_subtitle || 'Get an instant callback in 15 seconds.') + '</p>' +
        '</div>' +
        '<div class="body" id="body">' +
          '<form id="form">' +
            '<label>Your name</label>' +
            '<input id="name" required placeholder="Alex Reddy" />' +
            '<label>Phone number</label>' +
            '<input id="phone" required placeholder="' + (cfg.currency === 'USD' ? '+1 512 555 0199' : '+91 98XXX XXXXX') + '" />' +
            '<label>How can we help?</label>' +
            '<input id="reason" placeholder="Book a cleaning / reschedule" />' +
            '<button class="btn" id="submit" type="submit">Call me now &rarr;</button>' +
            '<div class="err" id="err"></div>' +
            '<p class="note">' + esc(cfg.agent_name || 'Mira') + ' · AI assistant for ' + esc(cfg.name) + ' · Powered by Mira</p>' +
          '</form>' +
        '</div>' +
      '</div>' +
      '<button class="fab" id="fab"><span class="dot"></span><span>Call ' + esc(cfg.name) + ' AI</span></button>';

    var card = shadow.getElementById('card');
    var fab = shadow.getElementById('fab');
    var close = shadow.getElementById('close');
    var form = shadow.getElementById('form');
    var err = shadow.getElementById('err');
    var btn = shadow.getElementById('submit');
    var body = shadow.getElementById('body');

    fab.addEventListener('click', function () { card.classList.toggle('open'); });
    close.addEventListener('click', function () { card.classList.remove('open'); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      err.textContent = '';
      btn.disabled = true;
      btn.textContent = 'Connecting...';
      var payload = {
        name: shadow.getElementById('name').value.trim(),
        phone: shadow.getElementById('phone').value.trim(),
        reason: shadow.getElementById('reason').value.trim() || 'Website callback request',
      };
      fetch(origin + '/api/public/widget/' + encodeURIComponent(slug) + '/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (!res.ok) throw new Error(res.d.error || 'Could not place call.');
          body.innerHTML =
            '<div class="ok">' +
              '<div style="width:46px;height:46px;margin:0 auto;border-radius:99px;background:' + color + '1a;color:' + color + ';display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700;">&#10003;</div>' +
              '<h5>Calling you now!</h5>' +
              '<p>' + esc(cfg.agent_name || 'Mira') + ' is dialling <strong>' + esc(payload.phone) + '</strong>' +
              (res.d.mode === 'sandbox' ? ' (sandbox demo mode — check your Mira console to watch it live!)' : '. Please pick up shortly.') +
              '</p>' +
            '</div>';
        })
        .catch(function (ex) {
          err.textContent = ex.message || 'Something went wrong.';
          btn.disabled = false;
          btn.textContent = 'Call me now →';
        });
    });
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
})();
`;
}
