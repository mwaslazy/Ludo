import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMyInstantsInput } from './myinstants';

test('parseMyInstantsInput classifies search queries, MyInstants pages, MP3s, and disallowed hosts', () => {
  assert.deepEqual(parseMyInstantsInput('vine boom'), {
    kind: 'search_query',
    query: 'vine boom',
  });

  assert.deepEqual(
    parseMyInstantsInput('https://www.myinstants.com/en/instant/vine-boom-sound-70972/'),
    {
      kind: 'myinstants_page',
      url: 'https://www.myinstants.com/en/instant/vine-boom-sound-70972/',
    }
  );

  assert.deepEqual(
    parseMyInstantsInput('https://www.myinstants.com/media/sounds/vine-boom.mp3'),
    {
      kind: 'direct_audio',
      url: 'https://www.myinstants.com/media/sounds/vine-boom.mp3',
    }
  );

  const bad = parseMyInstantsInput('http://127.0.0.1/secret.mp3');
  assert.equal(bad.kind, 'invalid_url');
});
