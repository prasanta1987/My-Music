/**
 * Extracts live ICY StreamTitle metadata directly on-device for online radio streams.
 * Aborts the HTTP connection as soon as the first metadata block is read.
 */
export async function fetchRadioStreamTitle(
  streamUrl: string
): Promise<string | null> {
  if (!streamUrl || streamUrl.includes('saavncdn.com')) {
    return null;
  }

  // Try ReadableStream first (supported on web & modern RN fetch implementations)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(streamUrl, {
      headers: { 'Icy-MetaData': '1' },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const metaintStr = response.headers.get('icy-metaint');
    if (!metaintStr) {
      await response.body?.cancel?.().catch(() => {});
      return null;
    }

    const metaint = parseInt(metaintStr, 10);
    if (!Number.isFinite(metaint) || metaint <= 0) {
      await response.body?.cancel?.().catch(() => {});
      return null;
    }

    const reader = response.body?.getReader?.();
    if (reader) {
      return await readIcyFromReader(reader, metaint);
    }

    // ReadableStream not exposed on RN response.body; cancel and try XHR partial read
    controller.abort();
  } catch {
    // Fall through to XHR partial read
  }

  return fetchIcyViaXhr(streamUrl);
}

async function readIcyFromReader(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  metaint: number
): Promise<string | null> {
  let byteCount = 0;
  let metadataLength = 0;
  let metadataBuffer = new Uint8Array(0);
  let readingMetadata = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done || !value) break;

      let offset = 0;
      while (offset < value.length) {
        if (!readingMetadata) {
          const remainingAudio = metaint - byteCount;
          const chunkRemaining = value.length - offset;
          if (chunkRemaining > remainingAudio) {
            byteCount += remainingAudio;
            offset += remainingAudio;
            readingMetadata = true;
          } else {
            byteCount += chunkRemaining;
            offset += chunkRemaining;
          }
        } else if (metadataLength === 0) {
          metadataLength = value[offset] * 16;
          offset += 1;
          if (metadataLength === 0) {
            readingMetadata = false;
            byteCount = 0;
          } else {
            metadataBuffer = new Uint8Array(0);
          }
        } else {
          const chunkRemaining = value.length - offset;
          const remainingMeta = metadataLength - metadataBuffer.length;
          const readLength = Math.min(chunkRemaining, remainingMeta);

          const nextBuf = new Uint8Array(metadataBuffer.length + readLength);
          nextBuf.set(metadataBuffer);
          nextBuf.set(
            value.subarray(offset, offset + readLength),
            metadataBuffer.length
          );
          metadataBuffer = nextBuf;
          offset += readLength;

          if (metadataBuffer.length === metadataLength) {
            const decoded = new TextDecoder('utf-8').decode(metadataBuffer);
            const match = decoded.match(/StreamTitle='([^']*)'/);
            await reader.cancel().catch(() => {});
            return match?.[1]?.trim() || null;
          }
        }
      }
    }
  } catch {
    // Ignore stream abort errors
  }

  return null;
}

function fetchIcyViaXhr(streamUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof XMLHttpRequest === 'undefined') {
      resolve(null);
      return;
    }

    const xhr = new XMLHttpRequest();
    let settled = false;
    let metaint = 0;

    const finish = (title: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        xhr.abort();
      } catch {
        // Ignore abort error
      }
      resolve(title);
    };

    const timer = setTimeout(() => finish(null), 8000);

    xhr.open('GET', streamUrl, true);
    xhr.setRequestHeader('Icy-MetaData', '1');

    xhr.onreadystatechange = () => {
      if (xhr.readyState === XMLHttpRequest.HEADERS_RECEIVED) {
        const header = xhr.getResponseHeader('icy-metaint');
        metaint = header ? parseInt(header, 10) : 0;
        if (!Number.isFinite(metaint) || metaint <= 0) {
          finish(null);
        }
      }
    };

    xhr.onprogress = () => {
      if (!metaint || typeof xhr.responseText !== 'string') return;
      if (xhr.responseText.length >= metaint + 512) {
        const slice = xhr.responseText.slice(metaint, metaint + 4096);
        const match = slice.match(/StreamTitle='([^']*)'/);
        finish(match?.[1]?.trim() || null);
      }
    };

    xhr.onerror = () => finish(null);
    xhr.onloadend = () => finish(null);

    try {
      xhr.send();
    } catch {
      finish(null);
    }
  });
}
