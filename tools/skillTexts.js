// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

// Record the lengths and the hashes of the skill's texts ("test/app/data/skill.json") - run it after changing a text of the
// skill on purpose: "node tools/skillTexts.js"

import {skillTexts} from '../test/app/util.js';
import {writeFileSync} from 'node:fs';


writeFileSync(new URL('../test/app/data/skill.json', import.meta.url), `${JSON.stringify(skillTexts(), null, 4)}\n`);
