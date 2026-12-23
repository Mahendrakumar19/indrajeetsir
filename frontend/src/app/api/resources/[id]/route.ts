import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ success: false, message: 'Resource ID is required' }, { status: 400 });
    }

    // Proxy the delete call to the backend API
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const res = await fetch(`${backendUrl}/resources/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) {
      return NextResponse.json(
        { success: false, message: `Backend delete failed (${res.status})` },
        { status: res.status }
      );
    }

    return NextResponse.json({ success: true, id });
  } catch (err: unknown) {
    console.error('DELETE resource error:', err);
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : 'Delete failed' },
      { status: 500 }
    );
  }
}
