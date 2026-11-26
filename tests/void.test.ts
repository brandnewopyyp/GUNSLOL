import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  BADGE_CATALOG,
  DEFAULT_APPEARANCE,
  DEFAULT_EFFECTS,
  DEFAULT_MUSIC,
  PROFILE_FONTS,
  PROFILE_LAYOUTS,
  RESERVED_USERNAMES,
  SOCIAL_PLATFORMS,
  detectPlatformFromUrl,
  isSafeExternalUrl,
  isSafeSocialUrl,
  normalizeSocialInput,
  normalizeUsername,
  parseThemeShareCode,
  sanitizeLegacyMusicConfig,
  serializeThemeShareCode,
  validateUsernameFormat,
} from '../src/lib/constants.ts';
import { detectMediaByMagicBytes } from '../src/lib/mediaSignatures.ts';

function runUnitTests() {
  // 1. Username normalization & reserved protection
  assert.equal(normalizeUsername('  Kael_01! '), 'kael_01');
  assert.equal(normalizeUsername('UPPER-Case99'), 'upper-case99');
  assert.equal(validateUsernameFormat('kael').valid, true);
  assert.equal(validateUsernameFormat('k').valid, true);
  assert.equal(validateUsernameFormat('a'.repeat(32)).valid, true);
  assert.equal(validateUsernameFormat('a'.repeat(33)).valid, false);
  assert.equal(validateUsernameFormat('').valid, false);
  assert.equal(validateUsernameFormat('bad user').valid, false);

  for (const reserved of ['admin', 'administrator', 'dashboard', 'api', 'pricing', 'uploads']) {
    assert.equal(RESERVED_USERNAMES.has(reserved), true);
    assert.equal(validateUsernameFormat(reserved).valid, false);
  }

  // 2. URL safety (XSS / dangerous protocol blocking)
  assert.equal(isSafeExternalUrl('https://discord.gg/void'), true);
  assert.equal(isSafeExternalUrl('http://example.com/path?a=1'), true);
  assert.equal(isSafeExternalUrl('/uploads/1234.png'), true);
  assert.equal(isSafeExternalUrl('/src/assets/images/hero.jpg'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('JAVASCRIPT:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeExternalUrl('vbscript:msgbox(1)'), false);
  assert.equal(isSafeExternalUrl('file:///etc/passwd'), false);
  assert.equal(isSafeExternalUrl('   '), false);

  // 3. Platform auto-detection
  assert.equal(detectPlatformFromUrl('https://discord.gg/abc'), 'discord');
  assert.equal(detectPlatformFromUrl('https://github.com/user'), 'github');
  assert.equal(detectPlatformFromUrl('https://open.spotify.com/track/123'), 'spotify');
  assert.equal(detectPlatformFromUrl('https://x.com/handle'), 'x');
  assert.equal(detectPlatformFromUrl('https://youtu.be/xyz'), 'youtube');
  assert.equal(detectPlatformFromUrl('https://t.me/voidlol'), 'telegram');
  assert.equal(detectPlatformFromUrl('https://myblog.dev'), 'website');

  // 4. Badge governance invariants
  assert.equal(BADGE_CATALOG.founder.serverAssigned, true);
  assert.equal(BADGE_CATALOG.staff.serverAssigned, true);
  assert.equal(BADGE_CATALOG.premium.serverAssigned, true);
  assert.equal(BADGE_CATALOG.verified.serverAssigned, true);
  assert.equal(BADGE_CATALOG.community.serverAssigned, false);

  // 5. Layout & font tier gating
  const freeLayouts = PROFILE_LAYOUTS.filter((l) => !l.premiumOnly);
  const premiumLayouts = PROFILE_LAYOUTS.filter((l) => l.premiumOnly);
  assert.equal(freeLayouts.length >= 4, true);
  assert.equal(premiumLayouts.length >= 4, true);
  assert.equal(PROFILE_FONTS.some((f) => !f.premiumOnly && f.id === DEFAULT_APPEARANCE.fontFamily), true);
  assert.equal(DEFAULT_EFFECTS.reduceMotion, false);

  // 6. Theme Share Code serialization & XSS/bounds sanitization
  const code = serializeThemeShareCode({
    layout: 'floating-card',
    appearance: DEFAULT_APPEARANCE,
    effects: { ...DEFAULT_EFFECTS, particleEffect: 'sparkles', avatarEffect: 'pulse-ring' },
  });
  assert.equal(code.startsWith('VOID-THEME:'), true);
  const decoded = parseThemeShareCode(code);
  assert.equal(decoded.layout, 'floating-card');
  assert.equal(decoded.effects.particleEffect, 'sparkles');
  assert.equal(decoded.effects.avatarEffect, 'pulse-ring');

  // Ensure malicious imported theme JSON strips dangerous URLs and clamps sliders
  const maliciousTheme = JSON.stringify({
    layout: 'not-a-real-layout',
    appearance: {
      backgroundImageUrl: 'javascript:alert(1)',
      customFontUrl: 'data:text/html,<script>alert(1)</script>',
      cardOpacity: 9999,
      cardBlur: -50,
    },
    effects: {
      customCursorUrl: 'javascript:evil()',
      typewriterSpeed: 99999,
    },
  });
  const sanitized = parseThemeShareCode(maliciousTheme);
  assert.equal(sanitized.layout, undefined);
  assert.equal(sanitized.appearance.backgroundImageUrl, undefined);
  assert.equal(sanitized.appearance.customFontUrl, undefined);
  assert.equal(sanitized.appearance.cardOpacity, 100);
  assert.equal(sanitized.appearance.cardBlur, 0);
  assert.equal(sanitized.effects.customCursorUrl, undefined);
  assert.equal(sanitized.effects.typewriterSpeed, 200);

  // 7. RFC 6238 HMAC-SHA1 TOTP computation against standard SHA1 test vector ("12345678901234567890" at t=59 => 94287082 -> 287082)
  const key = Buffer.from('12345678901234567890', 'ascii');
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(Math.floor(59 / 30)), 0);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  const totp6 = String(binCode % 1_000_000).padStart(6, '0');
  assert.equal(totp6, '287082');

  // 8. Background position, scale, and opacity sanitization bounds
  const bgTheme = parseThemeShareCode(
    JSON.stringify({
      appearance: {
        backgroundPosition: 'top',
        backgroundScale: 240,
        backgroundOpacity: 2,
      },
    })
  );
  assert.equal(bgTheme.appearance.backgroundPosition, 'top');
  assert.equal(bgTheme.appearance.backgroundScale, 160);
  assert.equal(bgTheme.appearance.backgroundOpacity, 10);

  const invalidPos = parseThemeShareCode(
    JSON.stringify({
      appearance: { backgroundPosition: 'diagonal' },
    })
  );
  assert.equal(invalidPos.appearance.backgroundPosition, undefined);

  // 9. Magic byte signature validation (PNG, GIF, WEBP, WAV, OGG, M4A, MP4, MP3, WEBM, WOFF2, and HTML/XSS block)
  const pngSig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.deepEqual(detectMediaByMagicBytes(pngSig), { mimeType: 'image/png', ext: 'png', category: 'image' });

  const gifSig = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(detectMediaByMagicBytes(gifSig), { mimeType: 'image/gif', ext: 'gif', category: 'image' });

  const oggSig = Buffer.from('OggS\x00\x02\x00\x00\x00\x00\x00\x00', 'latin1');
  assert.deepEqual(detectMediaByMagicBytes(oggSig), { mimeType: 'audio/ogg', ext: 'ogg', category: 'audio' });

  const m4aMajorSig = Buffer.from('\x00\x00\x00\x18ftypM4A \x00\x00\x00\x00M4A isom', 'latin1');
  assert.deepEqual(detectMediaByMagicBytes(m4aMajorSig), { mimeType: 'audio/mp4', ext: 'm4a', category: 'audio' });

  const m4aCompatSig = Buffer.from('\x00\x00\x00\x1cftypisom\x00\x00\x02\x00isomM4A ', 'latin1');
  assert.deepEqual(detectMediaByMagicBytes(m4aCompatSig), { mimeType: 'audio/mp4', ext: 'm4a', category: 'audio' });

  const mp4VideoSig = Buffer.from('\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isommp41', 'latin1');
  assert.deepEqual(detectMediaByMagicBytes(mp4VideoSig), { mimeType: 'video/mp4', ext: 'mp4', category: 'video' });

  const mp3Id3Sig = Buffer.from('ID3\x04\x00\x00\x00\x00\x00\x00\x00\x00', 'latin1');
  assert.deepEqual(detectMediaByMagicBytes(mp3Id3Sig), { mimeType: 'audio/mpeg', ext: 'mp3', category: 'audio' });

  const htmlPayload = Buffer.from('<!doctype html><script>alert(1)</script>', 'utf8');
  assert.equal(detectMediaByMagicBytes(htmlPayload), null);

  const svgPayload = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'utf8');
  assert.equal(detectMediaByMagicBytes(svgPayload), null);

  // 10. All 31 social platforms, handle normalization, and email mailto validation
  assert.equal(SOCIAL_PLATFORMS.length, 31);
  assert.equal(normalizeSocialInput('instagram', '@kael'), 'https://instagram.com/kael');
  assert.equal(normalizeSocialInput('telegram', '@void_admin'), 'https://t.me/void_admin');
  assert.equal(normalizeSocialInput('email', 'hello@void.lol'), 'mailto:hello@void.lol');
  assert.equal(isSafeSocialUrl('mailto:hello@void.lol', 'email'), true);
  assert.equal(isSafeSocialUrl('mailto:hello@void.lol', 'github'), false);
  assert.equal(isSafeSocialUrl('javascript:alert(1)', 'custom'), false);

  // 11. Empty default music & safe legacy seed cleanup without deleting uploaded music
  assert.equal(DEFAULT_MUSIC.enabled, false);
  assert.equal(DEFAULT_MUSIC.playlist.length, 0);
  assert.equal(DEFAULT_MUSIC.trackTitle, '');
  assert.equal(DEFAULT_MUSIC.audioUrl, '');

  const cleanedDemo = sanitizeLegacyMusicConfig({
    enabled: true,
    trackTitle: 'Midnight Telemetry',
    artistName: 'VOID Audio',
    audioUrl: '',
    playlist: [
      { id: 't1', title: 'Midnight Telemetry', artist: 'VOID Audio', url: '', artworkUrl: '' },
      { id: 't2', title: 'Obsidian Echoes', artist: 'VOID Audio', url: '', artworkUrl: '' },
    ],
  });
  assert.equal(cleanedDemo.enabled, false);
  assert.equal(cleanedDemo.playlist.length, 0);

  const keptUserMusic = sanitizeLegacyMusicConfig({
    enabled: true,
    trackTitle: '',
    artistName: '',
    audioUrl: '',
    playlist: [
      { id: 't1', title: 'Midnight Telemetry', artist: 'VOID Audio', url: '', artworkUrl: '' },
      { id: 'trk_user1', title: 'My Track', artist: 'Kael', url: '/uploads/abc123.mp3', artworkUrl: '' },
    ],
  });
  assert.equal(keptUserMusic.enabled, true);
  assert.equal(keptUserMusic.playlist.length, 1);
  assert.equal(keptUserMusic.playlist[0].url, '/uploads/abc123.mp3');

  // 12. Social icon theme appearance bounds
  const iconTheme = parseThemeShareCode(
    JSON.stringify({
      appearance: {
        socialIconSize: 99,
        socialIconSpacing: 2,
        socialIconColorMode: 'custom',
        socialIconCustomColor: '#9B87F5',
        socialIconGlow: false,
        socialIconHoverAnimation: true,
      },
    })
  );
  assert.equal(iconTheme.appearance.socialIconSize, 36);
  assert.equal(iconTheme.appearance.socialIconSpacing, 6);
  assert.equal(iconTheme.appearance.socialIconColorMode, 'custom');
  assert.equal(iconTheme.appearance.socialIconGlow, false);
  assert.equal(iconTheme.appearance.socialIconHoverAnimation, true);

  console.log('All VOID.LOL unit validation checks passed.');
}

async function runLiveApiChecks() {
  const baseUrl = process.env.VOID_TEST_URL;
  if (!baseUrl) return;

  // 1. Health endpoint & security headers
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(healthRes.headers.get('x-powered-by'), null);
  const healthBody = (await healthRes.json()) as { status: string; service: string };
  assert.equal(healthBody.status, 'ok');
  assert.equal(healthBody.service, 'void.lol');

  // 2. Integration flags endpoint (never leaks secrets)
  const cfgRes = await fetch(`${baseUrl}/api/config/integrations`);
  assert.equal(cfgRes.status, 200);
  const cfgBody = (await cfgRes.json()) as Record<string, unknown>;
  assert.equal(typeof cfgBody.stripeConfigured, 'boolean');
  assert.equal(typeof cfgBody.discordConfigured, 'boolean');
  assert.equal(typeof cfgBody.discordBotConfigured, 'boolean');
  assert.equal('STRIPE_SECRET_KEY' in cfgBody, false);
  assert.equal('DISCORD_CLIENT_SECRET' in cfgBody, false);
  assert.equal('DISCORD_BOT_TOKEN' in cfgBody, false);

  // 2b. Discord Presence endpoint validation & fail-closed format
  const badPresenceRes = await fetch(`${baseUrl}/api/discord/presence/not-a-snowflake`);
  assert.equal(badPresenceRes.status, 400);
  const okPresenceRes = await fetch(`${baseUrl}/api/discord/presence/123456789012345678`);
  assert.equal(okPresenceRes.status, 200);
  const presenceBody = (await okPresenceRes.json()) as Record<string, unknown>;
  assert.equal(typeof presenceBody.configured, 'boolean');
  assert.equal(typeof presenceBody.available, 'boolean');

  // 3. Protected endpoints fail closed when unauthenticated
  const protectedCalls: Array<[string, RequestInit?]> = [
    ['/api/files/upload', { method: 'POST' }],
    ['/api/files/00000000-0000-0000-0000-000000000000.png', { method: 'DELETE' }],
    ['/api/payments/checkout', { method: 'POST' }],
    ['/api/oauth/discord/url', { method: 'GET' }],
    ['/api/oauth/discord/verify', { method: 'POST' }],
    ['/api/2fa/setup', { method: 'POST' }],
    ['/api/2fa/verify', { method: 'POST' }],
    ['/api/2fa/state', { method: 'POST' }],
    ['/api/2fa/recovery-codes', { method: 'POST' }],
    ['/api/sessions/revoke-all', { method: 'POST' }],
    ['/api/domains/verify', { method: 'POST' }],
    ['/api/domains/sync-username', { method: 'PATCH' }],
    ['/api/domains/example.com', { method: 'DELETE' }],
  ];
  for (const [endpoint, init] of protectedCalls) {
    const res: globalThis.Response = await fetch(`${baseUrl}${endpoint}`, init);
    assert.equal(res.status, 401, `Expected 401 for unauthenticated ${endpoint}, got ${res.status}`);
  }

  // 4. Custom domain host resolution endpoint (blocks local/IP hosts)
  for (const host of ['localhost', '127.0.0.1']) {
    const resolveRes: globalThis.Response = await fetch(`${baseUrl}/api/domains/resolve?host=${host}`);
    assert.equal(resolveRes.status, 200);
    const resolveBody = (await resolveRes.json()) as { customDomain: boolean };
    assert.equal(resolveBody.customDomain, false);
  }

  // 5. Path traversal, hidden sidecars & invalid filename rejection on /uploads
  for (const unsafePath of [
    '/uploads/..%2Fpackage.json',
    '/uploads/.ownership.json',
    '/uploads/.domains.json',
    '/uploads/.security.json',
    '/uploads/not-a-valid-file.html',
  ]) {
    const res: globalThis.Response = await fetch(`${baseUrl}${unsafePath}`);
    assert.equal(res.status, 404, `Expected 404 for ${unsafePath}, got ${res.status}`);
  }

  // 6. Public SPA routes return HTML
  for (const route of ['/', '/pricing', '/features', '/leaderboard', '/report']) {
    const pageRes: globalThis.Response = await fetch(`${baseUrl}${route}`);
    assert.equal(pageRes.status, 200);
    const html = await pageRes.text();
    assert.equal(html.includes('id="root"'), true);
  }

  console.log('All VOID.LOL live HTTP integration checks passed.');
}

async function main() {
  runUnitTests();
  await runLiveApiChecks();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
