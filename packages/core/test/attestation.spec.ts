// Attestation unit tests
import { describe, it, expect, afterEach } from 'vitest';
import {
  Attestation,
  ATTESTATION_TYPE,
  registerWalletAdapter,
  type WalletAdapter,
} from '../src/index.js';
import { base64urlDecode, base64urlEncode } from '../src/util.js';
import { ed25519 } from '@noble/curves/ed25519.js';
import {
  expectAttestationError,
  expectAttestationErrorSync,
  signerFromKey,
  tamperPayload,
  tamperPayloadJson,
} from './test-utils.js';

describe('Attestation: roundtrip issue → decode', () => {
  it('all payload fields match; subjectName normalized', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);

    const att = await Attestation.issue(
      signerFromKey(signerKey),
      signerPub,
      'Station-001',
      { scopes: ['read'], maxSessionTtl: 3600 }
    );

    const decoded = Attestation.decode(att.token);
    expect(decoded.typ).toBe(ATTESTATION_TYPE);
    expect(decoded.subjectName).toBe('station-001');
    expect(decoded.subjectId).toBe(base64urlEncode(signerPub));
    expect(decoded.grant.scopes).toEqual(['read']);
    expect(decoded.grant.maxSessionTtl).toBe(3600);
    expect(typeof decoded.iat).toBe('number');
    expect(typeof decoded.exp).toBe('number');
    expect(typeof decoded.jti).toBe('string');
  });
});

describe('Attestation: determinism', () => {
  it('two issue calls with same inputs produce identical tokens', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);

    const opts = { jti: 'fixed', now: 1700000000 };
    const grant = { scopes: ['read', 'write'], maxSessionTtl: 7200 };

    const att1 = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test-handle', grant, opts
    );
    const att2 = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test-handle', grant, opts
    );

    expect(att1.token).toBe(att2.token);
    expect(att1.token.split('.')).toHaveLength(2);
  });
});

describe('Attestation: pattern validation in issue', () => {
  it('["connector-*"] ok', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600, subNamePatterns: ['connector-*'] }
    );
    expect(att).toBeTruthy();
  });

  it('["*"] ok', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600, subNamePatterns: ['*'] }
    );
    expect(att).toBeTruthy();
  });

  it('["a*b"] → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    await expectAttestationError(
      Attestation.issue(
        signerFromKey(signerKey), signerPub, 'test',
        { scopes: ['read'], maxSessionTtl: 3600, subNamePatterns: ['a*b'] }
      ),
      'MALFORMED', 'FORMAT'
    );
  });

  it('["*b"] → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    await expectAttestationError(
      Attestation.issue(
        signerFromKey(signerKey), signerPub, 'test',
        { scopes: ['read'], maxSessionTtl: 3600, subNamePatterns: ['*b'] }
      ),
      'MALFORMED', 'FORMAT'
    );
  });
});

describe('Attestation: matchNamePattern', () => {
  it('("connector-1", ["connector-*"]) → true', () => {
    expect(Attestation.matchNamePattern('connector-1', ['connector-*'])).toBe(true);
  });

  it('("meter-1", ["connector-*"]) → false', () => {
    expect(Attestation.matchNamePattern('meter-1', ['connector-*'])).toBe(false);
  });

  it('("anything", ["*"]) → true', () => {
    expect(Attestation.matchNamePattern('anything', ['*'])).toBe(true);
  });

  it('("connector-1", ["connector-1"]) → true (exact)', () => {
    expect(Attestation.matchNamePattern('connector-1', ['connector-1'])).toBe(true);
  });

  it('("connector-1", ["meter-*","connector-*"]) → true (any match)', () => {
    expect(Attestation.matchNamePattern('connector-1', ['meter-*', 'connector-*'])).toBe(true);
  });
});

