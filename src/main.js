import { initEventListeners, markBootRevealComplete } from './ui.js';

const hydrationPromise = initEventListeners();
markBootRevealComplete();

hydrationPromise.catch(() => {
  // Handled gracefully in offline / local static mode
});
