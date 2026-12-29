// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The modeled electric guitar's workbench (measure/strat/workbench.js) - a small run: one string's note, a few of the
// instrument's constants uncertain, and a few benchmarks

import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {instrumentPath, readSpec} from '../measure/strat/instrument.js';
import {measureFolder, projectRoot} from './measureUtil.js';
import test, {after} from 'node:test';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import process from 'node:process';


// The workbench's cache, in a folder of its own - set before it's loaded
process.env.STRAT_CACHE = measureFolder({after}).root;
process.env.STRAT_WORKERS = '';
const {main} = await import('../measure/strat/workbench.js');


const benchmarks = join(projectRoot, 'measure/strat/benchmarks');
const readBenchmark = (name) => JSON.parse(readFileSync(join(benchmarks, `${name}.json`), 'utf-8'));


// Create a small workbench - an instrument's spec, but only the constants that are named are uncertain, and only the part
// that's named is switchable; and the benchmarks that are named
function smallWorkbench(context, spec, uncertain, switchable, names) {
    const records = ['strat/limits.json', 'strat/limitsPlayed.json'];
    const folder = measureFolder(context, [...records, ...names.map((name) => `strat/benchmarks/${name}.json`)]);
    for (const [name, part] of Object.entries(spec.parts)) {
        part.switchable = name === switchable;
        for (const [constantName, constant] of Object.entries(part.constants)) {
            if (!uncertain.includes(constantName)) {
                delete constant.uncertainty;
            }
        }
    }
    mkdirSync(join(folder.root, 'strat/instruments'));
    writeFileSync(join(folder.root, 'strat/instruments/strat.json'), JSON.stringify(spec));
    const exact = () => [{'name': 'a case', 'pass': true, 'detail': 'its detail'}, {'name': 'another', 'pass': false, 'detail': ''}];
    return {...folder, 'strings': [0], 'frets': [12], 'ensemble': 2, exact};
}


// Get a workbench's latest run's results
function latestRun({root}) {
    const runs = join(root, 'strat/runs');
    const path = join(runs, readdirSync(runs).sort().at(-1), 'results.json');
    return {path, 'results': JSON.parse(readFileSync(path, 'utf-8'))};
}


test('main', async (context) => {
    const instrument = JSON.parse(readFileSync(instrumentPath('strat'), 'utf-8'));
    const names = [
        'fleischer2006-squier', 'issanchou2017', 'issanchou2018-frets', 'zollner-circuit', 'zollner-strat-decays', 'zollner-wire'
    ];
    const builds = ['neckModes', 'nutFit', 'saddleSeating', 'stoppedEndAbsorption'];
    const uncertain = [...builds, 'bridgeConductance', 'pickupHeight', 'pickupRq', 'pickupTransfer'];
    const folder = smallWorkbench(context, instrument, uncertain, 'circuit', names);
    const squier = join(folder.root, 'strat/benchmarks/fleischer2006-squier.json');
    const setupUncertain = [{'label': 'the pickup\'s in-plane ratio', 'name': 'pickupInPlaneRatio', 'range': [0.1, 0.5]}];
    writeFileSync(squier, JSON.stringify({...readBenchmark('fleischer2006-squier'), setupUncertain}));

    // The first run
    await main(['strat', '--milestone=test'], folder);
    const text = folder.lines.join('\n');
    assert.match(text, /- PASS a case\n {2}- its detail\n- FAIL another/);
    assert.match(text, /- PASS what plays: the library's instrument's data is this file's/);
    assert.match(text, /### zollner-circuit - 7 pass, 0 fail, 0 undecided, of 7/);
    assert.match(text, /- PASS the benchmarks run in the reverse order give identical results/);
    assert.match(text, /- the setup's the pickup's in-plane ratio at its ends: worst /);
    assert.match(text, /not run - their experimental parts' flags: issanchou2018-frets --frets\)/);
    assert.match(text, /- pickupRq: zollner-circuit \d\.\d\d \(low\) \/ \d\.\d\d \(high\), centre /);
    assert.match(text, /- FAIL zollner-strat-decays: 44 pass, 2 fail/);
    assert.match(text, /- bridgeConductance \d\.\d - /);
    assert.match(text, /No previous run\./);
    assert.equal(existsSync(join(folder.root, 'strat/milestones/test/report.md')), true);
    const {path, results} = latestRun(folder);
    assert.deepEqual(Object.keys(results.importance), ['circuit', 'hand', 'stoppedEnd']);
    assert.equal(results.importance.circuit.worst.units > 1, true);

    // Another run, of the same - nothing moved, and nothing's rendered again
    folder.lines.length = 0;
    await main([], folder);
    assert.match(folder.lines.join('\n'), /Nothing moved\.[^]*\(0 notes rendered/);

    // A run whose previous one was otherwise
    const [name] = Object.keys(results.uncertainty);
    results.exact = [{'name': 'a case', 'pass': false}];
    results.benchmarks['zollner-circuit'].worst += 1;
    delete results.benchmarks['zollner-wire'];
    results.importance.circuit.worst.units += 1;
    delete results.uncertainty[name];
    writeFileSync(path, JSON.stringify(results));
    writeFileSync(latestRun(folder).path, JSON.stringify(results));
    folder.lines.length = 0;
    await main([], folder);
    const moved = folder.lines.join('\n');
    assert.match(moved, /- exact: a case FAIL -> PASS/);
    assert.match(moved, /- exact: new - another \(FAIL\)/);
    assert.match(moved, /- benchmark zollner-circuit: 7 -> 7 of 7 within/);
    assert.match(moved, /- benchmark zollner-wire: new/);
    assert.match(moved, /- importance circuit: /);
    assert.match(moved, new RegExp(`- uncertainty ${name.replace(/[^a-zA-Z ]/g, '.')}: new`));

    // One benchmark, its setup's constants overridden
    folder.lines.length = 0;
    await main(['--benchmark', 'fleischer2006-squier', '--setup', '{"pickupInPlane": 0.1}'], folder);
    assert.equal(JSON.parse(folder.lines[0]).count, 22);
});


test('main, the experimental parts', async (context) => {
    // (the player's constants merged in, so that they aren't uncertain either)
    const {player, ...spec} = readSpec(instrumentPath('strat'));
    assert.equal(player, 'default');
    // (a guitar that isn't the library's instrument)
    spec.parts.frets.constants.contactLimit.value[0][21] += 0.01;
    const names = ['zollner-magnet-beat', 'zollner-magnet-force', 'issanchou2017-stiffness'];
    const small = smallWorkbench(context, spec, [], 'circuit', names);
    const folder = {...small, 'seconds': 1, 'ensemble': 1};
    await main(['--frets', '--magnet'], folder);
    const text = folder.lines.join('\n');
    assert.match(text, /## Regime \(c\) - which notes strike the frets, and when \(strikes per span, the mean of 1 realizations\)/);
    assert.match(text, /the ensemble's floor: two independent ensembles of 1/);
    assert.match(text, /magnet \(experimental - switched on\)/);
    assert.match(text, /- FAIL what plays: /);

    // Again - the experimental parts' results are kept
    folder.lines.length = 0;
    await main(['--frets', '--magnet'], folder);
    assert.match(folder.lines.join('\n'), /Nothing moved\.[^]*\(0 notes rendered.* 0 computed, \d+ from the cache/);
});