describe('Attestation: decode rejects malformed', () => {
  it('rejects "no-dot-here"', () => {
    expectAttestationErrorSync(
      () => Attestation.decode('no-dot-here'),
      'MALFORMED', 'FORMAT'
    );
  });

  it('rejects "bad chars!.sig"', () => {
    expectAttestationErrorSync(
      () => Attestation.decode('bad chars!.sig'),
      'MALFORMED', 'FORMAT'
    );
  });

  it('rejects payload > 2048 bytes', () => {
    const bigPayload = JSON.stringify({
      typ: ATTESTATION_TYPE,
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: 3600 },
      iat: 1700000000,
      exp: 1700003600,
      jti: 'test-jti',
      fake: 'x'.repeat(3000),
    });
    const payloadB64 = btoa(bigPayload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const token = `${payloadB64}.fakesig`;
    expectAttestationErrorSync(
      () => Attestation.decode(token),
      'MALFORMED', 'FORMAT'
    );
  });

  it('rejects non-JSON payload', () => {
    const payloadB64 = btoa('not json{{{').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const token = `${payloadB64}.fakesig`;
    expectAttestationErrorSync(
      () => Attestation.decode(token),
      'MALFORMED', 'FORMAT'
    );
  });

  it('rejects valid JSON without jti', () => {
    const payload = JSON.stringify({
      typ: ATTESTATION_TYPE,
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: 3600 },
      iat: 1700000000,
      exp: 1700003600,
    });
    const payloadB64 = btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const token = `${payloadB64}.fakesig`;
    expectAttestationErrorSync(
      () => Attestation.decode(token),
      'MALFORMED', 'FORMAT'
    );
  });

  it('rejects typ !== ATTESTATION_TYPE', () => {
    const payload = JSON.stringify({
      typ: 'wrong/type',
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: 3600 },
      iat: 1700000000,
      exp: 1700003600,
      jti: 'test-jti',
    });
    const payloadB64 = btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const token = `${payloadB64}.fakesig`;
    expectAttestationErrorSync(
      () => Attestation.decode(token),
      'MALFORMED', 'FORMAT'
    );
  });

  it('rejects maxSessionTtl: 0', () => {
    const payload = JSON.stringify({
      typ: ATTESTATION_TYPE,
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: 0 },
      iat: 1700000000,
      exp: 1700003600,
      jti: 'test-jti',
    });
    const payloadB64 = btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const token = `${payloadB64}.fakesig`;
    expectAttestationErrorSync(
      () => Attestation.decode(token),
      'MALFORMED', 'FORMAT'
    );
  });

  it('rejects maxSessionTtl: -5', () => {
    const payload = JSON.stringify({
      typ: ATTESTATION_TYPE,
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: -5 },
      iat: 1700000000,
      exp: 1700003600,
      jti: 'test-jti',
    });
    const payloadB64 = btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const token = `${payloadB64}.fakesig`;
    expectAttestationErrorSync(
      () => Attestation.decode(token),
      'MALFORMED', 'FORMAT'
    );
  });

  it('rejects maxSessionTtl: NaN (JSON.stringify → null, type check catches)', () => {
    const payload = JSON.stringify({
      typ: ATTESTATION_TYPE,
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: NaN },
      iat: 1700000000,
      exp: 1700003600,
      jti: 'test-jti',
    });
    const payloadB64 = btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const token = `${payloadB64}.fakesig`;
    expectAttestationErrorSync(
      () => Attestation.decode(token),
      'MALFORMED', 'FORMAT'
    );
  });
});

