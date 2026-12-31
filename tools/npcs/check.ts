import { readFileSync } from 'node:fs';
import { npcRolesSpec, readNpcRoles } from '../../src/data/npcRoleSpec';
import { toJsonSchema } from '../../src/data/moveFile/schema';

if (process.argv[2] === '--schema') {
  console.log(
    JSON.stringify(
      { $schema: 'https://json-schema.org/draft/2020-12/schema', ...toJsonSchema(npcRolesSpec.spec) },
      null,
      2
    )
  );
} else {
  const file = process.argv[2] ?? 'npcs/roles.json';
  try {
    const result = readNpcRoles(JSON.parse(readFileSync(file, 'utf8')));
    if (!result.ok) throw Error(result.problems.join('\n'));
    console.log('ok   ' + file);
  } catch (error) {
    console.error('FAIL ' + file + '\n' + String(error));
    process.exitCode = 1;
  }
}
