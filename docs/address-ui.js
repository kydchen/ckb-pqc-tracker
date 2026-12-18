import {decodeMainnetAddress, classifyLock} from "./address.js";

// The first address uses a sequence of example bytes as its config commitment.
// The second is the standard address in the RFC 0021 test vectors.
export const examples = {
  pq: "ckb1qqcz6dvc97r9a097mwdfxc8yq5cw6v4dhrsskshmhecdsvf07l8d7qgqqypqxpq9qcrsszg2pvxq6rs0zqg3yyc5z5tpwxqergd3c8g7rud52255",
  standard: "ckb1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsqdnnw7qkdnnclfkg59uzn8umtfd2kwxceqxwquc4"
};

const labels = {
  nav: ["地址查询", "Address lookup"],
  title: ["我的地址用的是抗量子锁吗？", "Does my address use a post-quantum lock?"],
  intro: ["查看地址使用的锁，以及花费其中的 CKB 时需要什么签名。", "Identify the lock and the signature scheme used to spend CKB at this address."],
  label: ["CKB 主网地址", "CKB mainnet address"],
  submit: ["查询地址", "Check address"],
  privacy: ["地址只在当前浏览器解析。", "Your address is decoded in this browser only."],
  examples: ["试用示例", "Try an example"],
  demo: ["这是演示用地址。", "This is an example address."],
  details: ["锁脚本与判定依据", "Lock script and sources"],
  scope: ["按地址编码的脚本标识和参数，对照已收录的主网部署判断。零余额地址也可以查询。", "The lookup checks the encoded script and arguments against known mainnet deployments. Addresses with zero balance work too."],
  deployment: ["主网部署", "Mainnet deployment"],
  source: ["锁脚本说明", "Lock documentation"],
  addressSource: ["CKB 地址规范", "CKB address specification"]
};

const statuses = {
  pq: ["是 · 抗量子签名", "Yes · Post-quantum signatures"],
  classical: ["否 · 传统签名", "No · Classical signatures"],
  depends: ["需查看解锁条件", "Depends on spending conditions"],
  unknown: ["尚未核实", "Unverified"]
};

const reasons = {
  sphincs: ["地址与主网 SPHINCS+ 锁匹配。花费时，脚本按地址中承诺的密钥配置验证 SPHINCS+ 抗量子签名。", "This address matches the mainnet SPHINCS+ lock. Spending requires SPHINCS+ signatures under the key configuration committed to in the address."],
  single: ["这是 CKB 的标准单签锁。花费需要一个 secp256k1 ECDSA 签名，这种算法不具备抗量子性。", "This is the standard CKB single-signature lock. Spending requires one secp256k1 ECDSA signature, a classical signature scheme."],
  multisig: ["花费需要达到多签配置规定的签名数量。每个签名都使用传统的 secp256k1 ECDSA 算法。", "Spending requires the configured threshold of signatures. Each signer uses classical secp256k1 ECDSA."],
  acp: ["转出受保护的资产需要 secp256k1 ECDSA 签名，满足条件的转入可以免签。", "Withdrawing protected assets requires a classical secp256k1 ECDSA signature. Qualifying deposits can be accepted without a signature."],
  pw: ["转出使用以太坊风格的 secp256k1 ECDSA 签名。这个 PW Lock 也支持符合条件的免签转入。", "Withdrawals use Ethereum-style secp256k1 ECDSA signatures. This PW Lock also accepts qualifying deposits without a signature."],
  joyP256: ["该地址的主密钥使用 WebAuthn 的 P-256 签名，属于传统椭圆曲线签名。JoyID 还支持授权子密钥。", "The primary key uses WebAuthn with P-256, a classical elliptic-curve signature. JoyID can also authorize subkeys."],
  joyEth: ["该地址的主密钥使用以太坊风格的 secp256k1 签名，属于传统椭圆曲线签名。JoyID 还支持授权子密钥。", "The primary key uses Ethereum-style secp256k1, a classical elliptic-curve signature. JoyID can also authorize subkeys."],
  omniClassical: ["该地址选择了基于 secp256k1 的常规授权方式，花费路径使用传统签名。", "The selected OmniLock owner identity uses secp256k1. Its owner spending path relies on classical signatures."],
  omniAdmin: ["该地址的所有者路径使用传统 secp256k1 签名。另有独立的管理员授权路径，其身份凭证需要单独核实。", "The owner can authorize spending with classical secp256k1 signatures. This address also enables a separate administrator path whose credentials require independent verification."],
  omniDelegated: ["该地址把授权委托给另一把锁或其他脚本。要判断抗量子性，还需要核实实际负责授权的脚本及其花费条件。", "This OmniLock delegates authorization to another lock or script. Its post-quantum status depends on that script and its spending conditions."],
  nostrSchnorr: ["该 Nostr 地址选择签名模式。花费使用 secp256k1 Schnorr 签名，属于传统椭圆曲线签名。", "This Nostr lock selects signature mode. Spending uses a classical secp256k1 Schnorr signature."],
  nostrPow: ["该 Nostr 锁选择工作量证明模式。其解锁条件是工作量证明，地址中没有可评级的所有者签名算法。", "This Nostr lock selects proof-of-work mode. Its spending condition is a proof of work, and the address specifies no owner signature scheme to rate."],
  fiberFunding: ["这是 Fiber 通道在 CKB 上的资金锁，使用双方的 secp256k1 聚合 Schnorr 签名。此结果只描述这把链上锁。", "This on-chain Fiber funding lock uses a two-party aggregate Schnorr signature over secp256k1. The result applies to this channel lock."],
  fiberCommitment: ["这是 Fiber 在链上的通道承诺锁。协议的撤销路径使用聚合 Schnorr 签名，结算路径有自己的签名和时间条件。此结果只描述这把链上锁。", "This is an on-chain Fiber commitment lock. Its revocation path uses an aggregate Schnorr signature. Its settlement paths have their own signature and timing conditions. This result applies to the channel lock."],
  rgb: ["RGB++ 把控制权绑定到一个 Bitcoin UTXO。要判断抗量子性，还需要查看对应 Bitcoin 输出的实际花费条件。", "This RGB++ lock binds control to a Bitcoin UTXO. Its post-quantum status depends on the actual spending conditions of that Bitcoin output."],
  args: ["脚本标识可以识别，但参数不符合已核实的格式，无法据此确认该地址的签名方案。", "The script identifier is recognized, but the arguments do not match a verified format. The address’s signature scheme cannot be confirmed."],
  mode: ["可以识别这把锁，但尚未核实这些参数选择的授权模式。需要对照部署代码确认实际花费条件。", "The lock is recognized. The authorization mode selected by these arguments has not been verified against the deployed code."],
  unlisted: ["地址格式有效。本站尚未收录这组脚本标识，判断抗量子性需要核实对应的合约代码和花费条件。", "The address is valid. This script identifier is absent from the tracker’s registry. Its post-quantum status requires checking the contract code and spending conditions."]
};

