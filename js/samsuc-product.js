/* Product detail presentation. Uses the live catalogue. Does not invent product facts. */
(function () {
  'use strict';
  var catalog = window.SAMSUC_CATALOG;
  var main = document.querySelector('main.wrap');
  var buy = document.querySelector('a[href*="samsuchub.gumroad.com/l/"]');
  if (!main || !buy) return;
  main.classList.add('pdp');
  var match = buy.getAttribute('href').match(/\/l\/([^/?#]+)/);
  if (!match) return;
  var slug = decodeURIComponent(match[1]);
  var details = document.querySelector('.product-details') || main;
  var eyebrow = details.querySelector('.eyebrow');
  var eye = eyebrow ? eyebrow.textContent : '';
  if (/student/i.test(eye)) main.setAttribute('data-kind', 'study');
  else if (/church/i.test(eye)) main.setAttribute('data-kind', 'document');
  else if (/template/i.test(eye)) main.setAttribute('data-kind', 'template');
  else if (/creator/i.test(eye)) main.setAttribute('data-kind', 'portfolio');
  else main.setAttribute('data-kind', 'editorial');

  var desc = details.querySelector('.desc') || details.querySelector('p:not(.lead)');
  if (desc && !desc.classList.contains('lead')) {
    desc.classList.add('desc');
    var overview = document.createElement('section');
    overview.className = 'pdp-overview';
    overview.innerHTML = '<h2 class="section-title">Overview</h2>';
    overview.appendChild(desc);
    var hero = document.querySelector('.product-hero');
    if (hero) hero.insertAdjacentElement('afterend', overview);
  }
  var features = details.querySelector('.features');
  if (features && features.children.length) {
    var included = document.createElement('section');
    included.className = 'pdp-included';
    included.innerHTML = '<h2 class="section-title">What\'s included</h2>';
    included.appendChild(features);
    var after = document.querySelector('.pdp-overview') || document.querySelector('.product-hero');
    if (after) after.insertAdjacentElement('afterend', included);
  }

  var frame = document.querySelector('.product-visual');
  var mainImage = frame && frame.querySelector('img');
  var enlarge = null;
  var thumbRow = null;
  var dialog = null;
  var images = [];
  var imageIndex = 0;

  if (frame && mainImage) {
    frame.classList.add('pdp-frame');
    enlarge = document.createElement('button');
    enlarge.type = 'button';
    enlarge.className = 'pdp-enlarge';
    enlarge.textContent = 'Enlarge';
    frame.appendChild(enlarge);
    thumbRow = document.createElement('div');
    thumbRow.className = 'pdp-thumbs';
    thumbRow.hidden = true;
    frame.insertAdjacentElement('afterend', thumbRow);
    dialog = document.createElement('dialog');
    dialog.className = 'pdp-lightbox';
    dialog.innerHTML = '<button type="button">Close</button><img alt="">';
    main.appendChild(dialog);
    dialog.querySelector('button').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowRight') showImage(imageIndex + 1);
      if (event.key === 'ArrowLeft') showImage(imageIndex - 1);
    });
    enlarge.addEventListener('click', function () {
      if (!images.length) return;
      dialog.querySelector('img').src = images[imageIndex];
      dialog.querySelector('img').alt = mainImage.alt;
      if (typeof dialog.showModal === 'function') dialog.showModal();
    });
    if (mainImage.getAttribute('src')) images = [mainImage.getAttribute('src')];
  }

  function showImage(index) {
    if (!images.length || !mainImage) return;
    imageIndex = (index + images.length) % images.length;
    mainImage.src = images[imageIndex];
    mainImage.removeAttribute('srcset');
    if (dialog && dialog.open) dialog.querySelector('img').src = images[imageIndex];
    if (!thumbRow) return;
    Array.prototype.forEach.call(thumbRow.children, function (button, i) {
      button.setAttribute('aria-current', i === imageIndex ? 'true' : 'false');
    });
  }

  function setGallery(list, alt) {
    images = (list || []).filter(Boolean);
    imageIndex = 0;
    if (!images.length || !mainImage) return;
    mainImage.alt = alt || mainImage.alt;
    showImage(0);
    if (!thumbRow) return;
    thumbRow.innerHTML = '';
    thumbRow.hidden = images.length < 2;
    if (images.length < 2) return;
    images.forEach(function (src, i) {
      var button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', 'Show image ' + (i + 1) + ' of ' + images.length);
      button.innerHTML = '<img alt="" src="' + catalog.escapeHtml(src) + '">';
      button.addEventListener('click', function () { showImage(i); });
      thumbRow.appendChild(button);
    });
    showImage(0);
  }

  function ensureClose(product) {
    var block = document.querySelector('.pdp-close');
    if (!block) {
      block = document.createElement('section');
      block.className = 'pdp-close';
      block.innerHTML = '<div><h2 class="section-title"></h2><p class="lead"></p></div><div><div class="price"></div><a class="btn btn-gold" data-gumroad-overlay-checkout="true"></a></div>';
      var related = document.querySelector('.related-block');
      if (related) related.insertAdjacentElement('beforebegin', block);
      else main.appendChild(block);
    }
    block.querySelector('h2').textContent = product.name;
    var lead = details.querySelector('.lead');
    block.querySelector('p').textContent = lead ? lead.textContent : (product.desc || '');
    var price = block.querySelector('.price');
    price.setAttribute('data-price-usd', String(Number(product.price) || 0));
    price.textContent = catalog.money(product);
    var link = block.querySelector('a');
    link.href = product.gumroadUrl;
    link.textContent = Number(product.price) === 0 ? 'Get it free' : 'Get this resource';
  }

  function ensureSticky(product) {
    var bar = document.querySelector('.pdp-sticky');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'pdp-sticky';
      bar.innerHTML = '<div class="pdp-sticky-copy"><strong></strong><span></span></div><a class="btn btn-gold" data-gumroad-overlay-checkout="true"></a>';
      document.body.appendChild(bar);
    }
    bar.querySelector('strong').textContent = product.name;
    bar.querySelector('span').textContent = catalog.money(product);
    bar.querySelector('span').setAttribute('data-price-usd', String(Number(product.price) || 0));
    var link = bar.querySelector('a');
    link.href = product.gumroadUrl;
    link.textContent = Number(product.price) === 0 ? 'Get it free' : 'Buy';
    var heroBuy = details.querySelector('.cta-row .btn-gold');
    if (heroBuy && 'IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        var visible = entries[0] && entries[0].isIntersecting;
        bar.classList.toggle('is-visible', !visible);
        document.body.classList.toggle('pdp-sticky-on', !visible);
      });
      observer.observe(heroBuy);
    } else {
      bar.classList.add('is-visible');
      document.body.classList.add('pdp-sticky-on');
    }
  }

  function renderRelated(product, products) {
    var siblings = products.filter(function (item) {
      return item.id !== product.id && item.category === product.category && item.gumroadUrl;
    }).slice(0, 3);
    var block = document.querySelector('.related-block');
    if (!siblings.length) {
      if (block) block.hidden = true;
      return;
    }
    if (!block) {
      block = document.createElement('div');
      block.className = 'related-block';
      block.innerHTML = '<h2 class="section-title">More in this category</h2><div class="related-grid"></div>';
      main.appendChild(block);
    }
    var heading = block.querySelector('h2');
    if (heading) heading.textContent = 'More in this category';
    block.hidden = false;
    var grid = block.querySelector('.related-grid') || block;
    grid.innerHTML = siblings.map(function (item) {
      var href = item.detailPath ? catalog.detailHref(item, '../../') : item.gumroadUrl;
      return '<a class="related-card" href="' + catalog.escapeHtml(href) + '">' +
        catalog.coverImg(item, { prefix: '../../', lazy: true, sizes: '(max-width: 720px) calc(100vw - 48px), 340px' }) +
        '<div class="body"><div class="eyebrow">' + catalog.escapeHtml(catalog.categoryLabel(item.category)) + '</div><h3>' +
        catalog.escapeHtml(item.name) + '</h3><div class="price-sm" data-price-usd="' +
        catalog.escapeHtml(String(Number(item.price) || 0)) + '">' + catalog.escapeHtml(catalog.money(item)) + '</div></div></a>';
    }).join('');
  }

  if (!catalog) return;
  catalog.load().then(function (result) {
    if (!result || (result.source !== 'live' && result.source !== 'legacy')) return;
    var products = result.products || [];
    var product = products.filter(function (item) { return item.id === slug; })[0];
    if (!product) {
      if (!details.querySelector('[data-unavailable]')) {
        var note = document.createElement('p');
        note.setAttribute('data-unavailable', 'true');
        note.className = 'lead';
        note.textContent = 'This product is not in the current published catalog.';
        details.appendChild(note);
      }
      return;
    }
    var kinds = { students: 'study', churches: 'document', creators: 'portfolio', templates: 'template' };
    main.setAttribute('data-kind', kinds[product.category] || 'editorial');
    var heading = document.querySelector('main h1');
    if (heading) heading.textContent = product.name;
    if (eyebrow) eyebrow.textContent = catalog.categoryLabel(product.category);
    var lead = details.querySelector('.lead');
    if (lead && product.summary) lead.textContent = product.summary;
    var price = details.querySelector('.price');
    if (price) {
      price.setAttribute('data-price-usd', String(Number(product.price) || 0));
      price.textContent = catalog.money(product);
    }
    buy.href = product.gumroadUrl;
    if (desc && product.descriptionHtml) desc.innerHTML = product.descriptionHtml;
    var gallery = (product.covers && product.covers.length) ? product.covers : (product.image ? [product.image] : []);
    setGallery(gallery, product.name);
    ensureClose(product);
    ensureSticky(product);
    renderRelated(product, products);
    if (window.SAMSUC_LOCALE) window.SAMSUC_LOCALE.applyPrices();
  });
})();
