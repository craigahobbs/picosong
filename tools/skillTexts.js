// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

// Record the lengths and the hashes of the skill's texts ("test/data/skill.json") - run it after changing a text of the
// skill on purpose: "node tools/skillTexts.js"

import {skillTexts} from '../test/utilCreate.js';
import {writeFileSync} from 'node:fs';


writeFileSync(new URL('../test/data/skill.json', import.meta.url), `${JSON.stringify(skillTexts(), null, 4)}\n`);
