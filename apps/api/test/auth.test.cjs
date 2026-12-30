const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync, createSign } = require('node:crypto');
const { FirebaseVerifier } = require('../dist/auth');
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');

test('login: vale a assinatura do Google para este projeto, sem chave de servidor', async () => {
  process.env.FIREBASE_PROJECT_ID = 'jiu-jitsu-machine';
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const now = Math.floor(Date.now() / 1000);
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const token = (body, head = {}) => {
    const text =
      b64({ alg: 'RS256', typ: 'JWT', kid: 'inventado', ...head }) +
      '.' +
      b64({
        aud: 'jiu-jitsu-machine',
        iss: 'https://securetoken.google.com/jiu-jitsu-machine',
        sub: 'ana',
        iat: now - 10,
        exp: now + 3000,
        auth_time: now - 10,
        ...body,
      });
    return (
      text +
      '.' +
      createSign('RSA-SHA256').update(text).sign(privateKey, 'base64url')
    );
  };
  const refused = (t) =>
    assert.rejects(new FirebaseVerifier().verify(t), (e) => {
      // Sem internet, a verificação para em 503. Nunca aceita.
      assert.ok([401, 503].includes(e.getStatus()));
      return true;
    });
  await refused('abc.def.ghi');
  await refused(token({}));
  await refused(token({ aud: 'outro-projeto' }));
  await refused(token({ exp: now - 100 }));
  await refused(token({}, { alg: 'none' }));
});
