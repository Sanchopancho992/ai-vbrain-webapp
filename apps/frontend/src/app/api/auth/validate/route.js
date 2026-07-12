// app/api/auth/validate/route.js
import { NextResponse } from 'next/server'

export async function GET(request) {
  // Extract cookies from the incoming request
  const cookieHeader = request.headers.get('cookie'); 

  // Call your FastAPI backend's /me endpoint
  const res = await fetch(`${process.env.NEXT_PUBLIC_SERVERSIDE_API}me`, {
    headers: {
      cookie: cookieHeader, // ✅ Forward it exactly
    },
  });

  if (res.ok) {
    const user = await res.json();
    return NextResponse.json({ authenticated: true, user });
  } else {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}