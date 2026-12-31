import { NextResponse } from 'next/server';
import { get } from '@vercel/blob';

export const dynamic = 'force-dynamic';

const ALLOWED_EXTENSIONS = /\.(png|jpe?g|webp|gif|svg|avif)$/i;

const MIME_BY_EXT = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  avif: 'image/avif',
};

function getBlobToken() {
  return (
    process.env.BLOB_READ_WRITE_TOKEN ||
    process.env.VERCEL_BLOB_READ_WRITE_TOKEN ||
    process.env.STORAGE_BLOB_READ_WRITE_TOKEN
  );
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const pathname = searchParams.get('pathname') || '';

  // Restrict strictly to uploaded project images (never allow reading data/*.json)
  if (
    !pathname ||
    !pathname.startsWith('projects/') ||
    pathname.includes('..') ||
    pathname.includes('\\') ||
    !ALLOWED_EXTENSIONS.test(pathname)
  ) {
    return NextResponse.json({ error: 'Invalid media path' }, { status: 400 });
  }

  const token = getBlobToken();
  if (!token) {
    return NextResponse.json({ error: 'Storage not configured' }, { status: 500 });
  }

  try {
    let result;
    try {
      result = await get(pathname, { access: 'private', token });
    } catch (_) {
      result = await get(pathname, { access: 'public', token });
    }

    if (!result?.stream) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    const ext = pathname.split('.').pop()?.toLowerCase() || 'png';
    const contentType =
      result.blob?.contentType || MIME_BY_EXT[ext] || 'application/octet-stream';

    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    console.error('Media proxy failed:', err);
    return NextResponse.json({ error: 'Failed to load image' }, { status: 404 });
  }
}
