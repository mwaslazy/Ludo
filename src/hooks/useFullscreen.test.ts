import test from 'node:test';
import assert from 'node:assert/strict';
import { isRunningInFullscreen } from './useFullscreen';

test('isRunningInFullscreen returns false in normal browser window', () => {
  assert.equal(
    isRunningInFullscreen({
      fullscreenElement: null,
      webkitFullscreenElement: null,
      isDisplayFullscreen: false,
      isDisplayStandalone: false,
      navigatorStandalone: false,
    }),
    false
  );
});

test('isRunningInFullscreen returns true when document fullscreen element or PWA fullscreen/standalone is active', () => {
  assert.equal(
    isRunningInFullscreen({ fullscreenElement: {} as Element }),
    true
  );
  assert.equal(
    isRunningInFullscreen({ webkitFullscreenElement: {} as Element }),
    true
  );
  assert.equal(
    isRunningInFullscreen({ isDisplayFullscreen: true }),
    true
  );
  assert.equal(
    isRunningInFullscreen({ isDisplayStandalone: true }),
    true
  );
  assert.equal(
    isRunningInFullscreen({ navigatorStandalone: true }),
    true
  );
});
