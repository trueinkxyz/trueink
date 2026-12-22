import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const solc = require("solc");

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const tokenSource = await readFile(path.join(root, "contracts/TrueInkToken.sol"), "utf8");
const factorySource = await readFile(path.join(root, "contracts/TrueInkFactory.sol"), "utf8");

const input = {
  language: "Solidity",
  sources: {
    "contracts/TrueInkToken.sol": { content: tokenSource },
    "contracts/TrueInkFactory.sol": { content: factorySource },
  },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    viaIR: true,
    evmVersion: "paris",
    outputSelection: {
      "*": {
        "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object", "metadata"],
      },
    },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));
const errors = (output.errors ?? []).filter((e) => e.severity === "error");
if (errors.length) {
  for (const err of errors) console.error(err.formattedMessage);
  process.exit(1);
}
for (const warn of output.errors ?? []) {
  if (warn.severity === "warning") console.warn(warn.formattedMessage);
}

function artifact(file, name) {
  const c = output.contracts[file][name];
  return {
    contractName: name,
    sourceName: file,
    abi: c.abi,
    bytecode: "0x" + c.evm.bytecode.object,
    deployedBytecode: "0x" + c.evm.deployedBytecode.object,
  };
}

const artifacts = {
  compiler: solc.version(),
  optimizer: { enabled: true, runs: 200 },
  viaIR: true,
  evmVersion: "paris",
  token: artifact("contracts/TrueInkToken.sol", "TrueInkToken"),
  factory: artifact("contracts/TrueInkFactory.sol", "TrueInkFactory"),
  standardJson: {
    token: {
      language: "Solidity",
      sources: { "contracts/TrueInkToken.sol": { content: tokenSource } },
      settings: input.settings,
    },
    factory: input,
  },
  sources: {
    token: tokenSource,
    factory: factorySource,
  },
};

const outDir = path.join(root, "src/generated");
await mkdir(outDir, { recursive: true });
await writeFile(path.join(outDir, "artifacts.json"), JSON.stringify(artifacts, null, 2));
console.log("compiled", artifacts.compiler);
console.log("token bytecode bytes", (artifacts.token.bytecode.length - 2) / 2);
console.log("factory bytecode bytes", (artifacts.factory.bytecode.length - 2) / 2);
