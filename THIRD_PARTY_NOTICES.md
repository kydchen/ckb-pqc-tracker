# Third-party notices and data credits

The [project MIT License](LICENSE) covers the tracker's original code and documentation. Third-party software and data remain subject to their respective terms.

[docs/vendor/bech32.js](docs/vendor/bech32.js) adapts [bitcoinjs/bech32 2.0.0](https://www.npmjs.com/package/bech32/v/2.0.0) to ECMAScript module exports. Its original notice is included in the served source and reproduced here.

```text
MIT License

Copyright (c) 2017 Pieter Wuille
Copyright (c) 2018 bitcoinjs contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Sources and attribution

- [Nervos Network](https://github.com/nervosnetwork) publishes the lock deployment, mainnet RPC specifications, address format and Explorer supply calculation linked in the [methodology](README.md#definition-and-evidence). Address-specific documentation and deployment references are linked in [the registry](docs/address.js).
- Mainnet transaction and header observations come from public CKB nodes. Historical daily supply figures in [the baseline](docs/baseline.json) come from CKB Explorer. The historical verification fixture is credited to [kydchen/ckb-slh-dsa-snapshots](https://github.com/kydchen/ckb-slh-dsa-snapshots/blob/b7ceb91401e1aaf5f896867783d7aa954e9a60b0/block-21223068.json).
- The tracker uses system fonts.
