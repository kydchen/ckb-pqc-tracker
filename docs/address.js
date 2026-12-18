import {bech32, bech32m} from "./vendor/bech32.js";
import {PQ} from "./data.js";

const rfcs = "https://github.com/nervosnetwork/rfcs/blob/master/rfcs/";
const genesis = rfcs + "0024-ckb-genesis-script-list/0024-ckb-genesis-script-list.md";
const multisig = "https://github.com/nervosnetwork/ckb-system-scripts/blob/72eb92fca090700dcb398cd8cad8fbd8bad40355/c/secp256k1_blake160_multisig_all.c";
const omni = rfcs + "0042-omnilock/0042-omnilock.md";
const fiberScripts = "https://github.com/nervosnetwork/fiber-scripts/tree/main/contracts/";
const fiberNetwork = "https://github.com/nervosnetwork/fiber/blob/develop/config/mainnet/config.yml";
const ccc = "https://github.com/ckb-devrel/ccc/blob/eebd2a47e692fbc2399e439f663372d2f2fdf95b/packages/core/src/client/clientPublicMainnet.advanced.ts";
export const addressSpec = rfcs + "0021-ckb-address-format/0021-ckb-address-format.md";

// CKB addresses identify the lock by the pair (code_hash, hash_type). Some
// families also encode the choice of authorization scheme in the script args.
const standard = "0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8";
const legacyMultisig = "0x5c5069eb0857efc65e1bca0c07df34c31663b3622fd3876c876320fc9634e2a8";
const acp = "0xd369597ff47f29fbc0d47d2e3775370d1250b85140c670e4718af712983a2354";
const shortCodes = [standard, legacyMultisig, acp];
const hex = bytes => "0x" + bytes.map(value => value.toString(16).padStart(2, "0")).join("");

export function decodeMainnetAddress(input) {
  const value = input.trim();
  if (!value) throw new Error("empty");
  if (value !== value.toLowerCase() && value !== value.toUpperCase()) throw new Error("mixed");
  if (!/^(ckb|ckt)1/i.test(value)) throw new Error("network");

  const modern = bech32m.decodeUnsafe(value, Infinity);
  const decoded = modern || bech32.decodeUnsafe(value, Infinity);
  if (!decoded) throw new Error("checksum");
  if (decoded.prefix === "ckt") throw new Error("testnet");
  if (decoded.prefix !== "ckb") throw new Error("network");
  const bytes = bech32.fromWordsUnsafe(decoded.words);
  if (!bytes?.length) throw new Error("payload");
  const format = bytes[0];
  if (![0, 1, 2, 4].includes(format)) throw new Error("format");
  if (Boolean(modern) !== (format === 0)) throw new Error("encoding");

  if (format === 1) {
    if (bytes.length !== 22) throw new Error("payload");
    const code = shortCodes[bytes[1]];
    if (!code) throw new Error("shortCode");
    return {code_hash: code, hash_type: "type", args: hex(bytes.slice(2))};
  }
  const offset = format === 0 ? 34 : 33;
  if (bytes.length < offset) throw new Error("payload");
  const typeByte = format === 0 ? bytes[33] : (format === 4 ? 1 : 0);
  if (typeByte !== 1 && typeByte % 2 !== 0) throw new Error("hashType");
  const hashType = typeByte === 1 ? "type" : (typeByte === 0 ? "data" : "data" + typeByte / 2);
  return {code_hash: hex(bytes.slice(1, 33)), hash_type: hashType, args: hex(bytes.slice(offset))};
}

