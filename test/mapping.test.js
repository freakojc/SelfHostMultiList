import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyMapping, feedIdOf, feedIdsOf, mapOf, mappingOf } from '../extension/core/mapping.js';

const list = () => ({
  tabs: [
    {
      id: 't1',
      name: '全部',
      groups: [
        { id: 'g1', name: 'A', symbols: [{ id: 'CBOE:XYZ', name: 'Xyz' }, { id: 'SSE:600519', name: '贵州茅台' }] },
        { id: 'g2', name: 'B', symbols: [{ id: 'CBOE:XYZ', name: 'Xyz' }] },
      ],
    },
  ],
});

test('a symbol without a mapping is asked with its own code', () => {
  assert.equal(feedIdOf({ id: 'AAPL' }), 'AAPL');
  assert.equal(mapOf({ id: 'AAPL' }), null);
  assert.equal(mappingOf(list(), 'SSE:600519'), null);
});

test('a mapping sets the feed code and its name for every group that has the code', () => {
  const value = list();
  const changed = applyMapping(value, 'CBOE:XYZ', { id: 'NASDAQ:QQQ', name: 'Invesco QQQ' });
  assert.equal(changed, 2);
  assert.equal(mapOf(value.tabs[0].groups[0].symbols[0]), 'NASDAQ:QQQ');
  assert.deepEqual(mappingOf(value, 'CBOE:XYZ'), { id: 'NASDAQ:QQQ', name: 'Invesco QQQ' });
});

test('a mapping to the same code clears it, and so does a null feed', () => {
  const value = list();
  applyMapping(value, 'CBOE:XYZ', { id: 'NASDAQ:QQQ', name: 'QQQ' });
  applyMapping(value, 'CBOE:XYZ', { id: 'CBOE:XYZ' });
  assert.equal(mapOf(value.tabs[0].groups[0].symbols[0]), null);
  assert.equal('mapName' in value.tabs[0].groups[0].symbols[0], false);

  applyMapping(value, 'CBOE:XYZ', { id: 'NASDAQ:QQQ', name: 'QQQ' });
  applyMapping(value, 'CBOE:XYZ', null);
  assert.equal(mapOf(value.tabs[0].groups[0].symbols[0]), null);
});

test('the feed codes of a request carry no repeats', () => {
  const value = list();
  applyMapping(value, 'CBOE:XYZ', { id: 'NASDAQ:QQQ' });
  assert.deepEqual(feedIdsOf(value, ['CBOE:XYZ', 'SSE:600519']).sort(), ['NASDAQ:QQQ', 'SSE:600519']);
  assert.deepEqual(feedIdsOf(value, ['CBOE:XYZ', 'CBOE:XYZ']), ['NASDAQ:QQQ']);
});
