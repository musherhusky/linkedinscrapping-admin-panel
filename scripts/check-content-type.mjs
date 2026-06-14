import assert from 'node:assert/strict';
import { normalizeContentTypes } from '../src/lib/contentType.js';

// real JS array (supabase returns text[] as an array)
assert.deepEqual(normalizeContentTypes(['image', 'link']), ['image', 'link']);
// trims and drops empties
assert.deepEqual(normalizeContentTypes([' image ', '', null]), ['image']);
// Postgres array literal string
assert.deepEqual(normalizeContentTypes('{image,link}'), ['image', 'link']);
// quoted Postgres array literal
assert.deepEqual(normalizeContentTypes('{"image","video"}'), ['image', 'video']);
// plain comma string
assert.deepEqual(normalizeContentTypes('image, video'), ['image', 'video']);
// single value
assert.deepEqual(normalizeContentTypes('text'), ['text']);
// empty / null / undefined -> []
assert.deepEqual(normalizeContentTypes(''), []);
assert.deepEqual(normalizeContentTypes(null), []);
assert.deepEqual(normalizeContentTypes(undefined), []);

console.log('contentType OK');
