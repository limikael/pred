#!/usr/bin/env node

import {Sandbox} from "@lifo-sh/core"
import {sandboxCopyTo} from "../src/utils/sandbox-copy.js";
import path from "node:path";
import fs from "fs";
import {sandboxRun} from "../src/utils/lifo-util.js";

let sandbox=await Sandbox.create();

//console.log(import.meta.dirname);

await sandboxCopyTo(sandbox,
	path.join(import.meta.dirname,"../packages/pred-box-commands"),
	"/usr/lib/node_modules/pred-box-commands"
);

await sandboxRun(sandbox,"npm",["i"],{cwd: "/usr/lib/node_modules/pred-box-commands"});

let bytes=await sandbox.exportSnapshot({metadata: false});
console.log("snapshot size: "+bytes.length);

fs.writeFileSync(path.join(import.meta.dirname,"../public/snapshot.tgz"),bytes);