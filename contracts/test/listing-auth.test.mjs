import assert from "node:assert/strict";
import test from "node:test";
import { privateKeyToAccount } from "viem/accounts";
import { recoverMessageAddress } from "viem";

const account = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");

function registrationMessage({ chainId, token, nonce, issuedAt, payloadHash }) {
  return [
    "TrueInk launch registration",
    "domain: trueink.xyz",
    `chainId: ${chainId}`,
    `token: ${token.toLowerCase()}`,
    `nonce: ${nonce}`,
    `issuedAt: ${issuedAt}`,
    `payloadHash: ${payloadHash.toLowerCase()}`,
  ].join("\n");
}

test("EIP-191 registration signatures recover the signing wallet", async () => {
  const message = registrationMessage({
    chainId: 763373,
    token: "0x1111111111111111111111111111111111111111",
    nonce: "nonce-1",
    issuedAt: 1_700_000_000,
    payloadHash: "0x" + "ab".repeat(32),
  });
  const signature = await account.signMessage({ message });
  const recovered = await recoverMessageAddress({ message, signature });
  assert.equal(recovered.toLowerCase(), account.address.toLowerCase());
});

test("a tampered listing payload does not recover the original signer", async () => {
  const original = registrationMessage({
    chainId: 763373,
    token: "0x1111111111111111111111111111111111111111",
    nonce: "nonce-1",
    issuedAt: 1_700_000_000,
    payloadHash: "0x" + "ab".repeat(32),
  });
  const tampered = registrationMessage({
    chainId: 763373,
    token: "0x1111111111111111111111111111111111111111",
    nonce: "nonce-1",
    issuedAt: 1_700_000_000,
    payloadHash: "0x" + "cd".repeat(32),
  });
  const signature = await account.signMessage({ message: original });
  const recovered = await recoverMessageAddress({ message: tampered, signature });
  assert.notEqual(recovered.toLowerCase(), account.address.toLowerCase());
});
