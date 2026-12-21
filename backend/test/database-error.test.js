const test = require('node:test');
const assert = require('node:assert/strict');
const { formatDbError } = require('../src/database');

test('formatDbError: direct supabase.co host mentions IPv6 and Connection Pooler', () => {
  const err = Object.assign(new Error('getaddrinfo ENOTFOUND db.example.supabase.co'), {
    code: 'ENOTFOUND',
    hostname: 'db.example.supabase.co'
  });
  const formatted = formatDbError(err);
  assert.equal(formatted.code, 'ENOTFOUND');
  assert.match(formatted.message, /IPv6/);
  assert.match(formatted.message, /Connection Pooler/);
});

test('formatDbError: pooler.supabase.com host reports network/DNS issue instead of misleading IPv6 message', () => {
  const err = Object.assign(new Error('getaddrinfo ENOTFOUND aws-0-sa-east-1.pooler.supabase.com'), {
    code: 'ENOTFOUND',
    hostname: 'aws-0-sa-east-1.pooler.supabase.com'
  });
  const formatted = formatDbError(err);
  assert.equal(formatted.code, 'ENOTFOUND');
  assert.match(formatted.message, /Connection Pooler/);
  assert.match(formatted.message, /internet, DNS, VPN ou firewall/);
  assert.doesNotMatch(formatted.message, /IPv6/);
});