describe('Attestation: verifySignature', () => {
  it('valid signature → true', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);

    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600 }
    );

    const valid = await Attestation.verifySignature(att.token, signerPub);
    expect(valid).toBe(true);
  });

  it('wrong key → false', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);

    const attackerKey = crypto.getRandomValues(new Uint8Array(32));
    const attackerPub = ed25519.getPublicKey(attackerKey);

    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600 }
    );

    const valid = await Attestation.verifySignature(att.token, attackerPub);
    expect(valid).toBe(false);
  });

  it('malformed signature length → false, not throw', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600 }
    );
    const parts = att.token.split('.');
    const shortSig = base64urlEncode(crypto.getRandomValues(new Uint8Array(10)));
    const valid = await Attestation.verifySignature(
      `${parts[0]}.${shortSig}`, signerPub
    );
    expect(valid).toBe(false);
  });

  it('structurally invalid token still throws MALFORMED (not swallowed to false)', async () => {
    const signerPub = ed25519.getPublicKey(new Uint8Array(32));
    await expectAttestationError(
      Attestation.verifySignature('no-dot-here', signerPub),
      'MALFORMED', 'FORMAT'
    );
  });

  it('tampered payload → false', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);

    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600 }
    );

    const tamperedToken = tamperPayload(att.token, (obj) => {
      (obj.grant as Record<string, unknown>).scopes = ['write'];
    });

    const valid = await Attestation.verifySignature(tamperedToken, signerPub);
    expect(valid).toBe(false);
  });
});

describe('Attestation: subjectPublicKey length', () => {
  it('16 bytes → throw /32 bytes/', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const shortPub = new Uint8Array(16).fill(1);

    await expectAttestationError(
      Attestation.issue(
        signerFromKey(signerKey), shortPub, 'test',
        { scopes: ['read'], maxSessionTtl: 3600 }
      ),
      'MALFORMED', 'FORMAT'
    );
  });
});

describe('Attestation.issue: grant validation contract', () => {
  it('grant.scopes not an array → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    await expectAttestationError(
      Attestation.issue(
        signerFromKey(signerKey), signerKey, 'test',
        { scopes: 'read' as unknown as string[], maxSessionTtl: 3600 }
      ),
      'MALFORMED', 'FORMAT'
    );
  });

  it('grant.maxSessionTtl = 0 → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    await expectAttestationError(
      Attestation.issue(
        signerFromKey(signerKey), signerKey, 'test',
        { scopes: ['read'], maxSessionTtl: 0 }
      ),
      'MALFORMED', 'FORMAT'
    );
  });

  it('grant.audiences not an array → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    await expectAttestationError(
      Attestation.issue(
        signerFromKey(signerKey), signerKey, 'test',
        {
          scopes: ['read'], maxSessionTtl: 3600,
          audiences: 'app' as unknown as string[],
        }
      ),
      'MALFORMED', 'FORMAT'
    );
  });

  it('grant.subNamePatterns not an array → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    await expectAttestationError(
      Attestation.issue(
        signerFromKey(signerKey), signerKey, 'test',
        {
          scopes: ['read'], maxSessionTtl: 3600,
          subNamePatterns: 'connector-*' as unknown as string[],
        }
      ),
      'MALFORMED', 'FORMAT'
    );
  });
});

describe('Attestation: no undefined fields in serialization', () => {
  it('grant without audiences/subNamePatterns → keys absent in JSON', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);

    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600 }
    );

    const parts = att.token.split('.');
    const payloadBytes = base64urlDecode(parts[0]);
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Record<string, unknown>;
    const grant = parsed.grant as Record<string, unknown>;

    expect(grant.audiences).toBeUndefined();
    expect(grant.subNamePatterns).toBeUndefined();
  });

  it('grant with audiences = [] → key present and equals []', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);

    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600, audiences: [] }
    );

    const parts = att.token.split('.');
    const payloadBytes = base64urlDecode(parts[0]);
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Record<string, unknown>;
    const grant = parsed.grant as Record<string, unknown>;

    expect(grant.audiences).toEqual([]);
  });
});