// Only positive matches from the published mainnet deployments receive names.
const registry = [
  {hash: PQ.code_hash, type: PQ.hash_type, name: ["SPHINCS+ 抗量子锁", "SPHINCS+ post-quantum lock"], bytes: [32], status: "pq", reason: "sphincs",
    docs: "https://github.com/nervosnetwork/quantum-resistant-lock-script/blob/main/docs/advanced.md#script-args",
    deployment: "https://github.com/nervosnetwork/quantum-resistant-lock-script#deployment"},
  {hash: standard, type: "type", name: ["secp256k1 单签锁", "secp256k1 single-signature lock"], bytes: [20], status: "classical", reason: "single", docs: genesis},
  {hash: legacyMultisig, type: "type", name: ["secp256k1 多签锁（原版）", "secp256k1 multisig (original)"], bytes: [20, 28], status: "classical", reason: "multisig", docs: multisig, deployment: genesis},
  {hash: "0x36c971b8d41fbd94aabca77dc75e826729ac98447b46f91e00796155dddb0d29", type: "data1", name: ["secp256k1 多签锁 V2", "secp256k1 multisig V2"], bytes: [20, 28], status: "classical", reason: "multisig", docs: multisig, deployment: ccc},
  {hash: "0xd1a9f877aed3f5e07cb9c52b61ab96d06f250ae6883cc7f0a2423db0976fc821", type: "type", name: ["secp256k1 多签锁 V2 Beta", "secp256k1 multisig V2 beta"], bytes: [20, 28], status: "classical", reason: "multisig", docs: multisig, deployment: ccc},
  {hash: acp, type: "type", name: ["Anyone-Can-Pay 锁", "Anyone-Can-Pay lock"], bytes: [20, 21, 22], status: "classical", reason: "acp", docs: rfcs + "0026-anyone-can-pay/0026-anyone-can-pay.md", deployment: ccc},
  {hash: "0xbf43c3602455798c1a61a596e0d95278864c552fafe231c063b3fabf97a8febc", type: "type", name: ["PW Lock", "PW Lock"], bytes: [20, 21, 22], status: "classical", reason: "pw", docs: "https://github.com/lay2dev/pw-lock/blob/master/c/secp256k1_keccak256_sighash_all_acpl.c", deployment: "https://github.com/lay2dev/pw-core/blob/master/src/constants.ts"},
  {hash: "0xd00c84f0ec8fd441c38bc3f87a371f547190f2fcff88e642bc5bf54b9e318323", type: "type", name: ["JoyID 锁", "JoyID lock"], bytes: [22], inspect: joyId, docs: "https://github.com/nervina-labs/joyid-lib-demo/blob/master/docs/protocol.md#joyid-lock-script", deployment: "https://docs.joyid.dev/guide/ckb/smart-contract#mainnet-deployment"},
  {hash: "0x9b819793a64463aed77c615d6cb226eea5487ccfc0783043a587254cda2b6f26", type: "type", name: ["OmniLock", "OmniLock"], inspect: omniLock, docs: omni, deployment: ccc},
  {hash: "0x641a89ad2f77721b803cd50d01351c1f308444072d5fa20088567196c0574c68", type: "type", name: ["Nostr 锁", "Nostr lock"], bytes: [21], inspect: nostrLock, docs: "https://github.com/cryptape/nostr-binding/blob/main/docs/nostr-lock-script.md#unlocking", deployment: ccc},
  {hash: "0xe45b1f8f21bff23137035a3ab751d75b36a981deec3e7820194b9c042967f4f1", type: "type", name: ["Fiber 通道资金锁", "Fiber channel funding lock"], bytes: [20], status: "classical", reason: "fiberFunding", docs: fiberScripts + "funding-lock", deployment: fiberNetwork},
  {hash: "0x2d45c4d3ed3e942f1945386ee82a5d1b7e4bb16d7fe1ab015421174ab747406c", type: "type", name: ["Fiber 通道承诺锁", "Fiber channel commitment lock"], bytes: [57, 58], inspect: fiberCommitment, docs: fiberScripts + "commitment-lock", deployment: fiberNetwork},
  {hash: "0xbc6c568a1a0d0a09f6844dc9d74ddb4343c32143ff25f727c59edf4fb72d6936", type: "type", name: ["RGB++ 锁", "RGB++ lock"], bytes: [36], status: "depends", reason: "rgb", docs: "https://github.com/utxostack/rgbpp/tree/main/contracts/rgbpp-lock", deployment: "https://rgbpp.com/docs/resources#deployment"}
];

const unverifiedArgs = {status: "unknown", reason: "args"};
const unverifiedMode = {status: "unknown", reason: "mode"};
function joyId(args) {
  const mode = args.slice(0, 4);
  if (mode === "0001") return {status: "classical", reason: "joyP256"};
  if (mode === "0002") return {status: "classical", reason: "joyEth"};
  return unverifiedMode;
}
function nostrLock(args) {
  if (args.startsWith("00")) return {status: "classical", reason: "nostrSchnorr"};
  return /^..0{40}$/.test(args) ? {status: "depends", reason: "nostrPow"} : unverifiedArgs;
}
function fiberCommitment(args) {
  const flag = args.slice(112, 114);
  const features = args.slice(114);
  if (!["00", "01"].includes(flag) || !["", "01"].includes(features)) return unverifiedMode;
  return {status: "classical", reason: "fiberCommitment"};
}
function omniLock(args) {
  if (args.length < 44) return unverifiedArgs;
  const auth = args.slice(0, 2);
  const modes = parseInt(args.slice(42, 44), 16);
  if (modes & 0xf0) return unverifiedMode;
  const extraBytes = [32, 2, 8, 32].reduce((sum, size, bit) => sum + ((modes & (1 << bit)) ? size : 0), 0);
  if (args.length !== (22 + extraBytes) * 2) return unverifiedArgs;
  if (["00", "01", "02", "03", "04", "05", "06", "12"].includes(auth)) {
    return {status: "classical", reason: (modes & 1) ? "omniAdmin" : "omniClassical"};
  }
  if (["fc", "fd", "fe"].includes(auth)) return {status: "depends", reason: "omniDelegated"};
  return unverifiedMode;
}

export function classifyLock(script) {
  const family = registry.find(item => item.hash === script.code_hash && item.type === script.hash_type);
  if (!family) return {name: ["未收录的锁", "Unlisted lock"], status: "unknown", reason: "unlisted", docs: addressSpec};
  const args = script.args.slice(2);
  const result = family.bytes && !family.bytes.includes(args.length / 2)
    ? unverifiedArgs : (family.inspect ? family.inspect(args) : family);
  return {name: family.name, status: result.status, reason: result.reason, docs: family.docs, deployment: family.deployment};
}
