import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ALL_PERMISSION_KEYS, PERMISSIONS } from '../src/config/constants';
import { buildCsv, sanitizeCsvCell } from '../src/utils/csv';
import { hashUserAgent, safeEqualHex, sha256Hex } from '../src/utils/crypto';
import { decryptJson, decryptText, encryptJson, encryptText, isEncryptedValue } from '../src/utils/encryption';
import {
  decodeDateIdCursor,
  decodeDateNumericIdCursor,
  decodeNameIdCursor,
  encodeCursor,
} from '../src/utils/cursor';
import { isTaskOverdue } from '../src/utils/dates';
import { hashPassword, verifyPassword } from '../src/utils/password';
import { resolveEffectivePermissions } from '../src/utils/permissions';

describe('Password hashing (Node scrypt)', () => {
  it('hashes and verifies a strong password with random salts', async () => {
    const h1 = await hashPassword('Admin@Secure2026!');
    const h2 = await hashPassword('Admin@Secure2026!');
    assert.notEqual(h1, h2);
    assert.equal(await verifyPassword('Admin@Secure2026!', h1), true);
    assert.equal(await verifyPassword('WrongPassword!', h1), false);
  });
});

describe('Crypto helpers', () => {
  it('normalizes user agent hash and compares hex safely', () => {
    const a = hashUserAgent('  Mozilla/5.0 Chrome/130  ');
    const b = hashUserAgent('mozilla/5.0 chrome/130');
    assert.equal(safeEqualHex(a, b), true);
    assert.equal(safeEqualHex(a, sha256Hex('other')), false);
  });
});

describe('CSV formula injection protection', () => {
  it('prefixes formula characters with an apostrophe and escapes quotes', () => {
    assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
    assert.equal(sanitizeCsvCell('+cmd'), `"'+cmd"`);
    assert.equal(sanitizeCsvCell('-100'), `"'-100"`);
    assert.equal(sanitizeCsvCell('@alert'), `"'@alert"`);
    assert.equal(sanitizeCsvCell('Client "Alpha"'), `"Client ""Alpha"""`);
  });

  it('builds valid CRLF CSV documents', () => {
    const out = buildCsv(
      [{ id: 'OP-1', note: '=HYPERLINK("http://x")' }],
      [
        { key: 'id', header: 'ID' },
        { key: 'note', header: 'Note' },
      ]
    );
    assert.equal(out, `"ID","Note"\r\n"OP-1","'=HYPERLINK(""http://x"")"`);
  });
});

describe('RBAC permission resolver', () => {
  it('always grants all permissions to system admin', () => {
    const perms = resolveEffectivePermissions(true, [], [
      { permissionKey: PERMISSIONS.TASKS_DELETE, effect: 'deny' },
    ]);
    assert.equal(perms.length, ALL_PERMISSION_KEYS.length);
  });

  it('applies allow and deny overrides with deny precedence', () => {
    const perms = resolveEffectivePermissions(
      false,
      [PERMISSIONS.TASKS_VIEW_OWN, PERMISSIONS.CLIENTS_VIEW],
      [
        { permissionKey: PERMISSIONS.REPORTS_EXPORT_CSV, effect: 'allow' },
        { permissionKey: PERMISSIONS.CLIENTS_VIEW, effect: 'deny' },
        { permissionKey: PERMISSIONS.REPORTS_EXPORT_CSV, effect: 'deny' },
      ]
    );
    assert.deepEqual(perms, [PERMISSIONS.TASKS_VIEW_OWN]);
  });
});

describe('TAT overdue check', () => {
  it('marks incomplete tasks past due date as overdue', () => {
    assert.equal(isTaskOverdue('Pending', '2026-12-30', '2026-12-31'), true);
    assert.equal(isTaskOverdue('Pending', '2026-12-31', '2026-12-31'), false);
    assert.equal(isTaskOverdue('Completed', '2026-12-01', '2026-12-31'), false);
  });
});

describe('AES-256-GCM field encryption', () => {
  const testKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  it('encrypts with random IV, round-trips UTF-8 text and JSON, and rejects tampering', () => {
    const c1 = encryptText('Sensitive checker remark', testKey);
    const c2 = encryptText('Sensitive checker remark', testKey);
    assert.ok(isEncryptedValue(c1));
    assert.notEqual(c1, c2);
    assert.equal(decryptText(c1, testKey), 'Sensitive checker remark');

    // Legacy plaintext passes through untouched
    assert.equal(decryptText('legacy plain', testKey), 'legacy plain');

    // Tampered ciphertext fails authentication tag check
    const parts = c1.split(':');
    parts[4] = parts[4].slice(0, -2) + (parts[4].endsWith('aa') ? 'bb' : 'aa');
    assert.throws(() => decryptText(parts.join(':'), testKey));

    // Encrypted JSON metadata round-trip
    const encMeta = encryptJson({ remarks: 'Approved with note', count: 2 }, testKey);
    assert.ok(typeof encMeta._enc === 'string');
    assert.deepEqual(decryptJson(encMeta, testKey), { remarks: 'Approved with note', count: 2 });
  });
});

describe('Keyset cursor pagination helpers', () => {
  it('encodes and validates UUID, numeric, and name cursors cleanly', () => {
    const uuid = '3f8c8c0a-2091-460c-ad62-8bca4b92ae73';
    const ts = '2027-01-01T10:00:00.000Z';

    const c1 = encodeCursor({ createdAt: ts, id: uuid });
    assert.deepEqual(decodeDateIdCursor(c1), { createdAt: ts, id: uuid });

    const c2 = encodeCursor({ createdAt: ts, id: 42 });
    assert.deepEqual(decodeDateNumericIdCursor(c2), { createdAt: ts, id: 42 });

    const c3 = encodeCursor({ name: 'Aarav Patel HUF', id: uuid });
    assert.deepEqual(decodeNameIdCursor(c3), { name: 'Aarav Patel HUF', id: uuid });

    assert.throws(() => decodeDateIdCursor('not-valid-cursor'));
    assert.throws(() => decodeDateNumericIdCursor(encodeCursor({ createdAt: ts, id: -1 })));
    assert.throws(() => decodeNameIdCursor(encodeCursor({ name: 'Bad', id: 'nope' })));
  });
});
