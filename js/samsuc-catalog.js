/**
 * Shared catalog loader.
 * Primary catalogue: samsuc-products-next.
 * If that Worker is unavailable, samsuc-products is a temporary fallback.
 * A successful empty catalogue from the new Worker is kept. It is not replaced
 * with the old Worker or the recovery list.
 */
(function () {
  'use strict';

  var API = 'https://samsuc-products-next.samsuc34.workers.dev/';
  var API_FALLBACK = 'https://samsuc-products.samsuc34.workers.dev/';
  var TIMEOUT_MS = 8000;

  /** permalink -> site-relative detail path (no leading slash) */
  var DETAIL = {
    PaleHours: 'products/pale-hours/',
    fteadt: 'products/noctis-room/',
    FuturisticPortfolio: 'products/portfolio-template/',
    FuturisticSaaS: 'products/saas-landing/',
    media: 'products/church-media-manual/',
    LivestreamChecklist: 'products/livestream-checklist/',
    'maths-mastery-kit': 'products/jamb-mastery-kit/'
  };

  /**
   * Official store categories. Gumroad's public product JSON does not send a
   * section name, so published permalinks are assigned here from product purpose.
   * ids stay stable for collection/?c= links.
   */
  var CATEGORIES = [
    { id: 'students', label: 'Student Resources', path: 'students-resources/' },
    { id: 'churches', label: 'Church Resources', path: 'church-media/' },
    { id: 'creators', label: 'Creators Resources', path: 'creators-resources/' },
    { id: 'templates', label: 'Website & Developer Templates', path: 'website-templates/' }
  ];
  var CATEGORY_BY_ID = {};
  CATEGORIES.forEach(function (item) { CATEGORY_BY_ID[item.id] = item; });

  var ASSIGN = {
    'maths-mastery-kit': 'students',
    media: 'churches',
    LivestreamChecklist: 'churches',
    PaleHours: 'creators',
    fteadt: 'creators',
    FuturisticPortfolio: 'templates',
    FuturisticSaaS: 'templates'
  };

  /**
   * Recovery catalog. Verified against the product Worker and Gumroad product JSON on 2026-10-17.
   * Prices and Gumroad URLs can go stale. Do not treat this as live inventory.
   * collection/index.html paints fallback[0] immediately for LCP, then this loader reconciles it.
   */
  var FALLBACK = [
    { id: 'maths-mastery-kit', name: 'JAMB Mastery Kit 2027 | Mathematics UTME Preparation', desc: 'Structured mathematics study resource for 2027 JAMB UTME preparation, with a practice bank, mock examinations, a formula vault, a revision timetable, and a mistake tracker.', price: 10, category: 'students', image: 'https://public-files.gumroad.com/03c6r1x70c6pgl7e8ourgya409kx', gumroadUrl: 'https://samsuchub.gumroad.com/l/maths-mastery-kit', detailPath: 'products/jamb-mastery-kit/' },
    { id: 'PaleHours', name: 'Pale Hours — Cinematic Photographer Portfolio Website', desc: 'Cinematic photographer portfolio website with editorial presentation.', price: 15, category: 'creators', image: 'https://public-files.gumroad.com/wngmgzqe3disex3e6y37sfwimood', gumroadUrl: 'https://samsuchub.gumroad.com/l/PaleHours', detailPath: 'products/pale-hours/' },
    { id: 'fteadt', name: 'NOCTIS ROOM — CINEMATIC PHOTOGRAPHER WEBSITE', desc: 'Dark-mode cinematic photographer portfolio website.', price: 12, category: 'creators', image: 'https://public-files.gumroad.com/dbmmwkpw3l6tdq1q1m2nleectc8f', gumroadUrl: 'https://samsuchub.gumroad.com/l/fteadt', detailPath: 'products/noctis-room/' },
    { id: 'FuturisticPortfolio', name: 'Futuristic Portfolio Template — HTML, CSS & JavaScript', desc: 'Premium dark-mode portfolio template in HTML, CSS & JavaScript.', price: 29, category: 'templates', image: 'https://public-files.gumroad.com/t81cnby2ockh0nef8o9o464dcmrw', gumroadUrl: 'https://samsuchub.gumroad.com/l/FuturisticPortfolio', detailPath: 'products/portfolio-template/' },
    { id: 'FuturisticSaaS', name: 'Futuristic SaaS Landing Page — HTML, CSS & JavaScript', desc: 'Conversion-focused SaaS landing page in HTML, CSS & JavaScript.', price: 22, category: 'templates', image: 'https://public-files.gumroad.com/r2u3pd7w6afm4kkn3sh4pxc2sqsk', gumroadUrl: 'https://samsuchub.gumroad.com/l/FuturisticSaaS', detailPath: 'products/saas-landing/' },
    { id: 'media', name: 'Church Media Standard Operations Manual', desc: 'Operations manual for church media teams.', price: 12, category: 'churches', image: 'https://public-files.gumroad.com/tndj2u5fspb4yta7p6e7q5xsml1q', gumroadUrl: 'https://samsuchub.gumroad.com/l/media', detailPath: 'products/church-media-manual/' },
    { id: 'LivestreamChecklist', name: 'Church Livestream Setup Checklist', desc: 'Free pre-service livestream checklist for church media teams.', price: 0, category: 'churches', image: 'https://public-files.gumroad.com/yh2o3ieh2f7o6a9vu3o5j87fzbm7', gumroadUrl: 'https://samsuchub.gumroad.com/l/LivestreamChecklist', detailPath: 'products/livestream-checklist/' }
  ];

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function safeHttps(url, host) {
    var value = String(url || '');
    if (value.indexOf('https://' + host + '/') === 0) return value;
    return '';
  }

  function safeHttpsAny(url) {
    var value = String(url || '').trim();
    if (value.indexOf('https://') !== 0 || /\s/.test(value)) return '';
    return value;
  }

  function inferCategory(name, permalink) {
    if (permalink && ASSIGN[permalink]) return ASSIGN[permalink];
    var s = ((name || '') + ' ' + (permalink || '')).toLowerCase();
    if (/jamb|student|mathematics|maths|utme|exam|study/.test(s)) return 'students';
    if (/church|livestream|worship/.test(s)) return 'churches';
    if (/saas|javascript|html|css|landing|developer template/.test(s)) return 'templates';
    return 'creators';
  }

  function categoryLabel(id) {
    var item = CATEGORY_BY_ID[id];
    return item ? item.label : 'Resource';
  }

  function mapWorker(product) {
    var url = safeHttps(product && product.url, 'samsuchub.gumroad.com');
    var permalink = product && product.permalink ? String(product.permalink) : '';
    if (!permalink && url) {
      var match = url.match(/\/l\/([^/?#]+)/);
      if (match) permalink = match[1];
    }
    if (!url && permalink && /^[A-Za-z0-9_-]+$/.test(permalink)) {
      url = 'https://samsuchub.gumroad.com/l/' + permalink;
    }
    var cents = product && typeof product.price_cents === 'number' ? product.price_cents : 0;
    var descriptionHtml = sanitizeDescription(product && product.description);
    var desc = descriptionHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    var image = safeHttps(product && product.thumbnail_url, 'public-files.gumroad.com');
    var covers = [];
    if (product && Array.isArray(product.covers)) {
      product.covers.forEach(function (cover) {
        var href = safeHttpsAny(typeof cover === 'string' ? cover : (cover && cover.url));
        if (href && covers.indexOf(href) === -1) covers.push(href);
      });
    }
    if (image && covers.indexOf(image) === -1) covers.unshift(image);
    return {
      id: permalink || 'item',
      name: String((product && product.name) || permalink || 'Product'),
      desc: desc.slice(0, 180),
      descriptionHtml: descriptionHtml,
      summary: typeof (product && product.custom_summary) === 'string' ? String(product.custom_summary).trim() : '',
      price: Math.round(cents) / 100,
      currency: String((product && product.currency) || 'usd'),
      published: product ? product.published !== false : true,
      category: inferCategory(product && product.name, permalink),
      image: image,
      covers: covers,
      gumroadUrl: url,
      detailPath: DETAIL[permalink] || ''
    };
  }

  function sanitizeDescription(html) {
    var raw = String(html || '');
    if (!raw) return '';
    if (typeof document === 'undefined' || !document.implementation) {
      return escapeHtml(raw.replace(/<[^>]+>/g, ' '));
    }
    var allowed = { P: 1, BR: 1, STRONG: 1, EM: 1, B: 1, I: 1, UL: 1, OL: 1, LI: 1, A: 1, H2: 1, H3: 1, H4: 1, BLOCKQUOTE: 1 };
    var doc = document.implementation.createHTMLDocument('');
    var box = doc.createElement('div');
    box.innerHTML = raw;
    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) return;
        if (child.nodeType !== 1) {
          if (child.parentNode) child.parentNode.removeChild(child);
          return;
        }
        var tag = child.tagName;
        var href = tag === 'A' ? child.getAttribute('href') || '' : '';
        walk(child);
        if (!allowed[tag]) {
          var parent = child.parentNode;
          while (child.firstChild) parent.insertBefore(child.firstChild, child);
          parent.removeChild(child);
          return;
        }
        while (child.attributes.length) child.removeAttribute(child.attributes[0].name);
        if (tag === 'A' && /^https:\/\//i.test(href)) {
          child.setAttribute('href', href);
          child.setAttribute('rel', 'noopener noreferrer');
        }
        walk(child);
      });
    }
    walk(box);
    return box.innerHTML;
  }

  function money(product) {
    var price = product ? Number(product.price) : NaN;
    if (!isFinite(price) || price === 0) return 'Free';
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(price);
    } catch (err) {
      return '$' + price.toFixed(2);
    }
  }

  function detailHref(product, prefix) {
    if (!product || !product.detailPath) return product && product.gumroadUrl ? product.gumroadUrl : '#';
    return (prefix || '') + product.detailPath;
  }

  function fetchCatalog(url) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) controller.abort();
    }, TIMEOUT_MS);
    var options = { credentials: 'omit', cache: 'no-store' };
    if (controller) options.signal = controller.signal;
    return fetch(url, options).then(function (response) {
      clearTimeout(timer);
      if (!response.ok) throw new Error('http ' + response.status);
      return response.json();
    }, function (error) {
      clearTimeout(timer);
      throw error;
    });
  }

  function productsFrom(data) {
    if (!data || data.success !== true || !Array.isArray(data.products)) return null;
    return data.products.filter(function (product) {
      return product && product.published !== false && product.deleted !== true;
    }).map(mapWorker).filter(function (item) { return item.gumroadUrl; });
  }

  function load() {
    return fetchCatalog(API).then(function (data) {
      var products = productsFrom(data);
      if (!products) throw new Error('unexpected shape');
      if (!products.length) {
        if (data.meta && data.meta.empty === true) {
          return { source: 'empty', products: [], note: 'No products are published in the store right now.' };
        }
        throw new Error('empty response');
      }
      return { source: 'live', products: products, note: '' };
    }).catch(function () {
      return fetchCatalog(API_FALLBACK).then(function (data) {
        var products = productsFrom(data);
        if (!products || !products.length) throw new Error('fallback empty');
        return { source: 'legacy', products: products, note: '' };
      });
    }).catch(function () {
      return {
        source: 'fallback',
        products: FALLBACK.map(function (item) { return Object.assign({}, item); }),
        note: 'Live catalog could not be loaded. Showing a saved recovery list verified on 2026-10-17, not freshly verified inventory.'
      };
    });
  }

  var LOCAL_THUMBS = {
    'maths-mastery-kit': 1,
    PaleHours: 1,
    fteadt: 1,
    FuturisticPortfolio: 1,
    FuturisticSaaS: 1,
    media: 1,
    LivestreamChecklist: 1
  };

  function localThumb(id, prefix) {
    if (!id || !LOCAL_THUMBS[id]) return null;
    var base = (prefix || '') + 'media/thumbs/' + id;
    return {
      src: base + '.webp',
      srcset: base + '-480.webp 480w, ' + base + '.webp 600w'
    };
  }

  function coverImg(product, options) {
    options = options || {};
    var remote = (product && product.image) || '';
    var name = (product && product.name) || '';
    var local = product && localThumb(product.id, options.prefix || '');
    var src = local ? local.src : (remote || 'https://placehold.co/800x500/141b2d/d4a017?text=SAMSUC');
    var attrs = ' width="600" height="375" alt="' + escapeHtml(name) + '" decoding="async" referrerpolicy="no-referrer"';
    if (local) {
      attrs += ' srcset="' + escapeHtml(local.srcset) + '" sizes="' + escapeHtml(options.sizes || '(max-width: 720px) calc(100vw - 48px), 340px') + '" data-full="' + escapeHtml(remote) + '"';
    }
    if (options.lazy) attrs += ' loading="lazy"';
    if (options.priority) attrs += ' fetchpriority="high"';
    return '<img src="' + escapeHtml(src) + '"' + attrs + '>';
  }

  function installCoverFallback() {
    if (window.__samsucCoverFallback) return;
    window.__samsucCoverFallback = true;
    document.addEventListener('error', function (event) {
      var img = event.target;
      if (!img || img.tagName !== 'IMG') return;
      var full = img.getAttribute('data-full');
      if (!full || img.getAttribute('data-fellback') === '1') return;
      img.setAttribute('data-fellback', '1');
      img.removeAttribute('srcset');
      img.src = full;
    }, true);
  }

  installCoverFallback();

  window.SAMSUC_CATALOG = {
    load: load,
    escapeHtml: escapeHtml,
    money: money,
    detailHref: detailHref,
    inferCategory: inferCategory,
    categoryLabel: categoryLabel,
    categories: CATEGORIES,
    fallback: FALLBACK,
    localThumb: localThumb,
    coverImg: coverImg
  };
})();