describe('Attestation: decode does not check time', () => {
  it('past iat/exp → decode passes', () => {
    const payload = JSON.stringify({
      typ: ATTESTATION_TYPE,
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: 3600 },
      iat: 1000000000,
      exp: 1000003600,
      jti: 'test-jti',
    });
    const payloadB64 = btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const token = `${payloadB64}.fakesig`;

    const decoded = Attestation.decode(token);
    expect(decoded.iat).toBe(1000000000);
    expect(decoded.exp).toBe(1000003600);
  });
});

describe('Attestation: decode rejects non-finite iat/exp and exp <= iat', () => {
  const basePayload = {
    typ: ATTESTATION_TYPE,
    subjectName: 'test',
    subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    grant: { scopes: ['read'], maxSessionTtl: 3600 },
    iat: 1000000000,
    exp: 1000003600,
    jti: 'test-jti',
  };

  // Synthetic fixtures — free encoder (btoa) is the independent
  // test-oracle (write-side fixture building; read-side uses the SUT codec).
  function decodeRawPayload(raw: string): void {
    const payloadB64 = btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    Attestation.decode(`${payloadB64}.fakesig`);
  }

  it('finite iat < exp → still decodes (no regression)', () => {
    const payloadB64 = btoa(JSON.stringify(basePayload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const decoded = Attestation.decode(`${payloadB64}.fakesig`);
    expect(decoded.iat).toBe(1000000000);
    expect(decoded.exp).toBe(1000003600);
  });

  it('exp < iat → MALFORMED/FORMAT', () => {
    expectAttestationErrorSync(
      () => decodeRawPayload(JSON.stringify({ ...basePayload, exp: 999999000 })),
      'MALFORMED', 'FORMAT'
    );
  });

  it('exp === iat → MALFORMED/FORMAT', () => {
    expectAttestationErrorSync(
      () => decodeRawPayload(JSON.stringify({ ...basePayload, exp: 1000000000 })),
      'MALFORMED', 'FORMAT'
    );
  });

  it('exp: 1e999 (parses as Infinity) → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600 },
      { jti: 'inf-exp', now: 1700000000, ttlSeconds: 3600 }
    );
    // JSON.stringify cannot emit Infinity — patch the raw payload JSON
    // with the 1e999 literal via the shared helper (same style as
    // session.spec); unchecked, `now > exp + skew` would be false
    // forever (fail-open expiry)
    const tampered = tamperPayloadJson(att.token, (json) => json.replace(/"exp":\d+/, '"exp":1e999'));
    expectAttestationErrorSync(() => Attestation.decode(tampered), 'MALFORMED', 'FORMAT');
  });

  it('iat: 1e999 (parses as Infinity) → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      { scopes: ['read'], maxSessionTtl: 3600 },
      { jti: 'inf-iat', now: 1700000000, ttlSeconds: 3600 }
    );
    const tampered = tamperPayloadJson(att.token, (json) => json.replace(/"iat":\d+/, '"iat":1e999'));
    expectAttestationErrorSync(() => Attestation.decode(tampered), 'MALFORMED', 'FORMAT');
  });
});

