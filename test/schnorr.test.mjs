import { test } from "node:test";
import assert from "node:assert/strict";
import { fromHex, publicKey, randomSecret, sign, toHex, verify } from "../src/core/schnorr.js";

// BIP-340 test vectors 0 and 1 (github.com/bitcoin/bips, bip-0340/test-vectors.csv).
test("BIP-340 vector 0", async () => {
  const sk = fromHex("0000000000000000000000000000000000000000000000000000000000000003");
  const pk = publicKey(sk);
  assert.equal(toHex(pk).toUpperCase(), "F9308A019258C31049344F85F89D5229B531C845836F99B08601F113BCE036F9");
  const sig = await sign(sk, new Uint8Array(32), new Uint8Array(32));
  assert.equal(toHex(sig).toUpperCase(),
    "E907831F80848D1069A5371B402410364BDF1C5F8307B0084C55F1CE2DCA821525F66A4A85EA8B71E482A74F382D2CE5EBEEE8FDB2172F477DF4900D310536C0");
  assert.ok(await verify(pk, new Uint8Array(32), sig));
});

test("a signature checks out, and nothing else does", async () => {
  const sk = randomSecret(), pk = publicKey(sk);
  const msg = crypto.getRandomValues(new Uint8Array(32));
  const sig = await sign(sk, msg);
  assert.ok(await verify(pk, msg, sig));
  const bent = sig.slice(); bent[40] ^= 1;
  assert.equal(await verify(pk, msg, bent), false);
  const other = msg.slice(); other[0] ^= 1;
  assert.equal(await verify(pk, other, sig), false);
  assert.equal(await verify(publicKey(randomSecret()), msg, sig), false);
});
