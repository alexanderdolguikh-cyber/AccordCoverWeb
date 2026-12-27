import type { JpegInspection } from './types';

/**
 * Inspects JPEG binary markers to confirm Baseline DCT (SOF0, 0xFFC0),
 * dimensions, component count, and absence of Progressive scans (SOF2).
 */
export function inspectJpeg(bytes: Uint8Array): JpegInspection {
  const result: JpegInspection = {
    isValidJpeg: false,
    isBaselineSof0: false,
    isProgressiveSof2: false,
    sofMarker: null,
    width: 0,
    height: 0,
    components: 0,
    hasApp0Jfif: false,
    hasApp1Exif: false,
    hasApp2Icc: false,
    byteLength: bytes.length,
  };

  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return result;
  }

  let offset = 2;
  let sawSof = false;
  let sawSos = false;

  while (offset < bytes.length - 1) {
    if (bytes[offset] !== 0xff) {
      break;
    }
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) {
      break;
    }

    const marker = bytes[offset];
    offset += 1;

    if (marker === 0xd9) {
      // EOI
      break;
    }
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8)) {
      continue;
    }
    if (offset + 1 >= bytes.length) {
      break;
    }

    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.length) {
      break;
    }

    const bodyStart = offset + 2;

    if (marker === 0xe0 && segmentLength >= 7) {
      if (
        bytes[bodyStart] === 0x4a &&
        bytes[bodyStart + 1] === 0x46 &&
        bytes[bodyStart + 2] === 0x49 &&
        bytes[bodyStart + 3] === 0x46 &&
        bytes[bodyStart + 4] === 0x00
      ) {
        result.hasApp0Jfif = true;
      }
    } else if (marker === 0xe1) {
      result.hasApp1Exif = true;
    } else if (marker === 0xe2) {
      result.hasApp2Icc = true;
    } else if (marker >= 0xc0 && marker <= 0xc3 && segmentLength >= 8) {
      sawSof = true;
      result.sofMarker = `SOF${marker - 0xc0}`;
      result.isBaselineSof0 = marker === 0xc0;
      result.isProgressiveSof2 = marker === 0xc2;
      result.height = (bytes[bodyStart + 1] << 8) | bytes[bodyStart + 2];
      result.width = (bytes[bodyStart + 3] << 8) | bytes[bodyStart + 4];
      result.components = bytes[bodyStart + 5];
    } else if (marker === 0xda) {
      sawSos = true;
      break;
    }

    offset += segmentLength;
  }

  const endsWithEoi =
    bytes.length >= 2 && bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;

  result.isValidJpeg = sawSof && sawSos && result.width > 0 && result.height > 0 && endsWithEoi;
  return result;
}

export function isAccordCompatibleJpeg(
  inspection: JpegInspection,
  maxDimensionPx: number,
  maxBytes: number,
): boolean {
  return (
    inspection.isValidJpeg &&
    inspection.isBaselineSof0 &&
    !inspection.isProgressiveSof2 &&
    !inspection.hasApp1Exif &&
    !inspection.hasApp2Icc &&
    inspection.components === 3 &&
    inspection.width === inspection.height &&
    inspection.width <= maxDimensionPx &&
    inspection.byteLength <= maxBytes
  );
}