describe('Attestation: wallet fields in issue (v1 optional extensions §5.1)', () => {
  const CHAIN = 'solana:devnet';
  const GOOD_ADDRESS = 'GoodSolanaDevnetAddress';
  const grant = { scopes: ['read'], maxSessionTtl: 3600 };

  const issueWith = (walletOpts: Record<string, string>): Promise<Attestation> => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    return Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      grant,
      { jti: 'wallet-opts', now: 1700000000, ttlSeconds: 3600, ...walletOpts }
    );
  };

  // Fake adapter for the fail-closed tests; registered per-test,
  // disposed in afterEach (registry hygiene — §5.1 rule 5).
  const fakeAdapter: WalletAdapter = {
    chain: CHAIN,
    resolveWallet: async () => {
      throw new Error('resolveWallet is not exercised by issue-time validation');
    },
    isValidAddress: (address: string) => address === GOOD_ADDRESS,
  };
  let disposeAdapter: (() => void) | undefined;
  afterEach(() => {
    disposeAdapter?.();
    disposeAdapter = undefined;
  });

  it('subjectWallet + subjectWalletChain (no adapter registered) → ok, structural only', async () => {
    const att = await issueWith({
      subjectWallet: GOOD_ADDRESS,
      subjectWalletChain: CHAIN,
      subjectWalletPath: "m/44'/501'/0'/0'",
    });
    expect(att.payload.subjectWallet).toBe(GOOD_ADDRESS);
    expect(att.payload.subjectWalletChain).toBe(CHAIN);
    expect(att.payload.subjectWalletPath).toBe("m/44'/501'/0'/0'");
    // Canonical tail order: wallet fields follow jti.
    expect(Object.keys(att.payload).slice(-3)).toEqual(
      ['subjectWallet', 'subjectWalletChain', 'subjectWalletPath']
    );
  });

  it('byte-identity: the same inputs without wallet opts emit no tail fields', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const base = { scopes: ['read'], maxSessionTtl: 3600 };
    const plain = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', base,
      { jti: 'same', now: 1700000000, ttlSeconds: 3600 }
    );
    const withEmptyWalletOpts = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', base,
      { jti: 'same', now: 1700000000, ttlSeconds: 3600, subjectWallet: undefined }
    );
    expect(withEmptyWalletOpts.token).toBe(plain.token);
    expect(Object.keys(plain.payload)).not.toContain('subjectWallet');
  });

  it('subjectWalletChain without subjectWallet → MALFORMED/FORMAT', async () => {
    await expectAttestationError(
      issueWith({ subjectWalletChain: CHAIN }),
      'MALFORMED', 'FORMAT'
    );
  });

  it('subjectWallet without subjectWalletChain → MALFORMED/FORMAT', async () => {
    await expectAttestationError(
      issueWith({ subjectWallet: GOOD_ADDRESS }),
      'MALFORMED', 'FORMAT'
    );
  });

  it('subjectWalletPath without subjectWallet → MALFORMED/FORMAT', async () => {
    await expectAttestationError(
      issueWith({ subjectWalletPath: "m/44'/501'/0'/0'" }),
      'MALFORMED', 'FORMAT'
    );
  });

  it('whitespace in subjectWallet — space run, inner space, NBSP, trailing newline → MALFORMED/FORMAT', async () => {
    for (const bad of ['  ', 'abc def', '\u00a0', 'abc\n']) {
      await expectAttestationError(
        issueWith({ subjectWallet: bad, subjectWalletChain: CHAIN }),
        'MALFORMED', 'FORMAT'
      );
    }
  });

  it('invalid CAIP-2 in subjectWalletChain → MALFORMED/FORMAT', async () => {
    for (const badChain of ['solana', 'Solana:mainnet-beta', 'solana:', 's:mainnet-beta']) {
      await expectAttestationError(
        issueWith({ subjectWallet: GOOD_ADDRESS, subjectWalletChain: badChain }),
        'MALFORMED', 'FORMAT'
      );
    }
  });

  it('fail-closed: registered adapter rejects a bad address → MALFORMED/FORMAT', async () => {
    disposeAdapter = registerWalletAdapter(fakeAdapter);
    await expectAttestationError(
      issueWith({ subjectWallet: 'OffCurveOrGarbage', subjectWalletChain: CHAIN }),
      'MALFORMED', 'FORMAT'
    );
  });

  it('fail-closed positive: registered adapter accepts a good address → ok', async () => {
    disposeAdapter = registerWalletAdapter(fakeAdapter);
    const att = await issueWith({ subjectWallet: GOOD_ADDRESS, subjectWalletChain: CHAIN });
    expect(att.payload.subjectWallet).toBe(GOOD_ADDRESS);
  });

  it('decode tolerates wallet fields (string type only — no pairing/grammar at decode)', () => {
    // Hand-built payload with deliberately odd-but-string values:
    // decode must NOT re-run pairing or CAIP-2 checks (§5.1 rule 7).
    const payload = {
      typ: ATTESTATION_TYPE,
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: 3600 },
      iat: 1700000000,
      exp: 1700003600,
      jti: 'decode-tolerance',
      subjectWalletChain: 'not-a-caip2',
    };
    const payloadB64 = base64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
    const token = `${payloadB64}.${base64urlEncode(new Uint8Array(64))}`;
    const decoded = Attestation.decode(token);
    expect(decoded.subjectWalletChain).toBe('not-a-caip2');
  });

  it('decode rejects a non-string subjectWallet → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', grant,
      { jti: 'decode-type', now: 1700000000, ttlSeconds: 3600,
        subjectWallet: GOOD_ADDRESS, subjectWalletChain: CHAIN }
    );
    const tampered = tamperPayload(att.token, (p) => { p.subjectWallet = 42; });
    expectAttestationErrorSync(() => Attestation.decode(tampered), 'MALFORMED', 'FORMAT');
  });
});

