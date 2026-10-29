export async function* readStream(response: Response): AsyncGenerator<Record<string, any>> {
  if (!response.body) throw new Error('This browser does not support streamed responses');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const events = pending.split(/\r?\n\r?\n/);
      pending = events.pop() || '';
      for (const event of events) {
        const data = event.split(/\r?\n/).filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).trim()).join('\n');
        if (!data) continue;
        try { yield JSON.parse(data); }
        catch { yield { text: data }; }
      }
      if (done) break;
    }
    const tail = pending.split(/\r?\n/).filter(line => line.startsWith('data:'))
      .map(line => line.slice(5).trim()).join('\n');
    if (tail) {
      try { yield JSON.parse(tail); }
      catch { yield { text: tail }; }
    }
  } finally {
    reader.releaseLock();
  }
}
