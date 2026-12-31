import { NextResponse } from 'next/server';
import { getInquiriesData, saveInquiry, updateInquiry, deleteInquiry } from '../../../lib/data';
import { getSessionFromRequest } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

const ALLOWED_STATUSES = new Set(['New', 'Contacted', 'Closed']);

export async function GET(request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Admin session required' }, { status: 401 });
  }

  const inquiries = await getInquiriesData();
  return NextResponse.json(inquiries);
}

export async function POST(request) {
  try {
    const payload = await request.json();

    if (!payload.name || !payload.email) {
      return NextResponse.json({ error: 'Name and email are required' }, { status: 400 });
    }

    const success = await saveInquiry(payload);
    if (!success) {
      return NextResponse.json({ error: 'Could not record inquiry' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Inquiry received successfully' });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to process inquiry' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Admin session required' }, { status: 401 });
  }

  try {
    const { id, status } = await request.json();
    if (!id || !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: 'Valid id and status (New, Contacted, Closed) are required' }, { status: 400 });
    }

    const updated = await updateInquiry(id, { status });
    if (!updated) {
      return NextResponse.json({ error: 'Inquiry not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, inquiry: updated });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to update inquiry' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Admin session required' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Inquiry id is required' }, { status: 400 });
    }

    const deleted = await deleteInquiry(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Inquiry not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: 'Failed to delete inquiry' }, { status: 500 });
  }
}