describe('Attestation: serviceEndpoint in issue (v1 optional extension §5.2)', () => {
  const CHAIN = 'solana:devnet';
  const GOOD_ADDRESS = 'GoodSolanaDevnetAddress';
  const grant = { scopes: ['read'], maxSessionTtl: 3600 };

  const issueWith = (opts: Record<string, string | undefined>): Promise<Attestation> => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    return Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      grant,
      { jti: 'server-url-opts', now: 1700000000, ttlSeconds: 3600, ...opts }
    );
  };

  it('serviceEndpoint alone → ok, closes the canonical tail', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', grant,
      { jti: 'server-url-opts', now: 1700000000, ttlSeconds: 3600,
        serviceEndpoint: 'https://api.epam.com' }
    );
    expect(att.payload.serviceEndpoint).toBe('https://api.epam.com');
    expect(Object.keys(att.payload).slice(-1)).toEqual(['serviceEndpoint']);
    await expect(Attestation.verifySignature(att.token, signerPub)).resolves.toBe(true);
  });

  it('serviceEndpoint with wallet fields → emitted after subjectWalletPath', async () => {
    const att = await issueWith({
      subjectWallet: GOOD_ADDRESS,
      subjectWalletChain: CHAIN,
      subjectWalletPath: "m/44'/501'/0'/0'",
      serviceEndpoint: 'https://api.epam.com',
    });
    expect(Object.keys(att.payload).slice(-4)).toEqual(
      ['subjectWallet', 'subjectWalletChain', 'subjectWalletPath', 'serviceEndpoint']
    );
    // serviceEndpoint is independent of the wallet pairing rules.
    expect(att.payload.subjectWalletPath).toBe("m/44'/501'/0'/0'");
  });

  it('byte-identity: the same inputs without serviceEndpoint emit no tail field', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const base = { scopes: ['read'], maxSessionTtl: 3600 };
    const plain = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', base,
      { jti: 'same', now: 1700000000, ttlSeconds: 3600 }
    );
    const withEmptyServerUrl = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', base,
      { jti: 'same', now: 1700000000, ttlSeconds: 3600, serviceEndpoint: undefined }
    );
    expect(withEmptyServerUrl.token).toBe(plain.token);
    expect(Object.keys(plain.payload)).not.toContain('serviceEndpoint');
  });

  it('structural rejections: empty, whitespace (space run, NBSP, newline), over 512 chars', async () => {
    for (const bad of ['', ' ', 'a b', '\u00a0', 'a\nb', `https://x.com/${'a'.repeat(520)}`]) {
      await expectAttestationError(
        issueWith({ serviceEndpoint: bad }),
        'MALFORMED', 'FORMAT'
      );
    }
  });

  it('grammar rejections: relative URL, non-http scheme', async () => {
    for (const bad of ['api.epam.com', 'ftp://api.epam.com', 'javascript:alert(1)', '//api.epam.com']) {
      await expectAttestationError(
        issueWith({ serviceEndpoint: bad }),
        'MALFORMED', 'FORMAT'
      );
    }
  });

  it('decode tolerates a non-URL serviceEndpoint (string type only — §5.2 rule 5)', () => {
    const payload = {
      typ: ATTESTATION_TYPE,
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: 3600 },
      iat: 1700000000,
      exp: 1700003600,
      jti: 'decode-tolerance',
      serviceEndpoint: 'not-a-url',
    };
    const payloadB64 = base64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
    const token = `${payloadB64}.${base64urlEncode(new Uint8Array(64))}`;
    const decoded = Attestation.decode(token);
    expect(decoded.serviceEndpoint).toBe('not-a-url');
  });

  it('decode rejects a non-string serviceEndpoint → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', grant,
      { jti: 'decode-type', now: 1700000000, ttlSeconds: 3600,
        serviceEndpoint: 'https://api.epam.com' }
    );
    const tampered = tamperPayload(att.token, (p) => { p.serviceEndpoint = 42; });
    expectAttestationErrorSync(() => Attestation.decode(tampered), 'MALFORMED', 'FORMAT');
  });
});

