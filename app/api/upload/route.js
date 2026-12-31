import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { put } from '@vercel/blob';
import { getSessionFromRequest } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const originalName = file.name || 'mockup.png';
    const cleanName = `${Date.now()}-${originalName.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    const blobPath = `projects/${cleanName}`;
    const contentType = file.type || 'image/png';

    const token =
      process.env.BLOB_READ_WRITE_TOKEN ||
      process.env.VERCEL_BLOB_READ_WRITE_TOKEN ||
      process.env.STORAGE_BLOB_READ_WRITE_TOKEN;

    if (token) {
      try {
        const blob = await put(blobPath, buffer, {
          access: 'public',
          token,
          contentType,
        });
        return NextResponse.json({ url: blob.url, access: 'public' });
      } catch (publicErr) {
        // Fallback for Private Vercel Blob stores: upload privately and serve via /api/media
        const blob = await put(blobPath, buffer, {
          access: 'private',
          token,
          contentType,
        });
        const mediaUrl = `/api/media?pathname=${encodeURIComponent(blob.pathname || blobPath)}`;
        return NextResponse.json({ url: mediaUrl, access: 'private' });
      }
    }

    if (process.env.VERCEL) {
      return NextResponse.json(
        { error: 'Blob storage token is not configured on Vercel' },
        { status: 500 }
      );
    }

    // Save locally to public/projects
    const uploadDir = path.join(process.cwd(), 'public', 'projects');
    await fs.mkdir(uploadDir, { recursive: true });
    const localFilePath = path.join(uploadDir, cleanName);
    await fs.writeFile(localFilePath, buffer);

    return NextResponse.json({ url: `/projects/${cleanName}` });
  } catch (err) {
    console.error('Upload failed:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to upload image' },
      { status: 500 }
    );
  }
}
