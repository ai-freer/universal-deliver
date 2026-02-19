/**
 * Minimal CLI utilities for universal-deliver
 */

function parseCliArgs(argv = []) {
  const args = {};
  const positional = [];
  let i = 2; // skip 'node' and script name
  while (i < argv.length) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        // camelCase conversion: --dry-run -> dryRun
        const camel = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        args[camel] = next;
        args[key] = next;
        i += 2;
      } else {
        const camel = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        args[camel] = true;
        args[key] = true;
        i += 1;
      }
    } else {
      positional.push(arg);
      i += 1;
    }
  }
  args._ = positional;
  return args;
}

module.exports = { parseCliArgs };