describe('Attestation: issuer in issue (v1 optional extension §5.3)', () => {
  const grant = { scopes: ['read'], maxSessionTtl: 3600 };
  // b64url(SHA-256(<32 bytes>)) — 43 unpadded base64url characters.
  const GOOD_FP = '47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU';
  const GOOD_ISSUER_ID = `we2em.com@${GOOD_FP}`;

  const issueWith = (opts: Record<string, string | undefined>): Promise<Attestation> => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    return Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test',
      grant,
      { jti: 'issuer-id-opts', now: 1700000000, ttlSeconds: 3600, ...opts }
    );
  };

  it('issuer alone → ok, closes the canonical tail', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', grant,
      { jti: 'issuer-id-opts', now: 1700000000, ttlSeconds: 3600,
        issuer: GOOD_ISSUER_ID }
    );
    expect(att.payload.issuer).toBe(GOOD_ISSUER_ID);
    expect(Object.keys(att.payload).slice(-1)).toEqual(['issuer']);
    await expect(Attestation.verifySignature(att.token, signerPub)).resolves.toBe(true);
  });

  it('issuer with wallet + serviceEndpoint fields → emitted after serviceEndpoint', async () => {
    const att = await issueWith({
      subjectWallet: 'GoodSolanaDevnetAddress',
      subjectWalletChain: 'solana:devnet',
      subjectWalletPath: "m/44'/501'/0'/0'",
      serviceEndpoint: 'https://api.epam.com',
      issuer: GOOD_ISSUER_ID,
    });
    expect(Object.keys(att.payload).slice(-5)).toEqual(
      ['subjectWallet', 'subjectWalletChain', 'subjectWalletPath', 'serviceEndpoint', 'issuer']
    );
  });

  it('byte-identity: the same inputs without issuer emit no tail field', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const base = { scopes: ['read'], maxSessionTtl: 3600 };
    const plain = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', base,
      { jti: 'same', now: 1700000000, ttlSeconds: 3600 }
    );
    const withUndefinedIssuer = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', base,
      { jti: 'same', now: 1700000000, ttlSeconds: 3600, issuer: undefined }
    );
    expect(withUndefinedIssuer.token).toBe(plain.token);
    expect(Object.keys(plain.payload)).not.toContain('issuer');
  });

  it('structural rejections: empty, whitespace (space run, NBSP, newline), over 256 chars', async () => {
    for (const bad of ['', ' ', 'a b', '\u00a0', 'a\nb', `${'a'.repeat(80)}@${GOOD_FP}${'a'.repeat(200)}`]) {
      await expectAttestationError(
        issueWith({ issuer: bad }),
        'MALFORMED', 'FORMAT'
      );
    }
  });

  it('grammar rejections: no/extra "@", empty/long platform, wrong fingerprint length or charset', async () => {
    for (const bad of [
      'we2em.com',                                  // no separator
      `we2em.com@${GOOD_FP}@extra`,                 // two separators
      `@${GOOD_FP}`,                                // empty platform
      `${'a'.repeat(81)}@${GOOD_FP}`,               // platform over 80
      `we2em.com@${GOOD_FP.slice(0, 42)}`,          // fingerprint: 42 chars
      `we2em.com@${GOOD_FP}a`,                      // fingerprint: 44 chars
      `we2em.com@${'='.repeat(43)}`,                // fingerprint: invalid charset
      `we2em.com@${'/'.repeat(43)}`,                // fingerprint: base64, not base64url
    ]) {
      await expectAttestationError(
        issueWith({ issuer: bad }),
        'MALFORMED', 'FORMAT'
      );
    }
  });

  it('decode tolerates a non-canonical issuer (string type only — §5.3 rule 5)', () => {
    const payload = {
      typ: ATTESTATION_TYPE,
      subjectName: 'test',
      subjectId: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      grant: { scopes: ['read'], maxSessionTtl: 3600 },
      iat: 1700000000,
      exp: 1700003600,
      jti: 'decode-tolerance',
      issuer: 'not-an-issuer-id',
    };
    const payloadB64 = base64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
    const token = `${payloadB64}.${base64urlEncode(new Uint8Array(64))}`;
    const decoded = Attestation.decode(token);
    expect(decoded.issuer).toBe('not-an-issuer-id');
  });

  it('decode rejects a non-string issuer → MALFORMED/FORMAT', async () => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    const att = await Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', grant,
      { jti: 'decode-type', now: 1700000000, ttlSeconds: 3600,
        issuer: GOOD_ISSUER_ID }
    );
    const tampered = tamperPayload(att.token, (p) => { p.issuer = 42; });
    expectAttestationErrorSync(() => Attestation.decode(tampered), 'MALFORMED', 'FORMAT');
  });
});

