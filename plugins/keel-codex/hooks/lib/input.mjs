export async function readHookInput() {
  if (process.stdin.isTTY) return {};

  const raw = await new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data));

    const timer = setTimeout(() => resolve(data), 3000);
    if (typeof timer.unref === 'function') timer.unref();
  });

  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function toolCommand(input) {
  const command = input?.tool_input?.command;
  return typeof command === 'string' ? command : '';
}

export function isGitCommitCommand(command) {
  return /\bgit(?:\.exe)?\s+(?:(?:-[^\s]+)\s+)*commit(?:\s|$)/i.test(command);
}

export function toolResponseFailed(response) {
  if (!response || typeof response !== 'object') return false;
  if (response.isError === true) return true;

  const status = response.exit_code ?? response.exitCode ?? response.status;
  return typeof status === 'number' && status !== 0;
}

export function emitAdditionalContext(eventName, text) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: eventName,
      additionalContext: text,
    },
  }) + '\n');
}

export function blockTool(reason) {
  process.stderr.write(String(reason) + '\n');
  process.exitCode = 2;
}
