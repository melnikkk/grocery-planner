import { readFileSync } from 'node:fs';

const standard = /^\[(feature|tech|fix)\] (?!\p{Lu})\S/u;
const generatedByGit = /^(Merge |Revert "|(fixup|squash|amend)! )/;

const subject =
  readFileSync(process.argv[2], 'utf8')
    .split('\n')
    .find((line) => line.trim() !== '' && !line.startsWith('#')) ?? '';

if (!standard.test(subject) && !generatedByGit.test(subject)) {
  console.error(
    `Invalid commit message: "${subject}"\nExpected: [feature|tech|fix] <message> starting in lower case, for example "[fix] keep the list order"`,
  );
  process.exit(1);
}
