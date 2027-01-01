/* Roda os testes da própria FIELD-A-R1 na cópia temporária com o encaixe aplicado: node tests/regressao-a.mjs (uns 30 s). */
import {spawnSync} from 'node:child_process';
import {checkout} from './deps.js';
const a = await checkout('a', {hooked: true});
const r = spawnSync('node', ['--test', 'tests/*.test.js'], {cwd: a.at('.'), encoding: 'utf8', shell: false, maxBuffer: 1 << 28});
console.log(r.stdout.split('\n').filter((l) => /^not ok|^# (tests|pass|fail|skipped)/.test(l)).join('\n')); process.exitCode = r.status;
