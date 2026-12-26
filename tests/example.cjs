const { mock, msg, sender } = require('./mock.cjs');
const env = mock([
  msg('promo'),
  msg('protected', sender, 'Your payment receipt'),
  msg('unread', sender, 'Sale', ['UNREAD']),
]);
function show(day) {
  console.log(day);
  for (const [id, m] of env.messages)
    console.log(
      id,
      m.labelIds.map((x) => env.labels.find((y) => y.id === x)?.name || x).join(' | '),
    );
}
env.enable();
show('First pass');
env.days(7);
env.ctx.runNow();
show('After seven simulated days');
env.ctx.undoLastBatch();
show('After Undo');
