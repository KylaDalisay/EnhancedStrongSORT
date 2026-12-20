
/* =========================================
   EnhancedStrongSORT
   Phase 2.2 — Motion Controller
   ========================================= */

(function () {
  'use strict';

  var reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  );

  function animate(element, animationClass) {
    if (!element || reducedMotion.matches) return;

    element.classList.remove(animationClass);

    void element.offsetWidth;

    element.classList.add(animationClass);
  }

  function observeElements() {
    var elements = document.querySelectorAll(
      '.card, .stat, .zone, .step'
    );

    elements.forEach(function (element) {
      element.addEventListener('mouseenter', function () {
        if (reducedMotion.matches) return;
        element.classList.add('motion-hover');
      });

      element.addEventListener('mouseleave', function () {
        element.classList.remove('motion-hover');
      });
    });
  }

  function observeView() {
    var view = document.getElementById('view');

    if (!view) return;

    observeElements();
  }

  function observeNavigation() {
    var nav = document.getElementById('nav');

    if (!nav) return;

    nav.addEventListener('click', function (event) {
      var link = event.target.closest('a');

      if (!link) return;

      link.classList.add('motion-click');
    });
  }

  function observeButtons() {
    document.addEventListener('click', function (event) {
      var button = event.target.closest('button');

      if (!button || button.disabled || reducedMotion.matches) {
        return;
      }

      button.classList.remove('motion-pressed');

      void button.offsetWidth;

      button.classList.add('motion-pressed');

      window.setTimeout(function () {
        button.classList.remove('motion-pressed');
      }, 180);
    });
  }

  function observeTheme() {
    var observer = new MutationObserver(function (mutations) {
      mutations.forEach(function (mutation) {
        if (mutation.attributeName === 'data-theme') {
          document.documentElement.classList.add('theme-changing');

          window.setTimeout(function () {
            document.documentElement.classList.remove(
              'theme-changing'
            );
          }, 350);
        }
      });
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
  }

  function initialize() {
    observeView();
    observeNavigation();
    observeButtons();
    observeTheme();

    var view = document.getElementById('view');

    if (view) {
      var observer = new MutationObserver(function () {
        observeView();
      });

      observer.observe(view, {
        childList: true,
        subtree: true
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
  } else {
    initialize();
  }

  window.ETSMotion = {
    refresh: observeView,
    animate: animate
  };

})();
