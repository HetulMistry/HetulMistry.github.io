// Injected only in the opaque-origin workspace document, never on a remote site.
(() => {
  let enabled = false;
  let selected;
  const style = document.createElement('style');
  style.textContent = '[data-inspected] { outline: 2px dashed #06a2de !important; outline-offset: 2px }';
  document.head.append(style);

  function inspect(element) {
    if (!element) return;
    selected?.removeAttribute('data-inspected');
    selected = element.closest('svg') || element;
    const computed = getComputedStyle(selected);
    selected.setAttribute('data-inspected', '');
    parent.postMessage({
      type: 'ide:inspection',
      tag: selected.localName,
      color: computed.color,
      font: computed.fontSize + ' / ' + computed.fontWeight,
      padding: computed.padding,
      radius: computed.borderRadius,
    }, '*');
  }

  addEventListener('message', event => {
    if (event.source !== parent) return;
    if (event.data?.type === 'ide:token') {
      document.documentElement.style.setProperty(event.data.name, event.data.value);
      if (enabled) inspect(selected);
      return;
    }
    if (event.data?.type !== 'ide:inspect') return;
    enabled = event.data.enabled;
    if (enabled) inspect(document.querySelector('h1') || document.body);
    else selected?.removeAttribute('data-inspected');
  });
  addEventListener('pointerover', event => {
    if (enabled) inspect(event.target);
  });
  addEventListener('focusin', event => {
    if (enabled) inspect(event.target);
  });
})();
