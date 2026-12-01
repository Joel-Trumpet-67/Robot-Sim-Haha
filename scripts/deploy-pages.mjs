// Publishes dist/ to the gh-pages branch (GitHub Pages: Settings → Pages → Deploy from branch → gh-pages / root).
import { execSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';

const run = (cmd, cwd = 'dist') => execSync(cmd, { cwd, stdio: 'inherit' });
const remote = execSync('git remote get-url origin').toString().trim();
writeFileSync('dist/.nojekyll', '');
rmSync('dist/.git', { recursive: true, force: true });
run('git init -q -b gh-pages');
run('git add -A');
run('git -c user.name="deploy" -c user.email="deploy@localhost" commit -qm "Deploy to GitHub Pages"');
run(`git push -f ${remote} gh-pages`);
rmSync('dist/.git', { recursive: true, force: true });
console.log('Deployed to gh-pages.');
