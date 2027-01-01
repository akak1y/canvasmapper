# Controls & CSS Theming

Default buttons (`+`, `−`, reset) are enabled, plus an attribution chip when the source provides one. Configuration:

```javascript
new MapEngine(el, {
    controls: {
        position: 'topright', // topleft | topright | bottomleft | bottomright
        buttons: ['in', 'out', 'reset'],
        injectStyles: true, // false = bring your own CSS entirely
        attribution: '© <a href="...">Provider</a>', // optional override
    },
});
```

The attribution string usually comes from the source itself (`new UrlTileSource({ attribution: '...' })`); the control renders it in the bottom corner and flips to the opposite side when the buttons sit at the bottom.

## Why your CSS always wins

Injected defaults are wrapped in `:where()`, which has **zero specificity**. Any rule in your stylesheet overrides them regardless of load order:

```css
.cm-btn {
    border-radius: 999px;
    background: #24435c;
    color: #ffd166;
}
```

## Theming variables

```css
:root {
    --cm-btn-size: 36px; /* desktop */
    --cm-btn-size-touch: 44px; /* hover-less touch devices */
    --cm-btn-radius: 8px;
    --cm-btn-bg: rgba(15, 20, 32, 0.85);
    --cm-btn-color: #7fd1ff;
    --cm-btn-bg-hover: rgba(30, 41, 59, 0.9);
    --cm-attr-bg: rgba(15, 20, 32, 0.7);
    --cm-attr-color: #8b98a5;
    --cm-attr-link: #7fd1ff;
}
```

Buttons are 36 px on pointer devices and 44 px on hover-less touch devices (`@media (hover: none) and (pointer: coarse)`), so touch laptops keep the compact desktop size. The reset icon is an inline SVG, so its optical center does not depend on platform font metrics.

## Class contract (public API, never renamed without a major version)

- `.cm-controls`, `.cm-controls--<position>`
- `.cm-btn`, `.cm-btn--in`, `.cm-btn--out`, `.cm-btn--reset`
- `.cm-attribution`, `.cm-attribution--left`