describe('Attestation.issue: aggregate payload limit (§4)', () => {
  const grant = { scopes: ['read'], maxSessionTtl: 3600 };

  const issueWith = (scopes: string[]): Promise<Attestation> => {
    const signerKey = crypto.getRandomValues(new Uint8Array(32));
    const signerPub = ed25519.getPublicKey(signerKey);
    return Attestation.issue(
      signerFromKey(signerKey), signerPub, 'test', { ...grant, scopes },
      { jti: 'aggregate-limit', now: 1700000000, ttlSeconds: 3600,
        serviceEndpoint: `https://we2em.com/${'a'.repeat(494)}`,
        issuer: `${'p'.repeat(80)}@${'y'.repeat(43)}`,
        subjectWallet: '1'.repeat(44), subjectWalletChain: 'solana:mainnet-beta',
        subjectWalletPath: "m/44'/501'/0'/0'" }
    );
  };

  it('issue rejects an oversized payload before signing → MALFORMED/FORMAT', async () => {
    // Every per-field limit passes; only the aggregate breaks the
    // 2048-byte bound (scopes are issuer-defined and unbounded).
    await expectAttestationError(
      issueWith(['s'.repeat(300), 's'.repeat(300), 's'.repeat(300), 's'.repeat(300), 's'.repeat(300), 's'.repeat(60)]),
      'MALFORMED', 'FORMAT'
    );
  });

  it('a payload under the bound issues, signs and decodes', async () => {
    const att = await issueWith(['s'.repeat(200), 's'.repeat(200)]);
    const bytes = new TextEncoder().encode(JSON.stringify(att.payload)).length;
    expect(bytes).toBeLessThanOrEqual(2048);
    expect(Attestation.decode(att.token).issuer).toBe(`${'p'.repeat(80)}@${'y'.repeat(43)}`);
  });
});