const errors = {
  empty: ["请先输入一个 CKB 主网地址。", "Enter a CKB mainnet address first."],
  mixed: ["地址包含混合大小写。请从钱包重新复制完整地址。", "The address mixes uppercase and lowercase letters. Copy the complete address from your wallet."],
  network: ["请输入以 ckb1 开头的 CKB 主网地址。", "Enter a CKB mainnet address beginning with ckb1."],
  testnet: ["这是以 ckt1 开头的测试网地址。请使用 CKB 主网地址。", "This is a ckt1 testnet address. Use a CKB mainnet address."],
  checksum: ["地址校验未通过。请检查是否漏掉或多复制了字符。", "The checksum or address characters are invalid. Check that the entire address was copied."],
  payload: ["地址的数据长度或填充无效。请重新复制完整地址。", "The address payload has an invalid length or padding. Copy the complete address again."],
  format: ["暂不支持这个地址格式。", "This address format is unsupported."],
  encoding: ["该地址格式使用了错误的校验编码。请核对钱包提供的地址。", "The checksum encoding does not match the address format. Check the address provided by your wallet."],
  shortCode: ["旧版短地址指向一个未收录的脚本编号。请使用完整格式的地址。", "This legacy short address uses an unlisted script index. Use its full-length address."],
  hashType: ["地址中的脚本哈希类型无效。", "The address contains an invalid script hash type."]
};

export function mountAddressLookup() {
  const byId = id => document.getElementById(id);
  const form = byId("lookup-form");
  const input = byId("lookup-input");
  const result = byId("lookup-result");
  const error = byId("lookup-error");
  const announce = byId("lookup-announce");
  let locale = 0;
  let script = null;
  let failure = null;
  let example = false;

  function render() {
    error.textContent = failure ? errors[failure][locale] : "";
    input.setAttribute("aria-invalid", String(Boolean(failure)));
    result.hidden = !script;
    announce.textContent = "";
    if (!script) return;
    const match = classifyLock(script);
    const name = match.name[locale];
    const status = statuses[match.status][locale];
    result.dataset.status = match.status;
    byId("lock-name").textContent = name;
    byId("lock-status").textContent = status;
    byId("lock-reason").textContent = reasons[match.reason][locale];
    byId("lock-code").textContent = script.code_hash;
    byId("lock-type").textContent = script.hash_type;
    byId("lock-args").textContent = script.args;
    byId("lookup-example-note").hidden = !example;
    const docs = byId("lock-docs");
    docs.textContent = labels[match.reason === "unlisted" ? "addressSource" : "source"][locale];
    docs.href = match.docs;
    const deployment = byId("lock-deployment");
    deployment.hidden = !match.deployment;
    if (match.deployment) deployment.href = match.deployment;
    else deployment.removeAttribute("href");
    announce.textContent = name + " · " + status;
  }

  function check(isExample) {
    example = isExample;
    script = null;
    failure = null;
    try {
      script = decodeMainnetAddress(input.value);
    } catch (err) {
      failure = Object.hasOwn(errors, err.message) ? err.message : "payload";
    }
    byId("lookup-details").open = false;
    render();
    if (failure) input.focus();
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    check(Object.values(examples).includes(input.value.trim().toLowerCase()));
  });
  input.addEventListener("input", () => {
    if (!script && !failure) return;
    script = null;
    failure = null;
    render();
  });
  document.querySelectorAll("[data-example]").forEach(button => {
    button.addEventListener("click", () => {
      input.value = examples[button.dataset.example];
      check(true);
    });
  });
  return {
    setLanguage(lang) {
      locale = lang === "en" ? 1 : 0;
      document.querySelectorAll("[data-lookup-text]").forEach(element => {
        element.textContent = labels[element.dataset.lookupText][locale];
      });
      render();
    }
  };
}
