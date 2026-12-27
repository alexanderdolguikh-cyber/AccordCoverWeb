export interface StripTagsResult {
  audioBytes: Uint8Array;
  strippedInfo: {
    id3v2Count: number;
    id3v1Stripped: boolean;
    id3v1EnhancedStripped: boolean;
    apeStripped: boolean;
    bytesRemovedStart: number;
    bytesRemovedEnd: number;
  };
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(bytes[offset + i]);
  }
  return out;
}

function readSynchsafeInt(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

/**
 * Strips all leading ID3v2 tags (including stacked headers and v2.4 footers)
 * plus trailing ID3v1, Enhanced ID3v1 (TAG+), and APEv2 tags without touching
 * MPEG audio frames.
 */
export function stripAllId3AndApeTags(source: Uint8Array): StripTagsResult {
  let start = 0;
  let end = source.length;
  let id3v2Count = 0;
  let id3v1Stripped = false;
  let id3v1EnhancedStripped = false;
  let apeStripped = false;

  // 1. Strip one or more ID3v2 headers from the beginning of the file
  while (
    end - start >= 10 &&
    source[start] === 0x49 && // 'I'
    source[start + 1] === 0x44 && // 'D'
    source[start + 2] === 0x33 && // '3'
    source[start + 3] >= 2 &&
    source[start + 3] <= 4
  ) {
    const flags = source[start + 5];
    const bodySize = readSynchsafeInt(source, start + 6);
    const hasFooter = source[start + 3] === 4 && (flags & 0x10) !== 0;
    const totalTagLen = 10 + bodySize + (hasFooter ? 10 : 0);

    if (totalTagLen <= 0 || start + totalTagLen > end) {
      break;
    }
    start += totalTagLen;
    id3v2Count += 1;
  }

  // 2. Strip trailing ID3v1 (128 bytes starting with "TAG")
  if (end - start >= 128 && readAscii(source, end - 128, 3) === 'TAG') {
    end -= 128;
    id3v1Stripped = true;

    // Optional ID3v1 Enhanced tag (227 bytes immediately preceding ID3v1, starting with "TAG+")
    if (end - start >= 227 && readAscii(source, end - 227, 4) === 'TAG+') {
      end -= 227;
      id3v1EnhancedStripped = true;
    }
  }

  // 3. Strip trailing APEv2 tag ("APETAGEX" footer at end of audio)
  if (end - start >= 32 && readAscii(source, end - 32, 8) === 'APETAGEX') {
    const apeSizeIncludingFooter = readUint32LE(source, end - 20);
    const apeFlags = readUint32LE(source, end - 12);
    const hasApeHeader = (apeFlags & 0x80000000) !== 0;
    const totalApeBytes = apeSizeIncludingFooter + (hasApeHeader ? 32 : 0);
    if (totalApeBytes >= 32 && totalApeBytes <= end - start) {
      end -= totalApeBytes;
      apeStripped = true;
    }
  }

  return {
    audioBytes: source.subarray(start, end),
    strippedInfo: {
      id3v2Count,
      id3v1Stripped,
      id3v1EnhancedStripped,
      apeStripped,
      bytesRemovedStart: start,
      bytesRemovedEnd: source.length - end,
    },
  };
}
