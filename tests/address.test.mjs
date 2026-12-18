import test from "node:test";
import assert from "node:assert/strict";
import {decodeMainnetAddress as decode, classifyLock} from "../docs/address.js";
import {examples} from "../docs/address-ui.js";
import {bech32, bech32m} from "../docs/vendor/bech32.js";

const standard = "0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8";
const pq = "0x302d35982f865ebcbedb9a9360e40530ed32adb8e10b42fbbe70d8312ff7cedf";
const args20 = "b39bbc0b3673c7d36450bc14cfcdad2d559c6c64";
const full = (hash, type, args) => [0, ...Buffer.from(hash.slice(2), "hex"), type, ...Buffer.from(args, "hex")];
const encoded = (payload, library = bech32m, network = "ckb") => library.encode(network, library.toWords(payload), Infinity);
const check = (hash, args, type = 1) => classifyLock(decode(encoded(full(hash, type, args))));
const invalid = (address, reason) => assert.throws(() => decode(address), {message: reason});

test("RFC 0021 equivalent mainnet addresses decode to the same lock", () => {
  const expected = {code_hash: standard, hash_type: "type", args: "0x" + args20};
  for (const input of [examples.standard, "ckb1qyqt8xaupvm8837nv3gtc9x0ekkj64vud3jqfwyw5v",
    "ckb1qjda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xw3vumhs9nvu786dj9p0q5elx66t24n3kxgj53qks",
    "  " + examples.standard.toUpperCase() + "\n"]) {
    assert.deepEqual(decode(input), expected);
    assert.equal(classifyLock(decode(input)).reason, "single");
  }
  const multisig = decode("ckb1qyq5lv479ewscx3ms620sv34pgeuz6zagaaqklhtgg");
  assert.equal(multisig.args, "0x4fb2be2e5d0c1a3b8694f832350a33c1685d477a");
  assert.equal(classifyLock(multisig).reason, "multisig");
  assert.equal(classifyLock(decode(encoded([1, 2, ...Buffer.from(args20, "hex")], bech32))).reason, "acp");
});

test("the post-quantum verdict requires the exact deployment and args length", () => {
  const sample = decode(examples.pq);
  assert.deepEqual(sample, {code_hash: pq, hash_type: "type", args: "0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f"});
  assert.equal(classifyLock(sample).status, "pq");
  assert.equal(check(pq, args20).reason, "args");
  for (const type of [0, 2, 4, 6, 254]) assert.equal(check(pq, "00".repeat(32), type).reason, "unlisted");
  assert.equal(decode(encoded(full(pq, 254, ""))).hash_type, "data127");
  assert.equal(decode(encoded([2, ...Buffer.from(pq.slice(2), "hex")], bech32)).hash_type, "data");
});

test("network, format, canonical padding, payload, case and checksum are checked", () => {
  const payload = full(standard, 1, args20);
  invalid("", "empty");
  invalid("0x1234", "network");
  invalid(encoded(payload, bech32m, "ckt"), "testnet");
  invalid(encoded(payload, bech32m, "bc"), "network");
  invalid("C" + examples.pq.slice(1), "mixed");
  invalid(examples.standard.slice(0, -1) + "q", "checksum");
  invalid(examples.pq.slice(0, 12) + " " + examples.pq.slice(12), "checksum");
  invalid(encoded(payload, bech32), "encoding");
  invalid(encoded([1, 0, ...Buffer.alloc(20)]), "encoding");
  invalid(encoded([8]), "format");
  invalid(encoded([0, 1]), "payload");
  invalid(encoded([1, 3, ...Buffer.alloc(20)], bech32), "shortCode");
  invalid(encoded([1, 0, ...Buffer.alloc(19)], bech32), "payload");
  invalid(encoded(full(standard, 3, args20)), "hashType");
  const words = bech32m.toWords(full(pq, 1, ""));
  words[words.length - 1] |= 1;
  invalid(bech32m.encode("ckb", words, Infinity), "payload");
});

test("recognized wallets distinguish modes and malformed parameters", () => {
  const joy = "0xd00c84f0ec8fd441c38bc3f87a371f547190f2fcff88e642bc5bf54b9e318323";
  assert.equal(check(joy, "0001" + args20).reason, "joyP256");
  assert.equal(check(joy, "0002" + args20).reason, "joyEth");
  assert.equal(check(joy, "0003" + args20).status, "unknown");
  assert.equal(check(joy, args20).status, "unknown");
  const omni = "0x9b819793a64463aed77c615d6cb226eea5487ccfc0783043a587254cda2b6f26";
  const omniArgs = (auth, modes, tail = "") => auth + args20 + modes + tail;
  assert.equal(check(omni, omniArgs("01", "00")).status, "classical");
  assert.equal(check(omni, omniArgs("00", "01", "00".repeat(32))).reason, "omniAdmin");
  assert.equal(check(omni, omniArgs("00", "0f", "00".repeat(74))).reason, "omniAdmin");
  assert.equal(check(omni, omniArgs("fe", "00")).status, "depends");
  assert.equal(check(omni, omniArgs("fd", "02", "0000")).status, "depends");
  assert.equal(check(omni, omniArgs("01", "01")).status, "unknown");
  assert.equal(check(omni, omniArgs("01", "80")).status, "unknown");
  assert.equal(check(omni, omniArgs("ab", "00")).status, "unknown");
  const nostr = "0x641a89ad2f77721b803cd50d01351c1f308444072d5fa20088567196c0574c68";
  assert.equal(check(nostr, "00" + args20).reason, "nostrSchnorr");
  assert.equal(check(nostr, "01" + "00".repeat(20)).reason, "nostrPow");
  assert.equal(check(nostr, "01" + args20).status, "unknown");
});

test("signature, delegated and channel locks retain their distinct verdicts", () => {
  const newMultisig = "0x36c971b8d41fbd94aabca77dc75e826729ac98447b46f91e00796155dddb0d29";
  assert.equal(check(newMultisig, args20 + "00".repeat(8), 2).reason, "multisig");
  assert.equal(check(newMultisig, args20, 1).reason, "unlisted");
  const rgb = "0xbc6c568a1a0d0a09f6844dc9d74ddb4343c32143ff25f727c59edf4fb72d6936";
  assert.equal(check(rgb, "00".repeat(36)).status, "depends");
  const funding = "0xe45b1f8f21bff23137035a3ab751d75b36a981deec3e7820194b9c042967f4f1";
  assert.equal(check(funding, args20).reason, "fiberFunding");
  const commitment = "0x2d45c4d3ed3e942f1945386ee82a5d1b7e4bb16d7fe1ab015421174ab747406c";
  assert.equal(check(commitment, "00".repeat(57)).reason, "fiberCommitment");
  assert.equal(check(commitment, "00".repeat(56) + "0101").reason, "fiberCommitment");
  assert.equal(check(commitment, "00".repeat(56) + "0102").status, "unknown");
  assert.equal(check("0x" + "99".repeat(32), "").reason, "unlisted");
});
