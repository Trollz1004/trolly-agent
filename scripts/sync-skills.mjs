import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "skills");
const targets = [path.join(root, ".agents", "skills"), path.join(root, ".claude", "skills")];
const manifestName = ".trolly-skills.json";

if (!fs.existsSync(source)) {
  console.error("No skills/ directory found.");
  process.exit(1);
}

const skills = fs
  .readdirSync(source, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(source, entry.name, "SKILL.md")))
  .map((entry) => entry.name);

if (skills.length === 0) {
  console.error("No skill folders with a SKILL.md found in skills/.");
  process.exit(1);
}

for (const target of targets) {
  fs.mkdirSync(target, { recursive: true });

  const manifestPath = path.join(target, manifestName);
  let previous = [];
  if (fs.existsSync(manifestPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      previous = Array.isArray(parsed.skills) ? parsed.skills : [];
    } catch {
      previous = [];
    }
  }

  for (const name of previous) {
    if (!skills.includes(name) && /^[a-z0-9][a-z0-9-]*$/.test(name)) {
      fs.rmSync(path.join(target, name), { recursive: true, force: true });
      console.log(`Pruned ${name} from ${path.relative(root, target)}`);
    }
  }

  for (const name of skills) {
    const from = path.join(source, name);
    const to = path.join(target, name);
    fs.cpSync(from, to, { recursive: true, force: true });
  }

  fs.writeFileSync(manifestPath, JSON.stringify({ skills }, null, 2) + "\n");
  console.log(`Synced ${skills.length} skills to ${path.relative(root, target)}`);
}

console.log(skills.join(", "));
