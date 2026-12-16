/* the humans. — formulario de oferta. Se edita desde /links/admin/ → Formulario */
(function () {
  'use strict';

  var CONFIG_URL = '/links/data/config.json';
  var ENDPOINT = '/api/lead';
  var isPreview = /(?:^|[?&])preview=1(?:&|$)/.test(location.search);

  var $ = function (id) { return document.getElementById(id); };

  function loadConfig() {
    if (isPreview) {
      try {
        var draft = JSON.parse(sessionStorage.getItem('th-links-draft') || 'null');
        if (draft) return Promise.resolve(draft);
      } catch (e) { /* fall through */ }
    }
    return fetch(CONFIG_URL, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('config ' + r.status);
      return r.json();
    });
  }

  function textOn(hex) {
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
    if (!m) return '#191919';
    var l = [0.2126, 0.7152, 0.0722].reduce(function (sum, w, i) {
      var c = parseInt(m[i + 1], 16) / 255;
      return sum + w * (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    }, 0);
    return l > 0.179 ? '#191919' : '#FFFDF7';
  }

  function applyDesign(d) {
    d = d || {};
    var s = document.documentElement.style;
    if (d.background && d.background.color) s.setProperty('--bg', d.background.color);
    if (d.textColor) s.setProperty('--text', d.textColor);
    if (d.mutedColor) s.setProperty('--muted', d.mutedColor);
    if (d.accentColor) {
      s.setProperty('--accent', d.accentColor);
      s.setProperty('--on-accent', textOn(d.accentColor));
    }
    if (d.buttonRadius != null) s.setProperty('--radius', d.buttonRadius + 'px');
  }

  var AUTOCOMPLETE = { email: 'email', tel: 'tel' };
  var entries = [];

  function buildField(f, i) {
    var wrap = document.createElement('div');
    wrap.className = 'field' + (f.type === 'checkbox' ? ' check' : '');
    var id = 'f-' + i;
    var label = document.createElement('label');
    label.htmlFor = id;
    var input;

    if (f.type === 'textarea') {
      input = document.createElement('textarea');
    } else if (f.type === 'select') {
      input = document.createElement('select');
      [''].concat(f.options || []).forEach(function (opt) {
        var o = document.createElement('option');
        o.value = opt;
        o.textContent = opt || f.placeholder || 'Elige una opción';
        input.appendChild(o);
      });
    } else {
      input = document.createElement('input');
      input.type = ['email', 'tel', 'number', 'checkbox'].indexOf(f.type) >= 0 ? f.type : 'text';
      if (AUTOCOMPLETE[f.type]) input.autocomplete = AUTOCOMPLETE[f.type];
    }
    input.id = id;
    input.required = !!f.required;
    if (f.type !== 'select' && f.type !== 'checkbox') input.placeholder = f.placeholder || '';

    if (f.type === 'checkbox') {
      label.appendChild(input);
      label.appendChild(document.createTextNode(f.label + (f.required ? '' : ' (opcional)')));
      wrap.appendChild(label);
    } else {
      label.textContent = f.label;
      if (!f.required) {
        var opt = document.createElement('span');
        opt.className = 'opt';
        opt.textContent = ' (opcional)';
        label.appendChild(opt);
      }
      wrap.appendChild(label);
      wrap.appendChild(input);
    }

    var err = document.createElement('p');
    err.className = 'field-error';
    err.id = id + '-error';
    err.hidden = true;
    input.setAttribute('aria-describedby', err.id);
    wrap.appendChild(err);

    var clear = function () { err.hidden = true; input.removeAttribute('aria-invalid'); };
    input.addEventListener('input', clear);
    input.addEventListener('change', clear);

    entries.push({ field: f, input: input, error: err });
    return wrap;
  }

  function validate() {
    var first = null;
    entries.forEach(function (e) {
      var i = e.input, msg = '';
      var empty = i.type === 'checkbox' ? !i.checked : !i.value.trim();
      if (i.validity.badInput) msg = 'Escribe un número.';
      else if (e.field.required && empty) msg = i.type === 'checkbox' ? 'Marca esta casilla para continuar.' : 'Este campo es obligatorio.';
      else if (e.field.type === 'email' && !empty && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value.trim())) msg = 'Revisa el email.';
      e.error.textContent = msg;
      e.error.hidden = !msg;
      if (msg) {
        i.setAttribute('aria-invalid', 'true');
        first = first || i;
      } else {
        i.removeAttribute('aria-invalid');
      }
    });
    if (first) first.focus();
    return !first;
  }

  function send() {
    var fields = entries.map(function (e) {
      var i = e.input;
      return {
        label: e.field.label,
        value: i.type === 'checkbox' ? (i.checked ? 'Sí' : 'No') : i.value.trim()
      };
    });
    if (isPreview) return Promise.resolve();
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fields: fields, website: $('hp').value })
    }).then(function (r) {
      return r.json().then(function (res) {
        if (!r.ok || !res.ok) throw new Error(res.error || 'error');
      });
    });
  }

  loadConfig().then(function (config) {
    var form = config.form || {};
    applyDesign(config.design);
    $('title').textContent = form.title || '';
    $('subtitle').textContent = form.subtitle || '';
    $('submit').textContent = form.buttonText || 'Enviar';
    $('success-title').textContent = form.successTitle || '¡Recibido!';
    $('success-text').textContent = form.successText || '';
    (form.fields || []).filter(function (f) {
      return f.visible !== false && (f.label || '').trim();
    }).forEach(function (f, i) {
      $('fields').appendChild(buildField(f, i));
    });
    $('main').hidden = false;
  }).catch(function () {
    $('form').hidden = true;
    $('title').textContent = 'No hemos podido cargar el formulario';
    $('subtitle').textContent = 'Escríbenos por Instagram: @prodbythehumans';
    $('main').hidden = false;
  });

  $('form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    $('error').hidden = true;
    if (!validate()) return;
    var btn = $('submit');
    btn.disabled = true;
    send().then(function () {
      $('form').hidden = true;
      $('success').hidden = false;
      $('success').focus();
    }).catch(function () {
      btn.disabled = false;
      $('error').textContent = 'No se ha podido enviar. Inténtalo otra vez o escríbenos a @prodbythehumans.';
      $('error').hidden = false;
    });
  });
})();
