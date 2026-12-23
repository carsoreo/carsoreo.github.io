// A small support case to solve in the terminal. The company, the laptop and the logs are made up; the reasoning is
// the real thing: check the obvious, read the log, find the cause, fix it, confirm it, and write it up.
// `say` lines starting with "!" are shown as problems.

const START = 'Oct 14 11:52';

export function supportCase() {
  let steps = 0, saw = new Set(), fixed = false, done = false;
  const see = (what, lines) => { steps++; saw.add(what); return lines; };

  const tools = {
    ping: () => see('ping', ['Reply from server in 18 ms', 'Reply from server in 17 ms', 'The network is fine, so it isn’t that.']),
    status: () => see('status', fixed
      ? ['agent       running', 'last report just now']
      : ['agent       running', '!last report 6 hours ago', 'It’s running, but its reports aren’t getting through.']),
    logs: () => see('logs', fixed
      ? ['11:58:41  connected to server', '11:58:42  report sent']
      : ['11:50:07  connecting to server', '!11:50:07  TLS error: certificate is not yet valid', '11:50:07  retrying in 60 s', 'Not yet valid? That depends on what day the laptop thinks it is.']),
    clock: () => see('clock', fixed
      ? ['laptop  ' + START, 'server  ' + START]
      : ['!laptop  Mar 02 04:10', 'server  ' + START, 'The laptop is seven months behind.']),
    restart: () => {
      steps++;
      return fixed ? ['agent restarted', 'Reporting normally.'] : ['agent restarted', '!11:55:30  TLS error: certificate is not yet valid', 'Same error after the restart.'];
    },
    sync: () => {
      steps++;
      if (!saw.has('clock')) return ['Sync what? Find out what’s wrong first.'];
      fixed = true;
      return ['clock set from the time server', 'Now make sure the laptop is reporting: status'];
    },
  };

  return {
    open: [
      'A made-up case, but a real kind of problem.',
      'Ticket: “One laptop stopped reporting this morning. The user also mentions warnings on some websites.”',
      'Tools: ping, status, logs, clock, restart, sync. Type quit to leave.',
    ],
    tools: Object.keys(tools),
    has: name => Object.hasOwn(tools, name) && !done,
    use(name) {
      const lines = tools[name]();
      if (!fixed || name !== 'status') return lines;
      done = true;
      return [...lines,
        `Solved in ${steps} steps. The write-up:`,
        'Symptom  Laptop stopped reporting, and some websites showed warnings.',
        'Cause    Its clock had fallen back to March, so it took every certificate for one from the future, the server’s included.',
        'Fix      Set the clock from the time server, and confirmed a new report came in.',
        'Prevent  Check that time sync is on, and alert when a clock drifts.'];
    },
    get done() { return done; },
  };
}
