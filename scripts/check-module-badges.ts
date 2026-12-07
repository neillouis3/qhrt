import assert from 'node:assert/strict';
import {
  badgeArtKind,
  badgeForModule,
  badgeIconScaleOf,
  badgeShapeOf,
  inspectBadgeUpload,
  isBadgeIconScale,
  isBadgePreset,
  isBadgeShape,
} from '../lib/moduleBadges';

const sleep = badgeForModule('sleep', null);
assert.equal(sleep.preset, 'sleep-bed');
assert.equal(sleep.imageUrl, null);
assert.equal(badgeArtKind(sleep), 'sleep-bed');

const body = badgeForModule('body-composition', null);
assert.equal(body.preset, 'body-arm');
assert.equal(badgeArtKind(body), 'body-arm');

const custom = badgeForModule('sleep', {
  preset: 'sleep-bed',
  mime_type: 'image/png',
  updated_at: '2026-11-23T00:00:00.000Z',
});
assert.equal(badgeArtKind(custom), 'custom');
assert.match(custom.imageUrl ?? '', /^\/api\/modules\/sleep\/badge\?v=/);

const cleared = badgeForModule('sleep', { preset: 'star', mime_type: null, updated_at: '2026-11-23T00:00:00.000Z' });
assert.equal(cleared.preset, 'star');
assert.equal(cleared.imageUrl, null);
assert.equal(badgeArtKind(cleared), 'star');

assert.equal(badgeForModule('qhrt-foundation', { preset: 'not-a-badge' }).preset, 'star');
assert.equal(isBadgePreset('body-arm'), true);
assert.equal(isBadgePreset('moon'), true);
assert.equal(isBadgePreset('comet'), false);
assert.equal(isBadgeShape('stamp'), true);
assert.equal(isBadgeShape('triangle'), false);
assert.equal(badgeShapeOf(null), 'circle');
assert.equal(isBadgeShape('heart'), false);
assert.equal(badgeForModule('qhrt-foundation', { preset: 'star', shape: 'heart' }).shape, 'circle');
assert.equal(badgeForModule('qhrt-foundation', { preset: 'star', shape: 'stamp' }).shape, 'stamp');
assert.equal(isBadgeIconScale('lg'), true);
assert.equal(isBadgeIconScale('xl'), false);
assert.equal(badgeIconScaleOf(null), 'md');
assert.equal(badgeForModule('qhrt-foundation', { preset: 'star', icon_scale: 'lg' }).iconScale, 'lg');
assert.equal(badgeForModule('qhrt-foundation', { preset: 'star', icon_scale: 'huge' }).iconScale, 'md');

const text = new TextEncoder().encode('not-an-image');
assert.equal('error' in inspectBadgeUpload(text), true);
assert.equal('error' in inspectBadgeUpload(new Uint8Array()), true);
assert.equal('error' in inspectBadgeUpload(new Uint8Array(350_001)), true);

const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const accepted = inspectBadgeUpload(png);
assert.equal('mime' in accepted && accepted.mime, 'image/png');

console.log('module badge checks passed');
