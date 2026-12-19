import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

// On navigation: scroll to the top and move focus to the page heading, so keyboard and
// screen-reader users know the page changed. Skipped on first load so the
// "Skip to main content" link is still the first thing Tab reaches.
export default function ScrollToTop() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;

    window.scrollTo(0, 0);
    const heading = document.querySelector('#main h1');
    if (heading) heading.setAttribute('tabindex', '-1');
    (heading || document.getElementById('main'))?.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}